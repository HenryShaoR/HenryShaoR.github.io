"""The COMP2017 sandbox container and its ``/workspace`` directory."""

from __future__ import annotations

from app.core.sandbox import DockerSandbox
from app.demos.comp2017.config import Comp2017Config
from app.demos.comp2017.media import BMP_FILENAME, VIDEO_FILENAME

WorkspaceListing = dict[str, list[dict[str, object]]]

_KILL_SANDBOX_PROCESSES_SCRIPT = (
    "for f in /proc/[0-9]*/comm; do "
    '[ -r "$f" ] || continue; '
    'read -r cmd < "$f" || true; '
    'if [ "$cmd" = "animate_server" ] || [ "$cmd" = "animate_client" ]; then '
    'pid="${f#/proc/}"; pid="${pid%/comm}"; '
    'kill -9 "$pid" 2>/dev/null || true; '
    "fi; "
    "done; "
    "rm -f /workspace/FIFO_*"
)

_LIST_MEDIA_SCRIPT = (
    "for ext in mp4 bmp; do "
    'for f in /workspace/*."$ext"; do '
    '[ -f "$f" ] || continue; '
    'sz=$(wc -c < "$f" 2>/dev/null || echo 0); '
    'printf "%s\\t%s\\t%s\\n" "$ext" "${f##*/}" "$sz"; '
    "done; "
    "done"
)


class Comp2017Workspace:
    """Long-lived sandbox container (``sleep infinity``) plus file operations on it.

    Methods block on the Docker CLI; call them via ``asyncio.to_thread``.
    """

    def __init__(self, sandbox: DockerSandbox, config: Comp2017Config) -> None:
        self.sandbox = sandbox
        self._config = config

    def _path(self, filename: str) -> str:
        return f"{self._config.workspace_dir}/{filename}"

    def start(self) -> None:
        self.sandbox.start_detached(["sleep", "infinity"])

    def remove(self) -> None:
        self.sandbox.remove()

    def kill_sandbox_processes(self) -> None:
        """Kill any running server/client binaries and remove their FIFOs."""
        self.sandbox.exec(["sh", "-c", _KILL_SANDBOX_PROCESSES_SCRIPT])

    def write_file(self, filename: str, content: bytes) -> bool:
        """Write into the workspace; the path is passed as an argv element, never through a shell."""
        if "/" in filename or filename in {"", ".", ".."}:
            return False
        return self.sandbox.write_file(self._path(filename), content)

    def list_media(self) -> WorkspaceListing:
        """Return ``{"mp4Files": [...], "bmpFiles": [...]}`` sorted by name."""
        res = self.sandbox.exec(["sh", "-c", _LIST_MEDIA_SCRIPT], capture=True)
        mp4_files: list[dict[str, object]] = []
        bmp_files: list[dict[str, object]] = []
        if res.returncode != 0:
            return {"mp4Files": mp4_files, "bmpFiles": bmp_files}

        for line in res.stdout.decode("utf-8", errors="replace").splitlines():
            parts = line.split("\t")
            if len(parts) != 3:
                continue
            ext, name, size_str = parts
            try:
                size = int(size_str.strip())
            except ValueError:
                size = 0
            if ext == "mp4" and VIDEO_FILENAME.is_valid(name):
                mp4_files.append({"name": name, "size": size})
            elif ext == "bmp" and BMP_FILENAME.is_valid(name):
                bmp_files.append({"name": name, "size": size})

        mp4_files.sort(key=lambda x: str(x["name"]))
        bmp_files.sort(key=lambda x: str(x["name"]))
        return {"mp4Files": mp4_files, "bmpFiles": bmp_files}

    def read_video(self, filename: str) -> bytes | None:
        if not VIDEO_FILENAME.is_valid(filename):
            return None
        return self.sandbox.read_file(self._path(filename), self._config.max_video_bytes)
