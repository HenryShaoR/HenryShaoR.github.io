import io
import json
import os
import threading
import time
from pathlib import Path
from typing import Any

import numpy as np
import onnxruntime as ort
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from PIL import Image, ImageOps

router = APIRouter(prefix="/api/fungi", tags=["fungi"])

DET_INPUT_SIZE = 544
CLS_INPUT_SIZE = 224
MAX_IMAGE_BYTES = 20 * 1024 * 1024
REQUIRED_FILES = ("det-xl.onnx", "cls-xl.onnx", "cls-labels.json", "lrm.json")
POISONOUS_BY_CLASS_ID: tuple[bool, ...] = (
    False, True, False, True, True, True, True, True, True, True, True, True, False, True, False,
    False, False, False, False, False, False, False, False, False, False, False, True, False, False,
    False, False, False, False, True, True, False, False, False, False, True, True, False, False,
    False, True, False, False, False, False, False, False, True, False, False, False, False, False,
    False, False, True, False, False, False, False, False, False, False, False, True, True, True,
    True, False, False, False, True, True, False, False, False, False, False, False, False, False,
    True, True, False, False, False, False, False, False, False, False, False, False, False, False,
    False, False, False, False, False, False, False, True, True, False, False, False, True, False,
    False, False, False, True, False, False, False, False, True, True, False, False, False, False,
    False, False, False, False, True, True, True, True, True, True, False, False, False, False,
    False, False, False, False, True, True, False, False, False, False, False, False, False, False,
    False, False, False, False, False, False, False, True, True, False, True, False, False, False,
)
POISONOUS_MASK = np.array(POISONOUS_BY_CLASS_ID, dtype=bool)


def _get_models_dir() -> Path:
    env_dir = os.environ.get("FUNGI_MODELS_DIR")
    if env_dir:
        return Path(env_dir)
    return Path(__file__).resolve().parents[2] / "models"


class _FungiModelBundle:
    def __init__(self, models_dir: Path) -> None:
        missing = [name for name in REQUIRED_FILES if not (models_dir / name).is_file()]
        if missing:
            raise FileNotFoundError(
                f"Missing fungi model files in {models_dir}: {', '.join(missing)}"
            )

        sess_opts = ort.SessionOptions()
        sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL

        self.det_session = ort.InferenceSession(
            str(models_dir / "det-xl.onnx"),
            sess_options=sess_opts,
            providers=["CPUExecutionProvider"],
        )
        self.cls_session = ort.InferenceSession(
            str(models_dir / "cls-xl.onnx"),
            sess_options=sess_opts,
            providers=["CPUExecutionProvider"],
        )
        self.det_input_name = self.det_session.get_inputs()[0].name
        self.cls_input_name = self.cls_session.get_inputs()[0].name

        with (models_dir / "cls-labels.json").open("r", encoding="utf-8") as f:
            self.labels: dict[str, str] = json.load(f)

        with (models_dir / "lrm.json").open("r", encoding="utf-8") as f:
            self.lrm_data: dict[str, Any] = json.load(f)


_bundle_lock = threading.Lock()
_bundle: _FungiModelBundle | None = None


def _get_bundle() -> _FungiModelBundle:
    global _bundle
    if _bundle is not None:
        return _bundle
    with _bundle_lock:
        if _bundle is None:
            models_dir = _get_models_dir()
            try:
                _bundle = _FungiModelBundle(models_dir)
            except FileNotFoundError as exc:
                raise HTTPException(status_code=503, detail=str(exc)) from exc
        return _bundle


def _preprocess_letterbox(img: Image.Image) -> tuple[np.ndarray, float, int, int]:
    src_w, src_h = img.size
    scale = min(DET_INPUT_SIZE / src_w, DET_INPUT_SIZE / src_h)
    new_w = round(src_w * scale)
    new_h = round(src_h * scale)
    pad_x = (DET_INPUT_SIZE - new_w) // 2
    pad_y = (DET_INPUT_SIZE - new_h) // 2

    resized = img.resize((new_w, new_h), Image.Resampling.BILINEAR)
    canvas = Image.new("RGB", (DET_INPUT_SIZE, DET_INPUT_SIZE), (114, 114, 114))
    canvas.paste(resized, (pad_x, pad_y))

    arr = np.asarray(canvas, dtype=np.float32) / 255.0
    chw = np.transpose(arr, (2, 0, 1))[np.newaxis, ...]
    return np.ascontiguousarray(chw), scale, pad_x, pad_y


