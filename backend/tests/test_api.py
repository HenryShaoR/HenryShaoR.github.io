"""HTTP/WebSocket contract tests through FastAPI's TestClient (no Docker needed)."""

import io
import json
from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image
from starlette.websockets import WebSocketDisconnect

from app.demos.citadels import CitadelsDemo
from app.demos.citadels.config import CitadelsConfig
from app.demos.comp2017 import Comp2017Demo
from app.demos.comp2017.config import Comp2017Config
from app.demos.fungi import FungiDemo
from app.main import create_app

MODELS_DIR = Path(__file__).resolve().parents[1] / "models"


def _jpeg(size=(64, 48)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, (120, 80, 40)).save(buf, "JPEG")
    return buf.getvalue()


def _client_for(*demos) -> TestClient:
    app = FastAPI()
    for demo in demos:
        app.include_router(demo.router)
    return TestClient(app)


# ── Health / app wiring ─────────────────────────────────────────────────


def test_health_endpoints_contract():
    client = TestClient(create_app())
    assert client.get("/api/health").json() == {
        "status": "OK",
        "citadels": {"activeSessions": 0, "maxSessions": 8},
    }
    assert client.get("/api/citadels/health").json() == {"status": "OK", "activeSessions": 0, "maxSessions": 8}
    assert client.get("/api/comp2017/health").json() == {
        "status": "OK", "activeSessions": 0, "maxSessions": 8, "runnerImage": "comp2017-runner:latest",
    }


def test_all_routes_are_mounted():
    paths = {getattr(r, "path", None) for r in create_app().routes}
    assert {
        "/api/health", "/api/citadels/health", "/ws/citadels", "/api/fungi/health", "/api/fungi/analyze",
        "/api/comp2017/health", "/api/comp2017/{session_id}/files",
        "/api/comp2017/{session_id}/videos/{filename}", "/api/comp2017/{session_id}/sprites", "/ws/comp2017",
    } <= paths


# ── Fungi ───────────────────────────────────────────────────────────────


@pytest.fixture
def no_models(monkeypatch, tmp_path):
    monkeypatch.setenv("FUNGI_MODELS_DIR", str(tmp_path))
    return tmp_path


def test_fungi_health_reports_missing_models(no_models):
    body = _client_for(FungiDemo()).get("/api/fungi/health").json()
    assert body["status"] == "missing_models" and body["modelsDir"] == str(no_models)
    assert body["files"] == dict.fromkeys(["det-xl.onnx", "cls-xl.onnx", "cls-labels.json", "lrm.json"], False)
    assert body["loaded"] is False


@pytest.mark.parametrize(
    ("files", "data", "status", "detail"),
    [
        ({"image": ("a.jpg", b"", "image/jpeg")}, {}, 400, "Empty image upload."),
        ({"image": ("a.txt", b"hello", "text/plain")}, {}, 400, "Invalid or unsupported image file."),
        ({"image": ("a.jpg", _jpeg(), "image/jpeg")}, {"features": "{bad"}, 400, "Invalid features JSON."),
        ({"image": ("a.jpg", _jpeg(), "image/jpeg")}, {"features": "[1]"}, 400, "Features payload must be a JSON object."),
    ],
)
def test_fungi_analyze_input_validation(no_models, files, data, status, detail):
    r = _client_for(FungiDemo()).post("/api/fungi/analyze", files=files, data=data)
    assert (r.status_code, r.json()["detail"]) == (status, detail)


def test_fungi_analyze_oversized_upload(no_models, monkeypatch):
    monkeypatch.setattr("app.demos.fungi.MAX_IMAGE_BYTES", 10)
    r = _client_for(FungiDemo()).post("/api/fungi/analyze", files={"image": ("a.jpg", _jpeg(), "image/jpeg")})
    assert r.status_code == 413


@pytest.fixture
def read_sizes(monkeypatch):
    """Record the size argument of every UploadFile.read call."""
    from starlette.datastructures import UploadFile

    sizes = []
    original = UploadFile.read

    async def spy(self, size=-1):
        sizes.append(size)
        return await original(self, size)

    monkeypatch.setattr(UploadFile, "read", spy)
    return sizes


