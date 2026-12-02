"""Game save files stored inside a Citadels sandbox container."""

from __future__ import annotations

import json

from app.core.sandbox import DockerSandbox
from app.core.validation import SafeFilename

SAVE_FILENAME = SafeFilename("json")


class SaveError(Exception):
    """A save operation failed; the message is safe to show to the user."""


class SaveStore:
    """List, read and write validated ``.json`` saves in the sandbox's save directory.

    Methods block on ``docker exec``; call them via ``asyncio.to_thread``.
    """

    def __init__(self, sandbox: DockerSandbox, directory: str, max_bytes: int) -> None:
        self._sandbox = sandbox
        self._directory = directory
        self.max_bytes = max_bytes

    def _path(self, filename: str) -> str:
        return f"{self._directory}/{filename}"

    def list(self) -> list[str]:
        """Return sorted valid save filenames (empty if the directory cannot be listed)."""
        res = self._sandbox.exec(["ls", "-1", self._directory], capture=True)
        if res.returncode != 0:
            return []
        lines = res.stdout.decode("utf-8", errors="replace").splitlines()
        return sorted(line.strip() for line in lines if SAVE_FILENAME.is_valid(line.strip()))

    def read(self, filename: str) -> str | None:
        if not SAVE_FILENAME.is_valid(filename):
            return None
        data = self._sandbox.read_file(self._path(filename), self.max_bytes)
        return None if data is None else data.decode("utf-8", errors="replace")

    def write(self, filename: str, content_bytes: bytes) -> bool:
        if not SAVE_FILENAME.is_valid(filename) or len(content_bytes) > self.max_bytes:
            return False
        return self._sandbox.write_file(self._path(filename), content_bytes)

    def validate_upload(self, filename: object, content: object) -> bytes:
        """Check an uploaded save and return its UTF-8 bytes, or raise :class:`SaveError`."""
        if not SAVE_FILENAME.is_valid(filename):
            raise SaveError("Filename must match [A-Za-z0-9][A-Za-z0-9._-]*.json (max 64 chars).")
        if not isinstance(content, str):
            raise SaveError("Save content must be text.")
        content_bytes = content.encode("utf-8")
        if len(content_bytes) > self.max_bytes:
            raise SaveError("Save file exceeds the 512 KB size limit.")
        try:
            parsed = json.loads(content)
        except json.JSONDecodeError:
            parsed = None
        if not isinstance(parsed, dict):
            raise SaveError("Save file must contain a valid JSON object.")
        return content_bytes
