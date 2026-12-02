"""One browser terminal attached to one ephemeral Citadels game container."""

from __future__ import annotations

import asyncio
import contextlib
import time
import uuid

from fastapi import WebSocket, WebSocketDisconnect

from app.core.pty_process import PtyProcess
from app.core.sandbox import DockerSandbox
from app.core.ws import Message, MessageRouter, WsChannel
from app.demos.citadels.config import CitadelsConfig
from app.demos.citadels.saves import SAVE_FILENAME, SaveError, SaveStore

IDLE_NOTICE = "\r\n[Session closed after 15 minutes of inactivity.]\r\n"


class CitadelsSession:
    """Runs the Citadels CLI in a sandbox and bridges its PTY to a WebSocket.

    Client → server messages: ``input``, ``resize``, ``ping``, ``list_saves``,
    ``download_save``, ``upload_save``. Server → client: ``output``, ``status``,
    ``pong``, ``saves_list``, ``save_content``, ``save_uploaded``, ``save_error``.
    """

    def __init__(self, websocket: WebSocket, config: CitadelsConfig) -> None:
        self._ws = websocket
        self._config = config
        self.container_name = f"{config.container_prefix}{uuid.uuid4().hex[:10]}"
        self._channel = WsChannel(websocket)
        self._sandbox = DockerSandbox(self.container_name, config.runner_image, config.limits)
        self._saves = SaveStore(self._sandbox, config.saves_dir, config.max_save_bytes)
        self._pty: PtyProcess | None = None
        self._last_input_time = time.monotonic()
        self._router = MessageRouter()
        self._register_handlers()

    # ── Wiring ──────────────────────────────────────────────────────────

    def _register_handlers(self) -> None:
        self._router.on("input", self._on_input)
        self._router.on("resize", self._on_resize)
        self._router.on("ping", self._on_ping)
        self._router.on("list_saves", self._on_list_saves)
        self._router.on("download_save", self._on_download_save)
        self._router.on("upload_save", self._on_upload_save)

    async def _send_status(self, status: str) -> None:
        await self._channel.send({"type": "status", "status": status, "container": self.container_name})

    async def _send_exited_quietly(self) -> None:
        with contextlib.suppress(Exception):
            await self._send_status("exited")

    def _touch(self) -> None:
        self._last_input_time = time.monotonic()

    # ── Lifecycle ───────────────────────────────────────────────────────

    async def run(self) -> None:
        """Start the container and pump messages until exit, idle timeout or disconnect."""
        recv_task: asyncio.Task[str] | None = None
        forward_task: asyncio.Task[None] | None = None
        try:
            # Create first, then attach: the container then exists before any cleanup can run,
            # so a client that disconnects during startup cannot leave an orphaned container.
            try:
                await asyncio.to_thread(self._sandbox.create_interactive)
            except RuntimeError as exc:
                with contextlib.suppress(Exception):
                    await self._channel.send({"type": "output", "data": f"\r\n[Could not start the sandbox: {exc}]\r\n"})
                    await self._send_status("exited")
                return

            self._pty = PtyProcess.spawn(
                self._sandbox.interactive_start_argv(),
                rows=self._config.initial_rows,
                cols=self._config.initial_cols,
                start_new_session=True,
            )
            self._pty.start_reading()
            await self._send_status("running")

            forward_task = asyncio.create_task(self._forward_output())
            recv_task = asyncio.create_task(self._ws.receive_text())
            self._touch()

            while True:
                done, _ = await asyncio.wait(
                    {recv_task, forward_task},
                    timeout=self._config.poll_interval_seconds,
                    return_when=asyncio.FIRST_COMPLETED,
                )

                if forward_task in done:
                    with contextlib.suppress(Exception):
                        forward_task.result()
                    break

                if recv_task in done:
                    try:
                        raw = recv_task.result()
                    except WebSocketDisconnect:
                        break
                    await self._router.dispatch(MessageRouter.parse(raw))
                    recv_task = asyncio.create_task(self._ws.receive_text())
                elif self._pty.poll() is not None and self._pty.output.empty():
                    await self._send_exited_quietly()
                    break
                elif time.monotonic() - self._last_input_time > self._config.idle_timeout_seconds:
                    with contextlib.suppress(Exception):
                        await self._channel.send({"type": "output", "data": IDLE_NOTICE})
                        await self._send_status("exited")
                    break
        except WebSocketDisconnect:
            pass
        finally:
            await _cancel(recv_task)
            await _cancel(forward_task)
            await self._cleanup()

    async def _forward_output(self) -> None:
        assert self._pty is not None
        while True:
            chunk = await self._pty.output.get()
            if chunk is None:
                await self._send_exited_quietly()
                return
            await self._channel.send({"type": "output", "data": chunk.decode("utf-8", errors="replace")})

    async def _cleanup(self) -> None:
        pty = self._pty
        if pty is not None:
            pty.stop_reading()
            pty.close_fd()
        await asyncio.to_thread(self._sandbox.remove)
        if pty is not None:
            await asyncio.to_thread(pty.terminate_and_wait, 2.0)

    # ── Message handlers ────────────────────────────────────────────────

    async def _on_input(self, msg: Message) -> None:
        data = msg.get("data")
        if isinstance(data, str) and data and self._pty is not None:
            self._touch()
            with contextlib.suppress(OSError):
                self._pty.write(data.encode("utf-8"))

    async def _on_resize(self, msg: Message) -> None:
        cols = msg.get("cols")
        rows = msg.get("rows")
        if self._pty is not None and isinstance(cols, int) and isinstance(rows, int):
            with contextlib.suppress(OSError):
                self._pty.resize(rows, cols)

    async def _on_ping(self, _msg: Message) -> None:
        await self._channel.send({"type": "pong"})

    async def _on_list_saves(self, _msg: Message) -> None:
        self._touch()
        files = await asyncio.to_thread(self._saves.list)
        await self._channel.send({"type": "saves_list", "files": files})

    async def _on_download_save(self, msg: Message) -> None:
        self._touch()
        filename = msg.get("filename")
        if not SAVE_FILENAME.is_valid(filename):
            await self._send_save_error("Invalid save filename.")
            return
        content = await asyncio.to_thread(self._saves.read, filename)
        if content is None:
            await self._send_save_error(f"Could not read '{filename}' (missing or exceeds 512 KB).")
            return
        await self._channel.send({"type": "save_content", "filename": filename, "content": content})

    async def _on_upload_save(self, msg: Message) -> None:
        self._touch()
        filename = msg.get("filename")
        try:
            content_bytes = self._saves.validate_upload(filename, msg.get("content"))
        except SaveError as exc:
            await self._send_save_error(str(exc))
            return
        ok = await asyncio.to_thread(self._saves.write, filename, content_bytes)
        if not ok:
            await self._send_save_error(f"Failed to write '{filename}' into the sandbox.")
            return
        files = await asyncio.to_thread(self._saves.list)
        await self._channel.send({"type": "save_uploaded", "filename": filename, "files": files})

    async def _send_save_error(self, message: str) -> None:
        await self._channel.send({"type": "save_error", "message": message})


async def _cancel(task: asyncio.Task[object] | None) -> None:
    if task is not None and not task.done():
        task.cancel()
        with contextlib.suppress(BaseException):
            await task
