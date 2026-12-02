import asyncio
import json
import subprocess
from dataclasses import replace

import pytest
from fastapi import WebSocketDisconnect

from app.demos.citadels.config import CitadelsConfig
from app.demos.citadels.saves import SaveError, SaveStore
from app.demos.citadels.session import IDLE_NOTICE, CitadelsSession
from tests.conftest import FakeChannel, FakeSandbox, drain, run

MAX = 512 * 1024


# ── SaveStore ───────────────────────────────────────────────────────────


def test_save_store_lists_only_valid_sorted_names():
    sb = FakeSandbox()
    sb.exec_results["ls"] = subprocess.CompletedProcess([], 0, b"b.json\na.json\nnotes.txt\n../x.json\n .json\n", b"")
    assert SaveStore(sb, "/game", MAX).list() == ["a.json", "b.json"]
    assert sb.calls[0] == ("exec", (["ls", "-1", "/game"], None, True))


def test_save_store_list_failure_is_empty():
    sb = FakeSandbox()
    sb.exec_results["ls"] = subprocess.CompletedProcess([], 2, b"", b"err")
    assert SaveStore(sb, "/game", MAX).list() == []


def test_save_store_read_write_validate_names_and_size():
    sb = FakeSandbox()
    store = SaveStore(sb, "/game", max_bytes=10)
    assert store.write("ok.json", b"{}") is True
    assert sb.files == {"/game/ok.json": b"{}"}
    assert store.read("ok.json") == "{}"
    assert store.read("../etc/passwd") is None
    assert store.write("bad name.json", b"{}") is False
    assert store.write("big.json", b"x" * 11) is False
    sb.files["/game/huge.json"] = b"x" * 11
    assert store.read("huge.json") is None


@pytest.mark.parametrize(
    ("filename", "content", "message"),
    [
        ("../a.json", "{}", "Filename must match"),
        ("a.json", 5, "Save content must be text."),
        ("a.json", "x" * (MAX + 1), "exceeds the 512 KB"),
        ("a.json", "{bad", "valid JSON object"),
        ("a.json", "[1, 2]", "valid JSON object"),
    ],
)
def test_save_store_validate_upload_errors(filename, content, message):
    with pytest.raises(SaveError, match=message):
        SaveStore(FakeSandbox(), "/game", MAX).validate_upload(filename, content)


def test_save_store_validate_upload_ok():
    assert SaveStore(FakeSandbox(), "/game", MAX).validate_upload("a.json", '{"é": 1}') == '{"é": 1}'.encode()


# ── CitadelsSession handlers ────────────────────────────────────────────


class FakeWebSocket:
    """Feeds scripted frames to receive_text, then disconnects."""

    def __init__(self, frames=(), hold_open: bool = False):
        self.frames: asyncio.Queue = asyncio.Queue()
        for f in frames:
            self.frames.put_nowait(f)
        self.hold_open = hold_open

    async def receive_text(self) -> str:
        if self.frames.empty() and not self.hold_open:
            raise WebSocketDisconnect()
        frame = await self.frames.get()
        if frame is WebSocketDisconnect:
            raise WebSocketDisconnect()
        return frame


def make_session(ws=None, **config_overrides):
    config = replace(CitadelsConfig(), **config_overrides)
    session = CitadelsSession(ws or FakeWebSocket(), config)
    channel, sandbox = FakeChannel(), FakeSandbox(session.container_name)
    session._channel = channel
    session._sandbox = sandbox
    session._saves = SaveStore(sandbox, config.saves_dir, config.max_save_bytes)
    return session, channel, sandbox


def test_container_name_is_unique_and_prefixed():
    a, _, _ = make_session()
    b, _, _ = make_session()
    assert a.container_name.startswith("citadels-sess-") and a.container_name != b.container_name


def test_upload_then_list_then_download():
    session, channel, sandbox = make_session()

    async def main():
        sandbox.exec_results["ls"] = subprocess.CompletedProcess([], 0, b"game.json\n", b"")
        await session._on_upload_save({"type": "upload_save", "filename": "game.json", "content": '{"r": 1}'})
        await session._on_download_save({"type": "download_save", "filename": "game.json"})
        await session._on_download_save({"type": "download_save", "filename": "missing.json"})
        await session._on_download_save({"type": "download_save", "filename": "../x"})
        await session._on_list_saves({"type": "list_saves"})

    run(main())
    assert channel.sent == [
        {"type": "save_uploaded", "filename": "game.json", "files": ["game.json"]},
        {"type": "save_content", "filename": "game.json", "content": '{"r": 1}'},
        {"type": "save_error", "message": "Could not read 'missing.json' (missing or exceeds 512 KB)."},
        {"type": "save_error", "message": "Invalid save filename."},
        {"type": "saves_list", "files": ["game.json"]},
    ]


