"""Input validation helpers shared across demos."""

from __future__ import annotations

import re


class SafeFilename:
    """Whitelist validator for user-supplied filenames with a fixed extension.

    Accepts ``[A-Za-z0-9][A-Za-z0-9._-]{0,63}.<ext>`` only, so names can never
    contain path separators or shell metacharacters.
    """

    def __init__(self, extension: str) -> None:
        self.extension = extension
        self.pattern = re.compile(rf"^[A-Za-z0-9][A-Za-z0-9._-]{{0,63}}\.{re.escape(extension)}$")

    def is_valid(self, name: object) -> bool:
        return isinstance(name, str) and self.pattern.match(name) is not None
