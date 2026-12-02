import math

import numpy as np
import pytest
from PIL import Image

from app.demos.fungi.pipeline import (
    POISONOUS_BY_CLASS_ID,
    CapDetector,
    EdibilityLrm,
    SpeciesClassifier,
    iou,
    non_max_suppression,
)


class FakeModel:
    """Returns a fixed output and records the tensors it was given."""

    def __init__(self, output):
        self.output = np.asarray(output, dtype=np.float32)
        self.inputs = []

    def run(self, tensor):
        self.inputs.append(tensor)
        return self.output


# ── IoU / NMS ───────────────────────────────────────────────────────────


def test_iou_basic_cases():
    a = (0, 0, 10, 10, 1)
    assert iou(a, a) == pytest.approx(1)
    assert iou(a, (20, 20, 30, 30, 1)) == 0
    assert iou(a, (5, 0, 15, 10, 1)) == pytest.approx(50 / 150)


def test_nms_keeps_best_non_overlapping_and_caps_count():
    boxes = [(0, 0, 10, 10, 0.5), (1, 1, 11, 11, 0.9), (50, 50, 60, 60, 0.7)]
    assert non_max_suppression(boxes) == [(1, 1, 11, 11, 0.9), (50, 50, 60, 60, 0.7)]
    many = [(i * 20, 0, i * 20 + 10, 10, 1 - i / 100) for i in range(30)]
    assert len(non_max_suppression(many, max_detections=16)) == 16


# ── CapDetector ─────────────────────────────────────────────────────────


def _preds(*boxes):
    """Build a (1, 5, N) detector output from (cx, cy, w, h, conf) tuples."""
    return np.array(boxes, dtype=np.float32).T[np.newaxis, ...]


def test_detector_filters_thresholds_tiny_boxes_and_overlaps():
    model = FakeModel(
        _preds(
            (100, 100, 50, 50, 0.9),   # kept
            (102, 102, 50, 50, 0.8),   # overlaps the first -> suppressed
            (300, 300, 4, 40, 0.95),   # narrower than 8px -> dropped
            (400, 400, 40, 40, 0.1),   # below threshold
        )
    )
    boxes = CapDetector(model).detect(Image.new("RGB", (544, 544)), threshold=0.5)
    assert len(boxes) == 1
    assert boxes[0] == pytest.approx((75, 75, 125, 125, 0.9))
    assert model.inputs[0].shape == (1, 3, 544, 544) and model.inputs[0].dtype == np.float32


def test_detector_undoes_letterbox_scaling_and_padding():
    # 1088x544 -> scale 0.5, new size 544x272, vertical padding 136px.
    model = FakeModel(_preds((272, 272, 100, 100, 0.9)))
    boxes = CapDetector(model).detect(Image.new("RGB", (1088, 544)), threshold=0.5)
    assert boxes[0][:4] == pytest.approx((444, 172, 644, 372))
    tensor = model.inputs[0][0]
    assert tensor[:, 0, 0] == pytest.approx([114 / 255] * 3)  # grey padding


def test_detector_clamps_boxes_to_image():
    model = FakeModel(_preds((5, 5, 40, 40, 0.9)))
    (box,) = CapDetector(model).detect(Image.new("RGB", (544, 544)), threshold=0.5)
    assert box[:4] == pytest.approx((0, 0, 25, 25))


# ── SpeciesClassifier ───────────────────────────────────────────────────


def test_classifier_top_species_and_toxicity():
    n = len(POISONOUS_BY_CLASS_ID)
    probs = np.zeros((1, n), dtype=np.float32)
    probs[0, [0, 1, 2]] = [0.3, 0.6, 0.1]
    assert POISONOUS_BY_CLASS_ID[1] and not POISONOUS_BY_CLASS_ID[0] and not POISONOUS_BY_CLASS_ID[2]

    model = FakeModel(probs)
    det = SpeciesClassifier(model, {"0": "Edible one", "1": "Death cap"}).classify(
        Image.new("RGB", (200, 200)), (10, 10, 60, 60, 0.88), det_id=7
    )
    assert det["id"] == 7 and det["bbox"] == [10, 10, 60, 60] and det["confidence"] == 0.88
    assert det["poisonousProbability"] == pytest.approx(0.6)
    assert [(s["classId"], s["label"], s["poisonous"]) for s in det["topSpecies"]] == [
        (1, "Death cap", True), (0, "Edible one", False), (2, "Species #2", False),
    ]
    assert model.inputs[0].shape == (1, 3, 224, 224)


