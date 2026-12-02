"""PointerPro Animate Service (COMP2017 C server/client) interactive demo."""

from __future__ import annotations

import asyncio
import contextlib

from fastapi import APIRouter, File, Header, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import Response

from app.core.registry import SessionRegistry
from app.core.ws import MessageRouter
from app.demos.comp2017.config import Comp2017Config
from app.demos.comp2017.media import (
    VIDEO_FILENAME,
    image_bytes_to_bmpv5,
    sanitize_sprite_filename,
    video_response,
)
from app.demos.comp2017.session import Comp2017Session

IDLE_MESSAGE = "Session timed out after 15 minutes of inactivity."


class Comp2017Demo:
    """Mounts the ``/api/comp2017/*`` media endpoints and the ``/ws/comp2017`` terminal."""

    def __init__(self, config: Comp2017Config | None = None) -> None:
        self.config = config or Comp2017Config()
        self.sessions: SessionRegistry[Comp2017Session] = SessionRegistry(self.config.max_sessions)
        self.router = self._build_router()

    # ── HTTP ────────────────────────────────────────────────────────────

    def _active_session(self, session_id: str) -> Comp2017Session:
        session = self.sessions.get(session_id)
        if session is None or not session.container_started:
            raise HTTPException(status_code=404, detail="Active session not found.")
        return session

    def _build_router(self) -> APIRouter:
        router = APIRouter()
        config = self.config

        @router.get("/api/comp2017/health")
        def comp2017_health() -> dict[str, object]:
            return {"status": "OK", **self.sessions.stats(), "runnerImage": config.runner_image}

        @router.get("/api/comp2017/{session_id}/files")
        async def list_session_files(session_id: str) -> dict[str, list[dict[str, object]]]:
            session = self._active_session(session_id)
            session.touch()
            return await asyncio.to_thread(session.workspace.list_media)

        @router.get("/api/comp2017/{session_id}/videos/{filename}")
        async def get_session_video(
            session_id: str,
            filename: str,
            download: bool = Query(False),
            range_header: str | None = Header(default=None, alias="Range"),
        ) -> Response:
            session = self._active_session(session_id)
            if not VIDEO_FILENAME.is_valid(filename):
                raise HTTPException(status_code=400, detail="Invalid video filename.")

            session.touch()
            data = await asyncio.to_thread(session.workspace.read_video, filename)
            if data is None:
                raise HTTPException(status_code=404, detail="Video not found or exceeds 50 MB limit.")
            return video_response(data, filename, download=download, range_header=range_header)

        @router.post("/api/comp2017/{session_id}/sprites")
        async def upload_session_sprite(session_id: str, file: UploadFile = File(...)) -> dict[str, object]:
            session = self._active_session(session_id)

            # Read at most one byte past the limit: enough to detect oversize without buffering it all.
            raw_bytes = await file.read(config.max_upload_image_bytes + 1)
            if not raw_bytes:
                raise HTTPException(status_code=400, detail="Empty file upload.")
            if len(raw_bytes) > config.max_upload_image_bytes:
                raise HTTPException(status_code=413, detail="Uploaded image exceeds 5 MB limit.")

            try:
                bmp_bytes, width, height = await asyncio.to_thread(image_bytes_to_bmpv5, raw_bytes)
            except Exception as exc:
                raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc

            target_name = sanitize_sprite_filename(file.filename or "sprite.png")
            session.touch()
            ok = await asyncio.to_thread(session.workspace.write_file, target_name, bmp_bytes)
            if not ok:
                raise HTTPException(status_code=500, detail="Failed to write sprite to sandbox workspace.")

            files = await asyncio.to_thread(session.workspace.list_media)
            return {
                "filename": target_name,
                "width": width,
                "height": height,
                "size": len(bmp_bytes),
                "bmpFiles": files["bmpFiles"],
            }

        @router.websocket("/ws/comp2017")
        async def comp2017_terminal(websocket: WebSocket) -> None:
            await self._serve(websocket)

        return router

    # ── WebSocket ───────────────────────────────────────────────────────

    async def _serve(self, websocket: WebSocket) -> None:
        await websocket.accept()

        if self.sessions.is_full:
            limit = self.config.max_sessions
            await websocket.send_json(
                {
                    "type": "error",
                    "message": f"Server is currently at max capacity ({limit} active sessions). Please try again later.",
                }
            )
            await websocket.close(code=1013)
            return

        session = Comp2017Session(websocket, self.config)
        self.sessions.add(session.session_id, session)
        watchdog_task = asyncio.create_task(self._idle_watchdog(session))
        messages = _message_router(session)

        try:
            await session.channel.send({"type": "session_ready", "sessionId": session.session_id})
            while True:
                raw_msg = await websocket.receive_text()
                session.touch()
                await messages.dispatch(MessageRouter.parse(raw_msg))
        except WebSocketDisconnect:
            pass
        finally:
            self.sessions.remove(session.session_id)
            watchdog_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await watchdog_task
            await session.shutdown()

    async def _idle_watchdog(self, session: Comp2017Session) -> None:
        try:
            while session.session_id in self.sessions:
                await asyncio.sleep(self.config.watchdog_interval_seconds)
                if session.is_idle():
                    with contextlib.suppress(Exception):
                        await session.send_error(IDLE_MESSAGE)
                        await session.websocket.close(code=1000)
                    break
        except asyncio.CancelledError:
            pass


def _message_router(session: Comp2017Session) -> MessageRouter:
    """Client → server messages handled by a :class:`Comp2017Session`."""
    router = MessageRouter()
    router.on("ping", session.handle_ping)
    router.on("start_server", session.handle_start_server)
    router.on("new_client", session.handle_new_client)
    router.on("input", session.handle_input)
    router.on("resize", session.handle_resize)
    router.on("close_tab", session.handle_close_tab)
    return router
