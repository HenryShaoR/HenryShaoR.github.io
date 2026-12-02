"""A single browser terminal tab backed by a ``docker exec`` PTY process."""

from __future__ import annotations

import asyncio
import contextlib
import re
import subprocess
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Literal

from app.core.pty_process import PtyProcess

TabKind = Literal["server", "client"]
OutputListener = Callable[[str], Awaitable[None]]
ExitListener = Callable[[int], Awaitable[None]]

_SERVER_PID_RE = re.compile(r"Server PID:\s*(\d+)\.")
_EXIT_WAIT_SECONDS = 2.0
_CLOSE_WAIT_SECONDS = 1.5


class ServerPidDetector:
    """Scans streamed server output for the ``Server PID: <n>.`` announcement."""

    def __init__(self, window: int = 512) -> None:
        self._buffer = ""
        self._window = window
        self.found = False

    def feed(self, text: str) -> int | None:
        """Return the PID the first time it appears, otherwise ``None``."""
        if self.found:
            return None
        self._buffer = (self._buffer + text)[-self._window :]
        match = _SERVER_PID_RE.search(self._buffer)
        if match is None:
            return None
        self.found = True
        return int(match.group(1))


@dataclass
class TerminalTab:
    """Owns one PTY process and the task that drains its output."""

    tab_id: str
    kind: TabKind
    title: str
    pty: PtyProcess
    reader_task: asyncio.Task[None] | None = None
    alive: bool = True
    silenced: bool = False

    @property
    def accepts_input(self) -> bool:
        return self.kind == "client" and self.alive and self.pty.is_open

    def silence(self) -> None:
        """Stop forwarding output and the exit notice (the tab is about to be discarded)."""
        self.silenced = True

    def capture_output(self) -> None:
        """Start buffering PTY output (before any announcement is sent to the client)."""
        self.pty.start_reading()

    def stream_output(self, on_output: OutputListener, on_exit: ExitListener) -> None:
        """Drain buffered output to ``on_output``; ``on_exit`` gets the exit code."""
        self.reader_task = asyncio.create_task(self._reader_loop(on_output, on_exit))

    async def _reader_loop(self, on_output: OutputListener, on_exit: ExitListener) -> None:
        try:
            while True:
                chunk = await self.pty.output.get()
                if chunk is None:
                    break
                if not self.silenced:
                    await on_output(chunk.decode("utf-8", errors="replace"))
        except asyncio.CancelledError:
            pass
        finally:
            self.alive = False
            self.pty.stop_reading()
            self.pty.close_fd()
            if not self.silenced:
                exit_code = await self._wait_for_exit_code()
                with contextlib.suppress(Exception):
                    await on_exit(exit_code)

    async def _wait_for_exit_code(self) -> int:
        proc = self.pty.proc
        exit_code = proc.poll()
        if exit_code is not None:
            return exit_code
        try:
            return await asyncio.to_thread(proc.wait, _EXIT_WAIT_SECONDS)
        except subprocess.TimeoutExpired:
            with contextlib.suppress(OSError):
                proc.kill()
            with contextlib.suppress(OSError, subprocess.TimeoutExpired):
                await asyncio.to_thread(proc.wait, _EXIT_WAIT_SECONDS)
            return -1

    def _close_sync(self) -> None:
        self.alive = False
        self.pty.close_fd()
        self.pty.terminate_and_wait(_CLOSE_WAIT_SECONDS)

    async def close(self, *, silent: bool) -> None:
        """Stop the reader and terminate the process.

        ``silent`` drops remaining output and the exit notice, and waits for the reader to finish.
        """
        if silent:
            self.silence()
        task = self.reader_task
        if task and not task.done():
            task.cancel()
        await asyncio.to_thread(self._close_sync)
        if silent and task:
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await task
