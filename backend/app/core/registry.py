"""Capacity-limited registry of live demo sessions."""

from __future__ import annotations

from typing import Generic, TypeVar

T = TypeVar("T")


class SessionRegistry(Generic[T]):
    """Tracks active sessions by key and enforces a maximum concurrent count."""

    def __init__(self, capacity: int) -> None:
        self.capacity = capacity
        self._items: dict[str, T] = {}

    def __len__(self) -> int:
        return len(self._items)

    def __contains__(self, key: object) -> bool:
        return key in self._items

    @property
    def is_full(self) -> bool:
        return len(self._items) >= self.capacity

    def add(self, key: str, item: T) -> None:
        self._items[key] = item

    def get(self, key: str) -> T | None:
        return self._items.get(key)

    def remove(self, key: str) -> None:
        self._items.pop(key, None)

    def stats(self) -> dict[str, object]:
        return {"activeSessions": len(self), "maxSessions": self.capacity}
