import asyncio
import subprocess
import sys

import pytest

from app.core.pty_process import PtyProcess
from app.core.registry import SessionRegistry
from app.core.sandbox import ContainerLimits, DockerSandbox
from app.core.validation import SafeFilename
from app.core.ws import MessageRouter, WsChannel, coerce_int

# ── SafeFilename ────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    "name",
    ["save.json", "a.json", "Game_1-final.v2.json", "9.json", "x" * 64 + ".json"],
)
def test_safe_filename_accepts(name):
    assert SafeFilename("json").is_valid(name)


@pytest.mark.parametrize(
    "name",
    [
        "", ".json", "_a.json", "-a.json", "a.JSON", "a.json.txt", "../a.json", "a/b.json",
        "a b.json", "a;rm.json", "x" * 65 + ".json", None, 5, "a.mp4",
    ],
)
def test_safe_filename_rejects(name):
    assert not SafeFilename("json").is_valid(name)


def test_safe_filename_escapes_extension():
    assert not SafeFilename("m.4").is_valid("aXm54")
    assert SafeFilename("m.4").is_valid("a.m.4")


# ── SessionRegistry ─────────────────────────────────────────────────────


def test_registry_capacity_and_stats():
    reg: SessionRegistry[str] = SessionRegistry(capacity=2)
    assert not reg.is_full and len(reg) == 0
    reg.add("a", "A")
    reg.add("b", "B")
    assert reg.is_full
    assert "a" in reg and reg.get("a") == "A" and reg.get("zzz") is None
    assert reg.stats() == {"activeSessions": 2, "maxSessions": 2}
    reg.remove("a")
    reg.remove("missing")  # no-op
    assert not reg.is_full and list(reg.stats().values()) == [1, 2]


# ── ContainerLimits / DockerSandbox argv ─────────────────────────────────


def test_container_limits_args():
    assert ContainerLimits(memory="256m", cpus="0.5", pids_limit=64).to_args() == [
        "--network=none", "--memory=256m", "--cpus=0.5", "--pids-limit=64",
    ]
    assert "--memory-swap=256m" in ContainerLimits("256m", "1", 1, memory_swap="256m").to_args()


def test_sandbox_create_interactive_command(monkeypatch):
    calls = []

    def fake_run(argv, **kwargs):
        calls.append(argv)
        return subprocess.CompletedProcess(argv, 1 if "bad" in argv else 0, "", "no such image")

    monkeypatch.setattr(subprocess, "run", fake_run)
    DockerSandbox("box", "img:latest", ContainerLimits("64m", "0.1", 8)).create_interactive()
    assert calls[0] == [
        "docker", "create", "--rm", "-it", "--name", "box",
        "--network=none", "--memory=64m", "--cpus=0.1", "--pids-limit=8", "img:latest",
    ]
    with pytest.raises(RuntimeError, match="no such image"):
        DockerSandbox("box", "bad", ContainerLimits("64m", "0.1", 8)).create_interactive()


def test_sandbox_argv_builders():
    sb = DockerSandbox("box", "img:latest", ContainerLimits("64m", "0.1", 8))
    assert sb.interactive_start_argv() == ["docker", "start", "-ai", "box"]
    assert sb.interactive_exec_argv(["./x", "1"]) == ["docker", "exec", "-it", "box", "./x", "1"]


# ── MessageRouter / WsChannel ───────────────────────────────────────────


def test_router_parse_and_dispatch():
    seen = []
    router = MessageRouter()

    async def on_ping(msg):
        seen.append(msg)

    router.on("ping", on_ping)
    assert MessageRouter.parse("not json") == {}
    assert asyncio.run(router.dispatch(MessageRouter.parse('{"type": "ping", "n": 1}'))) is True
    assert asyncio.run(router.dispatch({"type": "unknown"})) is False
    assert asyncio.run(router.dispatch({})) is False
    assert seen == [{"type": "ping", "n": 1}]


@pytest.mark.parametrize("raw", ["[1, 2]", "42", '"text"', "null", "true"])
def test_router_ignores_non_object_json(raw):
    """B11: valid JSON that is not an object must not crash the session."""
    router = MessageRouter()
    assert MessageRouter.parse(raw) == {}
    assert asyncio.run(router.dispatch(MessageRouter.parse(raw))) is False


@pytest.mark.parametrize(
    ("value", "expected"),
    [(8, 8), (3.9, 3), ("12", 12), (" 7 ", 7), (-2, -2), ("abc", 4), (None, 4), ([1], 4), ({}, 4),
     (True, 4), (float("inf"), 4), (float("nan"), 4), ("1e3", 4)],
)
def test_coerce_int(value, expected):
    assert coerce_int(value, 4) == expected


def test_ws_channel_serialises_concurrent_sends():
    class SlowSocket:
        def __init__(self):
            self.active = 0
            self.max_active = 0
            self.sent = []

        async def send_json(self, payload):
            self.active += 1
            self.max_active = max(self.max_active, self.active)
            await asyncio.sleep(0.005)
            self.sent.append(payload)
            self.active -= 1

    async def main():
        sock = SlowSocket()
        channel = WsChannel(sock)  # type: ignore[arg-type]
        await asyncio.gather(*(channel.send({"i": i}) for i in range(5)))
        return sock

    sock = asyncio.run(main())
    assert sock.max_active == 1
    assert sorted(p["i"] for p in sock.sent) == [0, 1, 2, 3, 4]


# ── PtyProcess (real PTY, POSIX only) ───────────────────────────────────

posix_only = pytest.mark.skipif(sys.platform == "win32", reason="PTYs are POSIX-only")


async def _collect(pty: PtyProcess, timeout: float = 5.0) -> bytes:
    chunks = []
    while True:
        chunk = await asyncio.wait_for(pty.output.get(), timeout)
        if chunk is None:
            return b"".join(chunks)
        chunks.append(chunk)


@posix_only
def test_pty_process_streams_output_and_eof():
    async def main():
        pty = PtyProcess.spawn(["sh", "-c", "echo hello-pty"], rows=24, cols=80, start_new_session=True)
        pty.start_reading()
        out = await _collect(pty)
        pty.stop_reading()
        pty.close_fd()
        await asyncio.to_thread(pty.terminate_and_wait, 2.0)
        return out, pty

    out, pty = asyncio.run(main())
    assert b"hello-pty" in out
    assert not pty.is_open and pty.poll() == 0


@posix_only
def test_pty_process_clamps_window_size_and_accepts_input():
    async def main():
        pty = PtyProcess.spawn(["sh", "-c", "stty size; read line; echo got:$line"], rows=5, cols=1000)
        pty.start_reading()
        await asyncio.sleep(0.2)
        pty.write(b"abc\n")
        out = await _collect(pty)
        pty.close_fd()
        await asyncio.to_thread(pty.terminate_and_wait, 2.0)
        return out

    out = asyncio.run(main())
    assert b"10 300" in out  # rows clamped up to 10, cols down to 300
    assert b"got:abc" in out


@posix_only
def test_pty_process_terminate_and_wait_kills_long_running_child():
    async def main():
        pty = PtyProcess.spawn(["sleep", "30"], rows=24, cols=80, start_new_session=True)
        pty.close_fd()
        await asyncio.to_thread(pty.terminate_and_wait, 2.0)
        return pty.poll()

    assert asyncio.run(main()) is not None


@posix_only
def test_pty_write_after_close_raises():
    pty = PtyProcess.spawn(["true"], rows=24, cols=80)
    pty.close_fd()
    with pytest.raises(OSError):
        pty.write(b"x")
    pty.terminate_and_wait(2.0)
