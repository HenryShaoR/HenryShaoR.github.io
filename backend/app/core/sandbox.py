"""Thin object wrapper around the Docker CLI for one ephemeral sandbox container.

All methods are blocking; call them through ``asyncio.to_thread`` from async code.
"""

from __future__ import annotations

import subprocess
from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class ContainerLimits:
    """Resource isolation flags applied to every sandbox container."""

    memory: str
    cpus: str
    pids_limit: int
    memory_swap: str | None = None
    network: str = "none"

    def to_args(self) -> list[str]:
        args = [f"--network={self.network}", f"--memory={self.memory}"]
        if self.memory_swap is not None:
            args.append(f"--memory-swap={self.memory_swap}")
        args += [f"--cpus={self.cpus}", f"--pids-limit={self.pids_limit}"]
        return args


class DockerSandbox:
    """A named Docker container that runs untrusted demo code in isolation."""

    def __init__(self, container_name: str, image: str, limits: ContainerLimits) -> None:
        self.name = container_name
        self.image = image
        self.limits = limits

    # ── Command builders (for processes attached to a PTY) ──────────────

    def interactive_start_argv(self) -> list[str]:
        """``docker start -ai``: attach the caller's TTY to a container made by :meth:`create_interactive`."""
        return ["docker", "start", "-ai", self.name]

    def interactive_exec_argv(self, command: Sequence[str]) -> list[str]:
        """``docker exec -it`` for running ``command`` inside the started container."""
        return ["docker", "exec", "-it", self.name, *command]

    # ── Lifecycle ───────────────────────────────────────────────────────

    def create_interactive(self) -> None:
        """Create (without starting) a TTY container running the image's entrypoint.

        Creating synchronously before attaching means the container exists by the time
        any cleanup runs, so :meth:`remove` can never race with its creation.
        """
        res = subprocess.run(
            ["docker", "create", "--rm", "-it", "--name", self.name, *self.limits.to_args(), self.image],
            capture_output=True,
            text=True,
            check=False,
        )
        if res.returncode != 0:
            raise RuntimeError(res.stderr.strip() or "Failed to create sandbox container")

    def start_detached(self, command: Sequence[str]) -> None:
        """Start the container in the background running ``command``."""
        res = subprocess.run(
            ["docker", "run", "-d", "--rm", "--init", "--name", self.name, *self.limits.to_args(), self.image, *command],
            capture_output=True,
            text=True,
            check=False,
        )
        if res.returncode != 0:
            raise RuntimeError(res.stderr.strip() or "Failed to start sandbox container")

    def remove(self) -> None:
        """Forcefully remove the container (no-op if it does not exist)."""
        subprocess.run(
            ["docker", "rm", "-f", self.name],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )

    # ── Exec helpers ────────────────────────────────────────────────────

    def exec(
        self,
        command: Sequence[str],
        *,
        stdin: bytes | None = None,
        capture: bool = False,
    ) -> subprocess.CompletedProcess[bytes]:
        """Run ``command`` in the container; output is discarded unless ``capture``."""
        argv = ["docker", "exec", *(["-i"] if stdin is not None else []), self.name, *command]
        if capture:
            return subprocess.run(argv, input=stdin, capture_output=True, check=False)
        return subprocess.run(
            argv,
            input=stdin,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )

    def read_file(self, path: str, max_bytes: int) -> bytes | None:
        """Return the file's bytes, or ``None`` if missing or larger than ``max_bytes``."""
        res = self.exec(["cat", path], capture=True)
        if res.returncode != 0 or len(res.stdout) > max_bytes:
            return None
        return res.stdout

    def write_file(self, path: str, content: bytes) -> bool:
        """Write ``content`` to ``path`` via ``tee`` (path passed as an argv element)."""
        return self.exec(["tee", path], stdin=content).returncode == 0