def test_upload_write_failure_and_validation_error():
    session, channel, sandbox = make_session()
    sandbox.write_ok = False

    async def main():
        await session._on_upload_save({"filename": "g.json", "content": "{}"})
        await session._on_upload_save({"filename": "g.json", "content": "[]"})

    run(main())
    assert [m["message"] for m in channel.sent] == [
        "Failed to write 'g.json' into the sandbox.",
        "Save file must contain a valid JSON object.",
    ]


# ── CitadelsSession.run (fake PTY) ──────────────────────────────────────


def test_run_forwards_io_and_cleans_up(fake_ptys):
    async def main():
        ws = FakeWebSocket(hold_open=True)
        session, channel, sandbox = make_session(ws)
        task = asyncio.create_task(session.run())
        await drain()
        pty = fake_ptys[0]
        assert pty.argv == ["docker", "start", "-ai", session.container_name]
        assert sandbox.names() == ["create_interactive"]  # created before attaching
        assert pty.kwargs == {"rows": 24, "cols": 80, "start_new_session": True}
        assert pty.reading

        pty.emit("Choose players: ")
        for frame in [
            json.dumps({"type": "input", "data": "4\r"}),
            json.dumps({"type": "input", "data": ""}),  # ignored
            json.dumps({"type": "resize", "cols": 120, "rows": 40}),
            json.dumps({"type": "resize", "cols": "x", "rows": 40}),  # ignored
            json.dumps({"type": "ping"}),
            "garbage",
        ]:
            ws.frames.put_nowait(frame)
        await drain()
        pty.eof(0)
        await asyncio.wait_for(task, 5)
        return session, channel, sandbox, pty

    session, channel, sandbox, pty = run(main())
    assert channel.sent[0] == {"type": "status", "status": "running", "container": session.container_name}
    assert {"type": "output", "data": "Choose players: "} in channel.sent
    assert {"type": "pong"} in channel.sent
    assert channel.sent[-1] == {"type": "status", "status": "exited", "container": session.container_name}
    assert pty.written == [b"4\r"]
    assert pty.resized == [(40, 120)]
    assert sandbox.names()[-1] == "remove"
    assert not pty.reading and not pty.is_open


def test_run_stops_on_disconnect(fake_ptys):
    async def main():
        session, channel, sandbox = make_session(FakeWebSocket())
        await asyncio.wait_for(session.run(), 5)
        return channel, sandbox

    channel, sandbox = run(main())
    assert channel.sent == [{"type": "status", "status": "running", "container": channel.sent[0]["container"]}]
    # B13: the container always exists before cleanup removes it, so nothing can be orphaned.
    assert sandbox.names() == ["create_interactive", "remove"]
    assert fake_ptys[0].proc.returncode == -15  # terminated during cleanup


def test_run_reports_sandbox_creation_failure(fake_ptys):
    async def main():
        session, channel, sandbox = make_session(FakeWebSocket(hold_open=True))
        sandbox.create_error = "Unable to find image"
        await asyncio.wait_for(session.run(), 5)
        return session, channel

    session, channel = run(main())
    assert fake_ptys == []  # never attached
    assert channel.sent == [
        {"type": "output", "data": "\r\n[Could not start the sandbox: Unable to find image]\r\n"},
        {"type": "status", "status": "exited", "container": session.container_name},
    ]


def test_run_closes_idle_sessions(fake_ptys):
    async def main():
        session, channel, _ = make_session(FakeWebSocket(hold_open=True), idle_timeout_seconds=0, poll_interval_seconds=0.05)
        await asyncio.wait_for(session.run(), 5)
        return session, channel

    session, channel = run(main())
    assert channel.sent[-2:] == [
        {"type": "output", "data": IDLE_NOTICE},
        {"type": "status", "status": "exited", "container": session.container_name},
    ]