def _preprocess_crop(img: Image.Image, bbox: tuple[float, float, float, float]) -> np.ndarray:
    src_w, src_h = img.size
    x1, y1, x2, y2 = bbox
    bw = max(1.0, x2 - x1)
    bh = max(1.0, y2 - y1)
    margin_x = bw * 0.08
    margin_y = bh * 0.08

    sx = max(0, int(round(x1 - margin_x)))
    sy = max(0, int(round(y1 - margin_y)))
    ex = min(src_w, int(round(x2 + margin_x)))
    ey = min(src_h, int(round(y2 + margin_y)))

    if ex <= sx or ey <= sy:
        crop = img.resize((CLS_INPUT_SIZE, CLS_INPUT_SIZE), Image.Resampling.BILINEAR)
    else:
        crop = img.crop((sx, sy, ex, ey)).resize(
            (CLS_INPUT_SIZE, CLS_INPUT_SIZE), Image.Resampling.BILINEAR
        )

    arr = np.asarray(crop, dtype=np.float32) / 255.0
    chw = np.transpose(arr, (2, 0, 1))[np.newaxis, ...]
    return np.ascontiguousarray(chw)


def _iou(a: tuple[float, float, float, float, float], b: tuple[float, float, float, float, float]) -> float:
    inter_x1 = max(a[0], b[0])
    inter_y1 = max(a[1], b[1])
    inter_x2 = min(a[2], b[2])
    inter_y2 = min(a[3], b[3])
    inter_w = max(0.0, inter_x2 - inter_x1)
    inter_h = max(0.0, inter_y2 - inter_y1)
    inter_area = inter_w * inter_h
    if inter_area <= 0.0:
        return 0.0
    area_a = max(0.0, a[2] - a[0]) * max(0.0, a[3] - a[1])
    area_b = max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1])
    return inter_area / max(1e-6, area_a + area_b - inter_area)


def _nms(
    boxes: list[tuple[float, float, float, float, float]],
    iou_threshold: float = 0.45,
    max_detections: int = 16,
) -> list[tuple[float, float, float, float, float]]:
    sorted_boxes = sorted(boxes, key=lambda b: b[4], reverse=True)
    kept: list[tuple[float, float, float, float, float]] = []
    for box in sorted_boxes:
        if any(_iou(box, prev) > iou_threshold for prev in kept):
            continue
        kept.append(box)
        if len(kept) >= max_detections:
            break
    return kept


def predict_from_partial_numpy(
    lrm_data: dict[str, Any],
    partial_features: dict[str, str],
    n_samples: int = 200,
    random_state: int = 42,
) -> float:
    kept_features: list[str] = lrm_data["kept_features"]
    category_choices: dict[str, list[str]] = lrm_data["category_choices"]
    empirical_probs: dict[str, dict[str, float]] = lrm_data["empirical_probs"]
    ohe_categories: list[list[str]] = lrm_data["ohe_categories"]
    coef: list[float] = lrm_data["coef"]
    intercept = float(lrm_data["intercept"])

    offsets = []
    offset = 0
    for cats in ohe_categories:
        offsets.append({cat: offset + j for j, cat in enumerate(cats)})
        offset += len(cats)

    rng = np.random.default_rng(random_state)
    logits = np.full(n_samples, intercept, dtype=np.float64)

    for sample_idx in range(n_samples):
        for col_idx, col in enumerate(kept_features):
            v = partial_features.get(col, "")
            if v is not None and v != "":
                chosen = str(v)
            else:
                cats = category_choices[col]
                probs = np.array([empirical_probs[col].get(c, 0.0) for c in cats], dtype=float)
                probs = probs / probs.sum() if probs.sum() > 0 else np.ones_like(probs) / len(probs)
                chosen = str(rng.choice(cats, p=probs))
            weight_idx = offsets[col_idx].get(chosen)
            if weight_idx is not None:
                logits[sample_idx] += coef[weight_idx]

    probs = 1.0 / (1.0 + np.exp(-logits))
    return float(probs.mean())


@router.get("/health")
def fungi_health() -> dict[str, Any]:
    models_dir = _get_models_dir()
    files = {name: (models_dir / name).is_file() for name in REQUIRED_FILES}
    return {
        "status": "ok" if all(files.values()) else "missing_models",
        "modelsDir": str(models_dir),
        "files": files,
        "loaded": _bundle is not None,
    }


