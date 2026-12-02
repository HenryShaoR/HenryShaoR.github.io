from dataclasses import dataclass, field

from app.core.sandbox import ContainerLimits


@dataclass(frozen=True)
class CitadelsConfig:
    max_sessions: int = 8
    idle_timeout_seconds: int = 900
    runner_image: str = "citadels-runner:latest"
    container_prefix: str = "citadels-sess-"
    saves_dir: str = "/game"
    max_save_bytes: int = 512 * 1024
    poll_interval_seconds: float = 15.0
    initial_rows: int = 24
    initial_cols: int = 80
    limits: ContainerLimits = field(
        default_factory=lambda: ContainerLimits(memory="256m", cpus="0.5", pids_limit=64)
    )
