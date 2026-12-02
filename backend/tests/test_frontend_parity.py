"""Constants duplicated between the Python backend and the TypeScript frontend must agree."""

import json
import re
from pathlib import Path

import pytest

from app.demos.citadels.config import CitadelsConfig
from app.demos.comp2017.config import Comp2017Config
from app.demos.comp2017.media import DEFAULT_USERS
from app.demos.fungi import pipeline

FRONTEND = Path(__file__).resolve().parents[2] / "frontend" / "src"
pytestmark = pytest.mark.skipif(not FRONTEND.is_dir(), reason="frontend sources not available")


def _ts(path: str) -> str:
    return (FRONTEND / path).read_text(encoding="utf-8")


def test_poisonous_class_table_matches():
    body = re.search(r"POISONOUS_BY_CLASS_ID[^=]*=\s*\[(.*?)\];", _ts("lib/fungi/constants.ts"), re.S).group(1)
    ts_table = tuple(v == "true" for v in re.findall(r"true|false", body))
    assert ts_table == pipeline.POISONOUS_BY_CLASS_ID


def test_fungi_thresholds_match():
    """B10: thresholds shared by the Lite (browser) and XL (server) paths must agree."""
    ts = _ts("lib/fungi/constants.ts")
    assert f"DET_INPUT_SIZE = {pipeline.DET_INPUT_SIZE};" in ts
    assert f"CLS_INPUT_SIZE = {pipeline.CLS_INPUT_SIZE};" in ts
    assert f"MIN_LRM_ATTRIBUTES = {pipeline.MIN_LRM_FEATURES};" in ts
    assert f"DEFAULT_CONF_THRESHOLD = {pipeline.DEFAULT_CONF_THRESHOLD};" in ts
    assert f"NMS_IOU_THRESHOLD = {pipeline.NMS_IOU_THRESHOLD};" in _ts("lib/fungi/postprocess.ts")


def test_api_default_threshold_is_the_shared_constant():
    from app.main import create_app

    schema = create_app().openapi()["components"]["schemas"]["Body_analyze_fungi_api_fungi_analyze_post"]
    assert schema["properties"]["conf_threshold"]["default"] == pipeline.DEFAULT_CONF_THRESHOLD


MODELS_DIR = Path(__file__).resolve().parents[1] / "models"


@pytest.mark.skipif(not (MODELS_DIR / "lrm.json").is_file(), reason="LRM model not present")
def test_ui_attributes_match_the_lrm_model():
    """Every attribute the UI offers must be one the model uses, with values it knows."""
    lrm = json.loads((MODELS_DIR / "lrm.json").read_text())
    ts = _ts("lib/fungi/attributes.ts")
    ui = {
        key: re.findall(r"value: '([^']*)'", block)
        for key, block in re.findall(r"key: '([^']+)',\s*label: '[^']*',\s*options: \[(.*?)\]", ts, re.S)
    }
    assert set(ui) == set(lrm["kept_features"])
    for key, values in ui.items():
        unknown = set(values) - set(lrm["category_choices"][key])
        assert not unknown, f"{key}: UI offers values the model never saw: {unknown}"


def test_comp2017_limits_match():
    ts = _ts("demos/comp2017/protocol.ts")
    config = Comp2017Config()
    assert f"MAX_POOL_SIZE = {config.max_pool_size};" in ts
    assert f"DEFAULT_POOL_SIZE = {config.default_pool_size};" in ts
    defaults = re.search(r"DEFAULT_USERS_TXT = `(.*?)`", _ts("demos/comp2017/commands.ts"), re.S).group(1)
    assert tuple(defaults.splitlines()) == DEFAULT_USERS


def test_citadels_save_limit_matches():
    assert f"MAX_SAVE_BYTES = {CitadelsConfig().max_save_bytes // 1024} * 1024;" in _ts("demos/citadels/saves.ts")
