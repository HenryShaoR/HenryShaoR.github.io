"""XL fungi analysis: detect caps, classify species, and score edibility from attributes."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, TypedDict

import numpy as np
from PIL import Image

from app.demos.fungi.model_bundle import FungiModelBundle, OnnxModel

DET_INPUT_SIZE = 544
CLS_INPUT_SIZE = 224
LETTERBOX_FILL = (114, 114, 114)
CROP_MARGIN = 0.08
MIN_BOX_SIDE_PX = 8.0
DEFAULT_CONF_THRESHOLD = 0.85  # shared with frontend lib/fungi/constants.ts (parity-tested)
NMS_IOU_THRESHOLD = 0.45
MAX_DETECTIONS = 16
TOP_K_SPECIES = 3
MIN_LRM_FEATURES = 3
LRM_POISONOUS_AT = 0.55
LRM_EDIBLE_AT = 0.45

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

Box = tuple[float, float, float, float, float]  # x1, y1, x2, y2, confidence


class SpeciesPrediction(TypedDict):
    classId: int
    label: str
    probability: float
    poisonous: bool


class Detection(TypedDict):
    id: int
    bbox: list[float]
    confidence: float
    poisonousProbability: float
    topSpecies: list[SpeciesPrediction]


class LrmResult(TypedDict):
    poisonousProbability: float
    edibleProbability: float
    verdict: str
    providedFeatureCount: int


def _to_chw_tensor(img: Image.Image) -> np.ndarray:
    arr = np.asarray(img, dtype=np.float32) / 255.0
    chw = np.transpose(arr, (2, 0, 1))[np.newaxis, ...]
    return np.ascontiguousarray(chw)


def iou(a: Box, b: Box) -> float:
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


def non_max_suppression(
    boxes: list[Box],
    iou_threshold: float = NMS_IOU_THRESHOLD,
    max_detections: int = MAX_DETECTIONS,
) -> list[Box]:
    sorted_boxes = sorted(boxes, key=lambda b: b[4], reverse=True)
    kept: list[Box] = []
    for box in sorted_boxes:
        if any(iou(box, prev) > iou_threshold for prev in kept):
            continue
        kept.append(box)
        if len(kept) >= max_detections:
            break
    return kept


class CapDetector:
    """YOLO-style single-class detector run on a letterboxed square input."""

    def __init__(self, model: OnnxModel) -> None:
        self._model = model

    @staticmethod
    def _letterbox(img: Image.Image) -> tuple[np.ndarray, float, int, int]:
        src_w, src_h = img.size
        scale = min(DET_INPUT_SIZE / src_w, DET_INPUT_SIZE / src_h)
        new_w = round(src_w * scale)
        new_h = round(src_h * scale)
        pad_x = (DET_INPUT_SIZE - new_w) // 2
        pad_y = (DET_INPUT_SIZE - new_h) // 2

        resized = img.resize((new_w, new_h), Image.Resampling.BILINEAR)
        canvas = Image.new("RGB", (DET_INPUT_SIZE, DET_INPUT_SIZE), LETTERBOX_FILL)
        canvas.paste(resized, (pad_x, pad_y))
        return _to_chw_tensor(canvas), scale, pad_x, pad_y

    def detect(self, img: Image.Image, threshold: float) -> list[Box]:
        """Return NMS-filtered boxes in source-image pixel coordinates."""
        src_w, src_h = img.size
        det_input, scale, pad_x, pad_y = self._letterbox(img)
        preds = self._model.run(det_input)[0]  # shape (5, num_anchors): cx, cy, w, h, conf

        conf_row = preds[4]
        candidates: list[Box] = []
        for idx in np.flatnonzero(conf_row >= threshold):
            cx = float(preds[0, idx])
            cy = float(preds[1, idx])
            bw = float(preds[2, idx])
            bh = float(preds[3, idx])
            conf = float(conf_row[idx])

            x1 = max(0.0, min(float(src_w), (cx - bw / 2.0 - pad_x) / scale))
            y1 = max(0.0, min(float(src_h), (cy - bh / 2.0 - pad_y) / scale))
            x2 = max(0.0, min(float(src_w), (cx + bw / 2.0 - pad_x) / scale))
            y2 = max(0.0, min(float(src_h), (cy + bh / 2.0 - pad_y) / scale))

            if (x2 - x1) >= MIN_BOX_SIDE_PX and (y2 - y1) >= MIN_BOX_SIDE_PX:
                candidates.append((x1, y1, x2, y2, conf))
        return non_max_suppression(candidates)


class SpeciesClassifier:
    """Classifies a cropped cap into one of the known species."""

    def __init__(self, model: OnnxModel, labels: dict[str, str]) -> None:
        self._model = model
        self._labels = labels

    @staticmethod
    def _crop(img: Image.Image, bbox: tuple[float, float, float, float]) -> np.ndarray:
        src_w, src_h = img.size
        x1, y1, x2, y2 = bbox
        bw = max(1.0, x2 - x1)
        bh = max(1.0, y2 - y1)
        margin_x = bw * CROP_MARGIN
        margin_y = bh * CROP_MARGIN

        sx = max(0, int(round(x1 - margin_x)))
        sy = max(0, int(round(y1 - margin_y)))
        ex = min(src_w, int(round(x2 + margin_x)))
        ey = min(src_h, int(round(y2 + margin_y)))

        size = (CLS_INPUT_SIZE, CLS_INPUT_SIZE)
        if ex <= sx or ey <= sy:
            crop = img.resize(size, Image.Resampling.BILINEAR)
        else:
            crop = img.crop((sx, sy, ex, ey)).resize(size, Image.Resampling.BILINEAR)
        return _to_chw_tensor(crop)

    def _prediction(self, cls_probs: np.ndarray, cls_id: int) -> SpeciesPrediction:
        return {
            "classId": cls_id,
            "label": self._labels.get(str(cls_id), f"Species #{cls_id}"),
            "probability": float(cls_probs[cls_id]),
            "poisonous": bool(POISONOUS_BY_CLASS_ID[cls_id]) if cls_id < len(POISONOUS_BY_CLASS_ID) else False,
        }

    def classify(self, img: Image.Image, box: Box, det_id: int) -> Detection:
        x1, y1, x2, y2, conf = box
        cls_probs = self._model.run(self._crop(img, (x1, y1, x2, y2)))[0]
        top_indices = np.argsort(cls_probs)[::-1][:TOP_K_SPECIES]
        return {
            "id": det_id,
            "bbox": [x1, y1, x2, y2],
            "confidence": conf,
            "poisonousProbability": float(np.sum(cls_probs[POISONOUS_MASK])),
            "topSpecies": [self._prediction(cls_probs, int(cls_id)) for cls_id in top_indices],
        }


@dataclass(frozen=True)
class _LrmColumn:
    name: str
    weight_by_category: dict[str, float]
    sample_probs: np.ndarray
    sample_weights: np.ndarray  # coefficient of each sampled category, aligned with sample_probs


class EdibilityLrm:
    """Logistic regression over UCI mushroom attributes, marginalising unknown ones."""

    # 2000 Monte Carlo samples keep the estimate within ~0.02 of the exact marginal (200 were
    # off by up to ~0.07, enough to flip a verdict) while costing well under a millisecond.
    def __init__(self, lrm_data: dict[str, Any], n_samples: int = 2000, random_state: int = 42) -> None:
        self._n_samples = n_samples
        self._random_state = random_state
        self._intercept = float(lrm_data["intercept"])
        coef = np.asarray(lrm_data["coef"], dtype=np.float64)

        # Precompute, per kept feature: the coefficient of each known category, plus the
        # categories and normalised empirical distribution used to sample it when unknown.
        self._columns: list[_LrmColumn] = []
        offset = 0
        for col, ohe_cats in zip(lrm_data["kept_features"], lrm_data["ohe_categories"], strict=True):
            weight_by_category = {cat: float(coef[offset + j]) for j, cat in enumerate(ohe_cats)}
            offset += len(ohe_cats)

            choices: list[str] = lrm_data["category_choices"][col]
            probs = np.array([lrm_data["empirical_probs"][col].get(c, 0.0) for c in choices], dtype=np.float64)
            probs = probs / probs.sum() if probs.sum() > 0 else np.full(len(choices), 1.0 / len(choices))
            choice_weights = np.array([weight_by_category.get(c, 0.0) for c in choices], dtype=np.float64)
            self._columns.append(_LrmColumn(col, weight_by_category, probs, choice_weights))
        self._kept = {c.name for c in self._columns}

    def provided_count(self, features: dict[str, str]) -> int:
        return sum(1 for k in features if k in self._kept)

    def poisonous_probability(self, partial_features: dict[str, str]) -> float:
        """Monte Carlo estimate: sample missing attributes from their empirical distribution."""
        rng = np.random.default_rng(self._random_state)
        logits = np.full(self._n_samples, self._intercept, dtype=np.float64)

        for column in self._columns:
            value = partial_features.get(column.name, "")
            if value is not None and value != "":
                logits += column.weight_by_category.get(str(value), 0.0)
            else:
                sampled = rng.choice(len(column.sample_probs), size=self._n_samples, p=column.sample_probs)
                logits += column.sample_weights[sampled]

        return float(np.mean(1.0 / (1.0 + np.exp(-logits))))

    def predict(self, features: dict[str, str]) -> LrmResult | None:
        """Return a verdict, or ``None`` when fewer than 3 known attributes are provided."""
        provided_count = self.provided_count(features)
        if provided_count < MIN_LRM_FEATURES:
            return None
        poison_prob = self.poisonous_probability(features)
        if poison_prob >= LRM_POISONOUS_AT:
            verdict = "poisonous"
        elif poison_prob <= LRM_EDIBLE_AT:
            verdict = "edible"
        else:
            verdict = "uncertain"
        return {
            "poisonousProbability": poison_prob,
            "edibleProbability": 1.0 - poison_prob,
            "verdict": verdict,
            "providedFeatureCount": provided_count,
        }


class FungiAnalyzer:
    """Facade combining detector, classifier and LRM for one image."""

    def __init__(self, bundle: FungiModelBundle) -> None:
        self.detector = CapDetector(bundle.detector)
        self.classifier = SpeciesClassifier(bundle.classifier, bundle.labels)
        self.lrm = EdibilityLrm(bundle.lrm_data)

    def detect_and_classify(self, img: Image.Image, threshold: float) -> list[Detection]:
        boxes = self.detector.detect(img, threshold)
        return [self.classifier.classify(img, box, det_id) for det_id, box in enumerate(boxes, start=1)]
