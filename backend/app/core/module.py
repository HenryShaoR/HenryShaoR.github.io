"""Contract every demo backend implements so the app can mount it uniformly."""

from __future__ import annotations

from typing import Protocol

from fastapi import APIRouter


class DemoModule(Protocol):
    """A self-contained demo: it owns its routes and its runtime state."""

    @property
    def router(self) -> APIRouter: ...