def test_uploads_are_read_with_a_bound(no_models, monkeypatch, read_sizes, comp2017_client):
    """B7: uploads used to be read fully into memory before the size check."""
    monkeypatch.setattr("app.demos.fungi.MAX_IMAGE_BYTES", 100)
    r = _client_for(FungiDemo()).post("/api/fungi/analyze", files={"image": ("a.jpg", b"x" * 10_000)})
    assert r.status_code == 413
    client, _ = comp2017_client
    assert client.post("/api/comp2017/abc123/sprites", files={"file": ("a.png", b"x" * 60_000)}).status_code == 413
    assert read_sizes == [101, 50_001]


def test_fungi_analyze_without_models_is_503(no_models):
    r = _client_for(FungiDemo()).post("/api/fungi/analyze", files={"image": ("a.jpg", _jpeg(), "image/jpeg")})
    assert r.status_code == 503 and "Missing fungi model files" in r.json()["detail"]


def test_fungi_analyze_does_not_block_the_event_loop(monkeypatch):
    """B1: inference used to run on the event loop and freeze every terminal session."""
    import asyncio
    import time

    import httpx

    class SlowAnalyzer:
        lrm = SimpleNamespace(predict=lambda features: None)

        def detect_and_classify(self, img, threshold):
            time.sleep(0.6)  # CPU-bound inference stand-in
            return []

    demo = FungiDemo()
    monkeypatch.setattr(demo, "_get_analyzer", lambda: SlowAnalyzer())
    app = FastAPI()
    app.include_router(demo.router)

    async def main():
        gaps = []
        done = asyncio.Event()

        async def ticker():
            last = time.perf_counter()
            while not done.is_set():
                await asyncio.sleep(0.02)
                now = time.perf_counter()
                gaps.append(now - last)
                last = now

        tick = asyncio.create_task(ticker())
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
            r = await client.post("/api/fungi/analyze", files={"image": ("a.jpg", _jpeg(), "image/jpeg")})
        done.set()
        await tick
        return r, max(gaps)

    r, worst_gap = asyncio.run(main())
    assert r.status_code == 200 and r.json()["detections"] == []
    assert worst_gap < 0.3, f"event loop stalled for {worst_gap:.2f}s"


@pytest.mark.skipif(not (MODELS_DIR / "det-xl.onnx").is_file(), reason="XL models not present")
def test_fungi_analyze_with_real_models(monkeypatch):
    monkeypatch.setenv("FUNGI_MODELS_DIR", str(MODELS_DIR))
    client = _client_for(FungiDemo())
    photo = Path(__file__).resolve().parents[2] / "frontend/public/images/hobbies/photography/01.webp"
    features = {"odor": "f", "gill-size": "n", "habitat": "d", "bruises": ""}
    r = client.post(
        "/api/fungi/analyze",
        files={"image": ("p.webp", photo.read_bytes(), "image/webp")},
        data={"conf_threshold": "0.05", "features": json.dumps(features)},
    )
    body = r.json()
    assert r.status_code == 200 and body["model"] == "xl"
    assert body["imageWidth"] > 0 and body["detections"]
    det = body["detections"][0]
    assert set(det) == {"id", "bbox", "confidence", "poisonousProbability", "topSpecies"}
    assert len(det["topSpecies"]) == 3
    assert body["lrm"]["providedFeatureCount"] == 3 and body["lrm"]["verdict"] in {"poisonous", "edible", "uncertain"}
    assert client.get("/api/fungi/health").json()["loaded"] is True


# ── COMP2017 HTTP ───────────────────────────────────────────────────────


class FakeWorkspace:
    def __init__(self):
        self.written = {}

    def list_media(self):
        return {"mp4Files": [{"name": "demo.mp4", "size": 4}], "bmpFiles": [{"name": n, "size": len(b)} for n, b in self.written.items()]}

    def read_video(self, filename):
        return b"\x00\x01\x02\x03" if filename == "demo.mp4" else None

    def write_file(self, filename, content):
        self.written[filename] = content
        return True


@pytest.fixture
def comp2017_client():
    demo = Comp2017Demo(replace(Comp2017Config(), max_upload_image_bytes=50_000))
    session = SimpleNamespace(container_started=True, touch=lambda: None, workspace=FakeWorkspace())
    demo.sessions.add("abc123", session)
    return _client_for(demo), session


