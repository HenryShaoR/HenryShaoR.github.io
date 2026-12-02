"""A child process attached to a pseudo-terminal, with asyncio-friendly output."""

from __future__ import annotations

import asyncio
import contextlib
import errno
import fcntl
import os
import pty
import struct
import subprocess
import termios
from collections.abc import Callable, Mapping, Sequence

MIN_ROWS, MAX_ROWS = 10, 120
MIN_COLS, MAX_COLS = 40, 300
READ_CHUNK_BYTES = 4096


def set_pty_winsize(fd: int, rows: int, cols: int) -> None:
    """Set the pseudo-terminal window size within safe bounds."""
    clamped_rows = max(MIN_ROWS, min(MAX_ROWS, rows))
    clamped_cols = max(MIN_COLS, min(MAX_COLS, cols))
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", clamped_rows, clamped_cols, 0, 0))


class PtyProcess:
    """Owns a subprocess whose stdio is a PTY, plus the master file descriptor.

    Output is read without blocking via ``loop.add_reader`` and pushed onto
    :attr:`output`; ``None`` on the queue signals EOF or a read error.
    """

    def __init__(self, proc: subprocess.Popen[bytes], master_fd: int) -> None:
        self.proc = proc
        self.fd = master_fd
        self.output: asyncio.Queue[bytes | None] = asyncio.Queue()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._reader_fd = master_fd
        self._reading = False

    @classmethod
    def spawn(
        cls,
        argv: Sequence[str],
        *,
        rows: int,
        cols: int,
        env: Mapping[str, str] | None = None,
        start_new_session: bool = False,
        preexec_fn: Callable[[], object] | None = None,
    ) -> PtyProcess:
        """Open a PTY sized ``rows`` x ``cols`` and start ``argv`` attached to it."""
        master_fd, slave_fd = pty.openpty()
        try:
            set_pty_winsize(master_fd, rows, cols)
            os.set_blocking(master_fd, False)
            proc = subprocess.Popen(
                list(argv),
                stdin=slave_fd,
                stdout=slave_fd,
                stderr=slave_fd,
                close_fds=True,
                start_new_session=start_new_session,
                preexec_fn=preexec_fn,
                env=dict(env) if env is not None else None,
            )
        except Exception:
            with contextlib.suppress(OSError):
                os.close(master_fd)
            raise
        finally:
            with contextlib.suppress(OSError):
                os.close(slave_fd)
        return cls(proc, master_fd)

    # ── Output ──────────────────────────────────────────────────────────

    def start_reading(self) -> None:
        """Begin forwarding PTY output to :attr:`output` on the running loop."""
        self._loop = asyncio.get_running_loop()
        self._loop.add_reader(self._reader_fd, self._on_readable)
        self._reading = True

    def stop_reading(self) -> None:
        if self._reading and self._loop is not None:
            with contextlib.suppress(Exception):
                self._loop.remove_reader(self._reader_fd)
        self._reading = False

    def _finish_output(self) -> None:
        self.stop_reading()
        self.output.put_nowait(None)

    def _on_readable(self) -> None:
        if self.fd < 0:
            self._finish_output()
            return
        try:
            chunk = os.read(self.fd, READ_CHUNK_BYTES)
        except BlockingIOError:
            return
        except OSError as exc:
            if exc.errno in (errno.EAGAIN, errno.EWOULDBLOCK):
                return
            self._finish_output()
            return

        if not chunk:
            self._finish_output()
            return
        self.output.put_nowait(chunk)

    # ── Input / control ─────────────────────────────────────────────────

    def write(self, data: bytes) -> int:
        """Write raw bytes to the PTY (raises ``OSError`` if it is closed)."""
        return os.write(self.fd, data)

    def resize(self, rows: int, cols: int) -> None:
        set_pty_winsize(self.fd, rows, cols)

    @property
    def is_open(self) -> bool:
        return self.fd >= 0

    def close_fd(self) -> None:
        if self.fd >= 0:
            with contextlib.suppress(OSError):
                os.close(self.fd)
            self.fd = -1

    # ── Process lifecycle (blocking; call via asyncio.to_thread) ─────────

    def poll(self) -> int | None:
        return self.proc.poll()

    def terminate_and_wait(self, timeout: float) -> None:
        """Terminate, then kill if needed, and wait so the child cannot become a zombie."""
        proc = self.proc
        if proc.poll() is None:
            with contextlib.suppress(OSError):
                proc.terminate()
            try:
                proc.wait(timeout=timeout)
            except subprocess.TimeoutExpired:
                with contextlib.suppress(OSError):
                    proc.kill()
                with contextlib.suppress(OSError, subprocess.TimeoutExpired):
                    proc.wait(timeout=timeout)
