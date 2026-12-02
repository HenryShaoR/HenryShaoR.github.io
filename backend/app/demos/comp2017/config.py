from dataclasses import dataclass, field

from app.core.sandbox import ContainerLimits


@dataclass(frozen=True)
class Comp2017Config:
    max_sessions: int = 8
    max_clients_per_session: int = 8
    max_pool_size: int = 16
    default_pool_size: int = 4
    idle_timeout_seconds: int = 900
    watchdog_interval_seconds: float = 5.0
    runner_image: str = "comp2017-runner:latest"
    container_prefix: str = "comp2017-sandbox-"
    workspace_dir: str = "/workspace"
    max_upload_image_bytes: int = 5 * 1024 * 1024
    max_video_bytes: int = 50 * 1024 * 1024
    default_rows: int = 28
    default_cols: int = 100
    limits: ContainerLimits = field(
        default_factory=lambda: ContainerLimits(
            memory="256m", memory_swap="256m", cpus="0.75", pids_limit=128
        )
    )