def test_comp2017_unknown_session_is_404(comp2017_client):
    client, _ = comp2017_client
    assert client.get("/api/comp2017/nope/files").status_code == 404
    assert client.get("/api/comp2017/nope/videos/demo.mp4").status_code == 404
    assert client.post("/api/comp2017/nope/sprites", files={"file": ("a.png", b"x")}).status_code == 404


def test_comp2017_files_and_video(comp2017_client):
    client, _ = comp2017_client
    assert client.get("/api/comp2017/abc123/files").json()["mp4Files"] == [{"name": "demo.mp4", "size": 4}]
    r = client.get("/api/comp2017/abc123/videos/demo.mp4", headers={"Range": "bytes=1-2"})
    assert r.status_code == 206 and r.content == b"\x01\x02" and r.headers["content-type"] == "video/mp4"
    assert client.get("/api/comp2017/abc123/videos/demo.mp4?download=1").headers["content-disposition"].startswith("attachment")
    assert client.get("/api/comp2017/abc123/videos/bad name.mp4").status_code == 400
    assert client.get("/api/comp2017/abc123/videos/other.mp4").status_code == 404


def test_comp2017_sprite_upload(comp2017_client):
    client, session = comp2017_client
    buf = io.BytesIO()
    Image.new("RGBA", (20, 10), (255, 0, 0, 255)).save(buf, "PNG")
    r = client.post("/api/comp2017/abc123/sprites", files={"file": ("my sprite.png", buf.getvalue(), "image/png")})
    body = r.json()
    assert r.status_code == 200
    assert body == {
        "filename": "my_sprite.bmp", "width": 20, "height": 10, "size": 138 + 20 * 10 * 4,
        "bmpFiles": [{"name": "my_sprite.bmp", "size": 138 + 800}],
    }
    assert session.workspace.written["my_sprite.bmp"][:2] == b"BM"


@pytest.mark.parametrize(
    ("content", "status"),
    [(b"", 400), (b"not an image", 400), (b"x" * 50_001, 413)],
)
def test_comp2017_sprite_upload_errors(comp2017_client, content, status):
    client, _ = comp2017_client
    assert client.post("/api/comp2017/abc123/sprites", files={"file": ("a.png", content)}).status_code == status


# ── WebSockets ──────────────────────────────────────────────────────────


def test_citadels_ws_busy_when_full():
    client = _client_for(CitadelsDemo(replace(CitadelsConfig(), max_sessions=0)))
    with client.websocket_connect("/ws/citadels") as ws:
        first = ws.receive_json()
        assert first["type"] == "output" and "Server busy" in first["data"]
        assert ws.receive_json() == {"type": "status", "status": "exited", "container": ""}
        with pytest.raises(WebSocketDisconnect):
            ws.receive_json()


def test_comp2017_ws_busy_when_full():
    client = _client_for(Comp2017Demo(replace(Comp2017Config(), max_sessions=0)))
    with client.websocket_connect("/ws/comp2017") as ws:
        msg = ws.receive_json()
        assert msg["type"] == "error" and "max capacity (0 active sessions)" in msg["message"]
        with pytest.raises(WebSocketDisconnect) as exc:
            ws.receive_json()
        assert exc.value.code == 1013


def test_comp2017_ws_session_lifecycle():
    demo = Comp2017Demo()
    client = _client_for(demo)
    with client.websocket_connect("/ws/comp2017") as ws:
        ready = ws.receive_json()
        assert ready["type"] == "session_ready" and len(ready["sessionId"]) == 16
        assert ready["sessionId"] in demo.sessions
        ws.send_text(json.dumps({"type": "ping"}))
        ws.send_text("not json")
        ws.send_text("[1, 2]")  # B11: non-object JSON must not end the session
        ws.send_text(json.dumps({"type": "resize", "cols": "wide", "rows": {}}))  # B2
        ws.send_text(json.dumps({"type": "new_client"}))
        assert ws.receive_json() == {"type": "error", "message": "Start the server before adding a client."}
    assert len(demo.sessions) == 0
