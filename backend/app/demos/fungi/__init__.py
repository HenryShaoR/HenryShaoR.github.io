"""Mushroom detection (server-side XL models + tabular LRM) demo."""

from __future__ import annotations

import asyncio
import io
import json
import threading
import time
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from PIL import Image, ImageOps

from app.demos.fungi.model_bundle import ModelRepository
from app.demos.fungi.pipeline import DEFAULT_CONF_THRESHOLD, FungiAnalyzer

MAX_IMAGE_BYTES = 20 * 1024 * 1024
MIN_CONF_THRESHOLD = 0.05
MAX_CONF_THRESHOLD = 0.99


def _decode_image(raw_bytes: bytes) -> Image.Image:
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty image upload.")
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 20 MB limit.")
    try:
        return ImageOps.exif_transpose(Image.open(io.BytesIO(raw_bytes))).convert("RGB")
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid or unsupported image file.") from exc


def _parse_features(features: str | None) -> dict[str, str] | None:
    """Parse the optional JSON object of UCI attributes, dropping empty values."""
    if features is None or not features.strip():
        return None
    try:
        loaded_features = json.loads(features)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="Invalid features JSON.") from exc
    if not isinstance(loaded_features, dict):
        raise HTTPException(status_code=400, detail="Features payload must be a JSON object.")
    return {str(k): str(v) for k, v in loaded_features.items() if v is not None and str(v) != ""}


class FungiDemo:
    """Mounts ``/api/fungi/health`` and ``/api/fungi/analyze``."""

    def __init__(self, models: ModelRepository | None = None) -> None:
        self.models = models or ModelRepository()
        self._analyzer: FungiAnalyzer | None = None
        self._analyzer_lock = threading.Lock()
        self.router = self._build_router()

    def _get_analyzer(self) -> FungiAnalyzer:
        try:
            bundle = self.models.get()
        except FileNotFoundError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        with self._analyzer_lock:
            if self._analyzer is None:
                self._analyzer = FungiAnalyzer(bundle)
            return self._analyzer

    def _analyze(self, raw_bytes: bytes, conf_threshold: float, features: str | None) -> dict[str, Any]:
        """Decode, (lazily) load models and run inference. CPU-bound: call via a worker thread."""
        pil_img = _decode_image(raw_bytes)
        parsed_features = _parse_features(features)

        analyzer = self._get_analyzer()
        threshold = float(min(max(conf_threshold, MIN_CONF_THRESHOLD), MAX_CONF_THRESHOLD))
        started = time.perf_counter()

        src_w, src_h = pil_img.size
        detections = analyzer.detect_and_classify(pil_img, threshold)
        lrm_result = analyzer.lrm.predict(parsed_features) if parsed_features else None

        return {
            "model": "xl",
            "inferenceMs": round((time.perf_counter() - started) * 1000),
            "imageWidth": src_w,
            "imageHeight": src_h,
            "detections": detections,
            "lrm": lrm_result,
        }

    def _build_router(self) -> APIRouter:
        router = APIRouter(prefix="/api/fungi", tags=["fungi"])

        @router.get("/health")
        def fungi_health() -> dict[str, Any]:
            files = self.models.file_status()
            return {
                "status": "ok" if all(files.values()) else "missing_models",
                "modelsDir": str(self.models.models_dir),
                "files": files,
                "loaded": self.models.is_loaded,
            }

        @router.post("/analyze")
        async def analyze_fungi(
            image: UploadFile = File(...),
            conf_threshold: float = Form(DEFAULT_CONF_THRESHOLD),
            features: str | None = Form(None),
        ) -> dict[str, Any]:
            # Read at most one byte past the limit: enough to detect oversize without buffering it all.
            raw_bytes = await image.read(MAX_IMAGE_BYTES + 1)
            # Inference (and the first-request model load) is CPU-bound; keep it off the event loop
            # so terminal demo sessions stay responsive.
            return await asyncio.to_thread(self._analyze, raw_bytes, conf_threshold, features)

        return router
