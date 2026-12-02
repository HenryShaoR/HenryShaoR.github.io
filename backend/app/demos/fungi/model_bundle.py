"""Loading and caching of the server-side (XL) fungi models."""

from __future__ import annotations

import json
import os
import threading
from pathlib import Path
from typing import Any

import onnxruntime as ort

DET_MODEL_FILE = "det-xl.onnx"
CLS_MODEL_FILE = "cls-xl.onnx"
LABELS_FILE = "cls-labels.json"
LRM_FILE = "lrm.json"
REQUIRED_FILES = (DET_MODEL_FILE, CLS_MODEL_FILE, LABELS_FILE, LRM_FILE)

MODELS_DIR_ENV = "FUNGI_MODELS_DIR"
DEFAULT_MODELS_DIR = Path(__file__).resolve().parents[3] / "models"


class OnnxModel:
    """A CPU ONNX Runtime session with a single named input."""

    def __init__(self, path: Path, options: ort.SessionOptions) -> None:
        self.session = ort.InferenceSession(str(path), sess_options=options, providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name

    def run(self, tensor: Any) -> Any:
        """Return the first output for ``tensor``."""
        return self.session.run(None, {self.input_name: tensor})[0]


class FungiModelBundle:
    """Detector, classifier, class labels and LRM coefficients loaded from ``models_dir``."""

    def __init__(self, models_dir: Path) -> None:
        missing = [name for name in REQUIRED_FILES if not (models_dir / name).is_file()]
        if missing:
            raise FileNotFoundError(f"Missing fungi model files in {models_dir}: {', '.join(missing)}")

        sess_opts = ort.SessionOptions()
        sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL

        self.detector = OnnxModel(models_dir / DET_MODEL_FILE, sess_opts)
        self.classifier = OnnxModel(models_dir / CLS_MODEL_FILE, sess_opts)

        with (models_dir / LABELS_FILE).open("r", encoding="utf-8") as f:
            self.labels: dict[str, str] = json.load(f)

        with (models_dir / LRM_FILE).open("r", encoding="utf-8") as f:
            self.lrm_data: dict[str, Any] = json.load(f)


class ModelRepository:
    """Thread-safe lazy loader: models are read from disk on first use only."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._bundle: FungiModelBundle | None = None

    @property
    def models_dir(self) -> Path:
        env_dir = os.environ.get(MODELS_DIR_ENV)
        return Path(env_dir) if env_dir else DEFAULT_MODELS_DIR

    @property
    def is_loaded(self) -> bool:
        return self._bundle is not None

    def file_status(self) -> dict[str, bool]:
        models_dir = self.models_dir
        return {name: (models_dir / name).is_file() for name in REQUIRED_FILES}

    def get(self) -> FungiModelBundle:
        """Return the loaded bundle (raises ``FileNotFoundError`` if files are missing)."""
        if self._bundle is not None:
            return self._bundle
        with self._lock:
            if self._bundle is None:
                self._bundle = FungiModelBundle(self.models_dir)
            return self._bundle