@router.post("/analyze")
async def analyze_fungi(
    image: UploadFile = File(...),
    conf_threshold: float = Form(0.85),
    features: str | None = Form(None),
) -> dict[str, Any]:
    raw_bytes = await image.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty image upload.")
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 20 MB limit.")

    try:
        pil_img = ImageOps.exif_transpose(Image.open(io.BytesIO(raw_bytes))).convert("RGB")
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid or unsupported image file.") from exc

    parsed_features: dict[str, str] | None = None
    if features is not None and features.strip():
        try:
            loaded_features = json.loads(features)
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail="Invalid features JSON.") from exc
        if not isinstance(loaded_features, dict):
            raise HTTPException(status_code=400, detail="Features payload must be a JSON object.")
        parsed_features = {
            str(k): str(v) for k, v in loaded_features.items() if v is not None and str(v) != ""
        }

    bundle = _get_bundle()
    threshold = float(min(max(conf_threshold, 0.05), 0.99))
    started = time.perf_counter()

    src_w, src_h = pil_img.size
    det_input, scale, pad_x, pad_y = _preprocess_letterbox(pil_img)
    det_out = bundle.det_session.run(None, {bundle.det_input_name: det_input})[0]
    preds = det_out[0]  # shape (5, 6069)

    conf_row = preds[4]
    valid_indices = np.flatnonzero(conf_row >= threshold)

    candidates: list[tuple[float, float, float, float, float]] = []
    for idx in valid_indices:
        cx = float(preds[0, idx])
        cy = float(preds[1, idx])
        bw = float(preds[2, idx])
        bh = float(preds[3, idx])
        conf = float(conf_row[idx])

        x1 = max(0.0, min(float(src_w), (cx - bw / 2.0 - pad_x) / scale))
        y1 = max(0.0, min(float(src_h), (cy - bh / 2.0 - pad_y) / scale))
        x2 = max(0.0, min(float(src_w), (cx + bw / 2.0 - pad_x) / scale))
        y2 = max(0.0, min(float(src_h), (cy + bh / 2.0 - pad_y) / scale))

        if (x2 - x1) >= 8.0 and (y2 - y1) >= 8.0:
            candidates.append((x1, y1, x2, y2, conf))

    kept = _nms(candidates)
    detections: list[dict[str, Any]] = []

    for det_idx, (x1, y1, x2, y2, conf) in enumerate(kept, start=1):
        cls_input = _preprocess_crop(pil_img, (x1, y1, x2, y2))
        cls_probs = bundle.cls_session.run(None, {bundle.cls_input_name: cls_input})[0][0]
        top_indices = np.argsort(cls_probs)[::-1][:3]
        vision_poison_prob = float(np.sum(cls_probs[POISONOUS_MASK]))

        top_species = [
            {
                "classId": int(cls_id),
                "label": bundle.labels.get(str(int(cls_id)), f"Species #{int(cls_id)}"),
                "probability": float(cls_probs[int(cls_id)]),
                "poisonous": bool(POISONOUS_BY_CLASS_ID[int(cls_id)])
                if int(cls_id) < len(POISONOUS_BY_CLASS_ID)
                else False,
            }
            for cls_id in top_indices
        ]
        detections.append(
            {
                "id": det_idx,
                "bbox": [x1, y1, x2, y2],
                "confidence": conf,
                "poisonousProbability": vision_poison_prob,
                "topSpecies": top_species,
            }
        )

    lrm_result: dict[str, Any] | None = None
    if parsed_features:
        kept_set = set(bundle.lrm_data["kept_features"])
        provided_count = sum(1 for k in parsed_features if k in kept_set)
        if provided_count >= 3:
            poison_prob = predict_from_partial_numpy(bundle.lrm_data, parsed_features)
            if poison_prob >= 0.55:
                verdict = "poisonous"
            elif poison_prob <= 0.45:
                verdict = "edible"
            else:
                verdict = "uncertain"

            lrm_result = {
                "poisonousProbability": poison_prob,
                "edibleProbability": 1.0 - poison_prob,
                "verdict": verdict,
                "providedFeatureCount": provided_count,
            }

    inference_ms = round((time.perf_counter() - started) * 1000)

    return {
        "model": "xl",
        "inferenceMs": inference_ms,
        "imageWidth": src_w,
        "imageHeight": src_h,
        "detections": detections,
        "lrm": lrm_result,
    }