# ── EdibilityLrm ────────────────────────────────────────────────────────

LRM = {
    "kept_features": ["odor", "gill-size", "habitat"],
    "category_choices": {"odor": ["f", "n"], "gill-size": ["b", "n"], "habitat": ["d", "g"]},
    "empirical_probs": {"odor": {"f": 1.0, "n": 0.0}, "gill-size": {"b": 0.5, "n": 0.5}, "habitat": {"d": 0.0, "g": 0.0}},
    "ohe_categories": [["f", "n"], ["b", "n"], ["d", "g"]],
    "coef": [3.0, -3.0, -1.0, 1.0, 0.5, -0.5],
    "intercept": 0.2,
}


def sigmoid(x):
    return 1 / (1 + math.exp(-x))


def test_lrm_fully_specified_is_exact():
    lrm = EdibilityLrm(LRM)
    p = lrm.poisonous_probability({"odor": "f", "gill-size": "n", "habitat": "d"})
    assert p == pytest.approx(sigmoid(0.2 + 3.0 + 1.0 + 0.5))


def test_lrm_marginalises_missing_features_deterministically():
    lrm = EdibilityLrm(LRM)
    # odor is always sampled as "f" (prob 1.0); habitat probs sum to 0 -> uniform.
    p1 = lrm.poisonous_probability({"gill-size": "b"})
    p2 = lrm.poisonous_probability({"gill-size": "b"})
    assert p1 == p2
    lo, hi = sigmoid(0.2 + 3 - 1 - 0.5), sigmoid(0.2 + 3 - 1 + 0.5)
    assert lo < p1 < hi


def test_lrm_monte_carlo_matches_exact_marginal():
    """Sampled estimate must track the exact expectation over the missing features."""
    # odor is always "f" (prob 1.0); gill-size is 50/50; habitat probs sum to 0 -> uniform.
    exact = sum(
        sigmoid(0.2 + 3.0 + g + h) for g in (-1.0, 1.0) for h in (0.5, -0.5)
    ) / 4
    assert EdibilityLrm(LRM).poisonous_probability({}) == pytest.approx(exact, abs=0.02)


def test_lrm_tables_are_precomputed_at_init():
    """B6: tables are built once; per-request work must not depend on the raw dict."""
    data = {k: (v.copy() if isinstance(v, (dict, list)) else v) for k, v in LRM.items()}
    lrm = EdibilityLrm(data)
    before = lrm.poisonous_probability({"odor": "f", "gill-size": "n", "habitat": "d"})
    data["coef"][:] = [0.0] * 6
    data["category_choices"].clear()
    assert lrm.poisonous_probability({"odor": "f", "gill-size": "n", "habitat": "d"}) == before


def test_lrm_rejects_mismatched_tables():
    with pytest.raises(ValueError):
        EdibilityLrm({**LRM, "ohe_categories": LRM["ohe_categories"][:2]})


def test_lrm_ignores_unknown_categories():
    lrm = EdibilityLrm(LRM)
    p = lrm.poisonous_probability({"odor": "zzz", "gill-size": "b", "habitat": "g"})
    assert p == pytest.approx(sigmoid(0.2 - 1.0 - 0.5))


@pytest.mark.parametrize(
    ("features", "verdict"),
    [
        ({"odor": "f", "gill-size": "n", "habitat": "d"}, "poisonous"),
        ({"odor": "n", "gill-size": "b", "habitat": "g"}, "edible"),
        ({"odor": "zzz", "gill-size": "x", "habitat": "y"}, "uncertain"),  # p = sigmoid(0.2) ≈ 0.55
    ],
)
def test_lrm_verdicts(features, verdict):
    result = EdibilityLrm(LRM).predict(features)
    assert result is not None and result["providedFeatureCount"] == 3
    assert result["edibleProbability"] == pytest.approx(1 - result["poisonousProbability"])
    assert result["verdict"] == verdict


def test_lrm_needs_three_known_features():
    lrm = EdibilityLrm(LRM)
    assert lrm.predict({"odor": "f", "gill-size": "n", "unknown": "x"}) is None
    assert lrm.provided_count({"odor": "f", "gill-size": "n", "unknown": "x"}) == 2


def test_lrm_uncertain_band():
    data = {**LRM, "intercept": 0.0, "coef": [0.0] * 6}
    result = EdibilityLrm(data).predict({"odor": "f", "gill-size": "n", "habitat": "d"})
    assert result["poisonousProbability"] == pytest.approx(0.5) and result["verdict"] == "uncertain"
