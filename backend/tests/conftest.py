"""Shared fakes: tests drive demo sessions without Docker, PTYs or real sockets."""

from __future__ import annotations

import asyncio
import subprocess
from collections.abc import Sequence
from typing import Any

import pytest

from app.core.pty_process import PtyProcess


class FakeChannel:
    """Stands in for WsChannel; records every payload sent to the browser."""

    instances: list[FakeChannel] = []

    def __init__(self) -> None:
        self.sent: list[dict[str, Any]] = []
        self.frozen = False
        FakeChannel.instances.append(self)

    async def send(self, payload: dict[str, Any]) -> None:
        if not self.frozen:
            self.sent.append(payload)

    def of_type(self, msg_type: str) -> list[dict[str, Any]]:
        return [m for m in self.sent if m.get("type") == msg_type]


class FakeSandbox:
    """Stands in for DockerSandbox; records calls and returns scripted results."""

    def __init__(self, name: str = "sandbox-test") -> None:
        self.name = name
        self.calls: list[tuple[str, tuple[Any, ...]]] = []
        self.files: dict[str, bytes] = {}
        self.exec_results: dict[str, subprocess.CompletedProcess[bytes]] = {}
        self.write_ok = True
        self.create_error: str | None = None

    def exec(self, command: Sequence[str], *, stdin: bytes | None = None, capture: bool = False):
        self.calls.append(("exec", (list(command), stdin, capture)))
        key = command[0]
        return self.exec_results.get(key, subprocess.CompletedProcess(list(command), 0, b"", b""))

    def read_file(self, path: str, max_bytes: int) -> bytes | None:
        self.calls.append(("read_file", (path, max_bytes)))
        data = self.files.get(path)
        return None if data is None or len(data) > max_bytes else data

    def write_file(self, path: str, content: bytes) -> bool:
        self.calls.append(("write_file", (path, content)))
        if self.write_ok:
            self.files[path] = content
        return self.write_ok

    def start_detached(self, command: Sequence[str]) -> None:
        self.calls.append(("start_detached", (list(command),)))

    def remove(self) -> None:
        self.calls.append(("remove", ()))

    def interactive_exec_argv(self, command: Sequence[str]) -> list[str]:
        return ["docker", "exec", "-it", self.name, *command]

    def create_interactive(self) -> None:
        self.calls.append(("create_interactive", ()))
        if self.create_error:
            raise RuntimeError(self.create_error)

    def interactive_start_argv(self) -> list[str]:
        return ["docker", "start", "-ai", self.name]

    def names(self) -> list[str]:
        return [name for name, _ in self.calls]


class FakeProc:
    def __init__(self) -> None:
        self.returncode: int | None = None

    def poll(self) -> int | None:
        return self.returncode

    def wait(self, timeout: float | None = None) -> int:
        if self.returncode is None:
            self.returncode = -15
        return self.returncode

    def kill(self) -> None:
        self.returncode = -9


class FakePty:
    """Stands in for PtyProcess: output is pushed by the test via :meth:`emit`."""

    def __init__(self, argv: Sequence[str], **kwargs: Any) -> None:
        self.argv = list(argv)
        self.kwargs = kwargs
        self.proc = FakeProc()
        self.output: asyncio.Queue[bytes | None] = asyncio.Queue()
        self.fd = 3
        self.written: list[bytes] = []
        self.resized: list[tuple[int, int]] = []
        self.reading = False

    @property
    def is_open(self) -> bool:
        return self.fd >= 0

    def start_reading(self) -> None:
        self.reading = True

    def stop_reading(self) -> None:
        self.reading = False

    def emit(self, text: str) -> None:
        self.output.put_nowait(text.encode())

    def eof(self, code: int = 0) -> None:
        self.proc.returncode = code
        self.output.put_nowait(None)

    def write(self, data: bytes) -> int:
        if self.fd < 0:
            raise OSError(9, "Bad file descriptor")
        self.written.append(data)
        return len(data)

    def resize(self, rows: int, cols: int) -> None:
        self.resized.append((rows, cols))

    def close_fd(self) -> None:
        self.fd = -1

    def poll(self) -> int | None:
        return self.proc.poll()

    def terminate_and_wait(self, timeout: float) -> None:
        if self.proc.returncode is None:
            self.proc.returncode = -15
        self.output.put_nowait(None)


@pytest.fixture
def fake_ptys(monkeypatch: pytest.MonkeyPatch) -> list[FakePty]:
    """Make ``PtyProcess.spawn`` return FakePty instances; the list collects them in spawn order."""
    spawned: list[FakePty] = []

    def spawn(argv: Sequence[str], **kwargs: Any) -> FakePty:
        pty = FakePty(argv, **kwargs)
        spawned.append(pty)
        return pty

    monkeypatch.setattr(PtyProcess, "spawn", staticmethod(spawn))
    return spawned


def run(coro):
    """``asyncio.run`` that stops channel recording when ``coro`` returns.

    On exit, asyncio.run cancels still-running PTY reader tasks, whose cleanup
    would otherwise append teardown exit notices after the scenario finished.
    """

    async def scenario():
        try:
            return await coro
        finally:
            for channel in FakeChannel.instances:
                channel.frozen = True
            FakeChannel.instances.clear()

    return asyncio.run(scenario())


async def drain() -> None:
    """Let pending tasks (PTY reader loops, to_thread calls) make progress."""
    for _ in range(20):
        await asyncio.sleep(0.01)
