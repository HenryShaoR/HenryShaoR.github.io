"""Citadels (Java card game) interactive CLI demo."""

from __future__ import annotations

import contextlib

from fastapi import APIRouter, WebSocket

from app.core.registry import SessionRegistry
from app.demos.citadels.config import CitadelsConfig
from app.demos.citadels.session import CitadelsSession

BUSY_MESSAGE = "\r\n[Server busy: maximum concurrent demo sessions reached. Please try again shortly.]\r\n"


class CitadelsDemo:
    """Mounts ``/api/citadels/health`` and ``/ws/citadels`` and tracks live sessions."""

    def __init__(self, config: CitadelsConfig | None = None) -> None:
        self.config = config or CitadelsConfig()
        self.sessions: SessionRegistry[CitadelsSession] = SessionRegistry(self.config.max_sessions)
        self.router = self._build_router()

    def session_stats(self) -> dict[str, object]:
        return self.sessions.stats()

    def _build_router(self) -> APIRouter:
        router = APIRouter()

        @router.get("/api/citadels/health")
        def citadels_health() -> dict[str, object]:
            """Report Citadels runner gateway readiness and active container session count."""
            return {"status": "OK", **self.session_stats()}

        @router.websocket("/ws/citadels")
        async def citadels_terminal_ws(ws: WebSocket) -> None:
            """Spawn an isolated Citadels runner container attached to a PTY for one WebSocket session."""
            await self._serve(ws)

        return router

    async def _serve(self, ws: WebSocket) -> None:
        await ws.accept()

        if self.sessions.is_full:
            await ws.send_json({"type": "output", "data": BUSY_MESSAGE})
            await ws.send_json({"type": "status", "status": "exited", "container": ""})
            await ws.close()
            return

        session = CitadelsSession(ws, self.config)
        self.sessions.add(session.container_name, session)
        try:
            await session.run()
        finally:
            self.sessions.remove(session.container_name)
            with contextlib.suppress(Exception):
                await ws.close()
