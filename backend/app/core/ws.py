"""WebSocket helpers: serialised JSON sending and type-based message dispatch."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Awaitable, Callable
from typing import Any

from fastapi import WebSocket

Message = dict[str, Any]
MessageHandler = Callable[[Message], Awaitable[None]]


def coerce_int(value: object, default: int) -> int:
    """Best-effort int from untrusted JSON (ints, floats, numeric strings); ``default`` otherwise."""
    if isinstance(value, bool):
        return default
    try:
        return int(value)  # type: ignore[call-overload]
    except (TypeError, ValueError, OverflowError):
        return default


class WsChannel:
    """Wraps a WebSocket so concurrent tasks can send JSON without interleaving frames."""

    def __init__(self, websocket: WebSocket) -> None:
        self.websocket = websocket
        self._lock = asyncio.Lock()

    async def send(self, payload: dict[str, object]) -> None:
        async with self._lock:
            await self.websocket.send_json(payload)


class MessageRouter:
    """Maps a message's ``type`` field to a handler (open for new message types).

    Usage::

        router = MessageRouter()
        router.on("ping", handle_ping)
        await router.dispatch(MessageRouter.parse(raw))
    """

    def __init__(self) -> None:
        self._handlers: dict[str, MessageHandler] = {}

    def on(self, msg_type: str, handler: MessageHandler) -> None:
        self._handlers[msg_type] = handler

    @staticmethod
    def parse(raw: str) -> Message:
        """Decode a JSON frame; malformed JSON or non-object payloads become an empty (unhandled) message."""
        try:
            msg = json.loads(raw)
        except json.JSONDecodeError:
            return {}
        return msg if isinstance(msg, dict) else {}

    async def dispatch(self, msg: Message) -> bool:
        """Run the handler for ``msg['type']``; returns whether one was registered."""
        handler = self._handlers.get(msg.get("type"))  # type: ignore[arg-type]
        if handler is None:
            return False
        await handler(msg)
        return True
