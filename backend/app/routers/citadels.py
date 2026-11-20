import asyncio
import contextlib
import errno
import fcntl
import json
import os
import pty
import re
import struct
import subprocess
import termios
import time
import uuid

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

MAX_SESSIONS = 8
IDLE_TIMEOUT_SECONDS = 900
RUNNER_IMAGE = "citadels-runner:latest"
SAFE_SAVE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\.json$")
MAX_SAVE_BYTES = 512 * 1024

router = APIRouter()
active_sessions: set[str] = set()


def set_pty_winsize(fd: int, rows: int, cols: int) -> None:
    """Set the pseudo-terminal window size within safe bounds."""
    clamped_rows = max(10, min(120, rows))
    clamped_cols = max(40, min(300, cols))
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", clamped_rows, clamped_cols, 0, 0))


def remove_container_sync(container_name: str) -> None:
    """Forcefully remove an ephemeral session container."""
    subprocess.run(
        ["docker", "rm", "-f", container_name],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )


def reap_process_sync(proc: subprocess.Popen[bytes]) -> None:
    """Terminate and wait on a child process so it cannot remain a zombie."""
    if proc.poll() is None:
        with contextlib.suppress(OSError):
            proc.terminate()
        try:
            proc.wait(timeout=2.0)
        except subprocess.TimeoutExpired:
            with contextlib.suppress(OSError):
                proc.kill()
            with contextlib.suppress(OSError, subprocess.TimeoutExpired):
                proc.wait(timeout=2.0)


def list_saves_sync(container_name: str) -> list[str]:
    """Return sorted valid .json save filenames inside /game in the session container."""
    res = subprocess.run(
        ["docker", "exec", container_name, "ls", "-1", "/game"],
        capture_output=True,
        text=True,
        check=False,
    )
    if res.returncode != 0:
        return []
    return sorted(line.strip() for line in res.stdout.splitlines() if SAFE_SAVE_RE.match(line.strip()))


def read_save_sync(container_name: str, filename: str) -> str | None:
    """Read a validated .json save file from /game inside the session container."""
    if not SAFE_SAVE_RE.match(filename):
        return None
    res = subprocess.run(
        ["docker", "exec", container_name, "cat", f"/game/{filename}"],
        capture_output=True,
        check=False,
    )
    if res.returncode != 0 or len(res.stdout) > MAX_SAVE_BYTES:
        return None
    return res.stdout.decode("utf-8", errors="replace")


def write_save_sync(container_name: str, filename: str, content_bytes: bytes) -> bool:
    """Write validated JSON save bytes into /game inside the session container."""
    if not SAFE_SAVE_RE.match(filename) or len(content_bytes) > MAX_SAVE_BYTES:
        return False
    res = subprocess.run(
        ["docker", "exec", "-i", container_name, "tee", f"/game/{filename}"],
        input=content_bytes,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )
    return res.returncode == 0


@router.get("/api/citadels/health")
def citadels_health() -> dict[str, object]:
    """Report Citadels runner gateway readiness and active container session count."""
    return {
        "status": "OK",
        "activeSessions": len(active_sessions),
        "maxSessions": MAX_SESSIONS,
    }


@router.websocket("/ws/citadels")
async def citadels_terminal_ws(ws: WebSocket) -> None:
    """Spawn an isolated Citadels runner container attached to a PTY for one WebSocket session."""
    await ws.accept()

    if len(active_sessions) >= MAX_SESSIONS:
        await ws.send_json({
            "type": "output",
            "data": "\r\n[Server busy: maximum concurrent demo sessions reached. Please try again shortly.]\r\n",
        })
        await ws.send_json({"type": "status", "status": "exited", "container": ""})
        await ws.close()
        return

    container_name = f"citadels-sess-{uuid.uuid4().hex[:10]}"
    active_sessions.add(container_name)

    loop = asyncio.get_running_loop()
    master_fd: int | None = None
    slave_fd: int | None = None
    proc: subprocess.Popen[bytes] | None = None
    reader_registered = False
    out_queue: asyncio.Queue[bytes | None] = asyncio.Queue()

    def on_pty_readable() -> None:
        nonlocal reader_registered
        if master_fd is None:
            return
        try:
            chunk = os.read(master_fd, 4096)
        except BlockingIOError:
            return
        except OSError as exc:
            if exc.errno in (errno.EAGAIN, errno.EWOULDBLOCK):
                return
            with contextlib.suppress(Exception):
                loop.remove_reader(master_fd)
            reader_registered = False
            out_queue.put_nowait(None)
            return

        if not chunk:
            with contextlib.suppress(Exception):
                loop.remove_reader(master_fd)
            reader_registered = False
            out_queue.put_nowait(None)
            return

        out_queue.put_nowait(chunk)

    recv_task: asyncio.Task[str] | None = None
    forward_task: asyncio.Task[None] | None = None
    send_lock = asyncio.Lock()

    async def send_event(payload: dict[str, object]) -> None:
        async with send_lock:
            await ws.send_json(payload)

    async def forward_pty_output() -> None:
        while True:
            chunk = await out_queue.get()
            if chunk is None:
                with contextlib.suppress(Exception):
                    await send_event({"type": "status", "status": "exited", "container": container_name})
                return
            await send_event({"type": "output", "data": chunk.decode("utf-8", errors="replace")})

    try:
        master_fd, slave_fd = pty.openpty()
        set_pty_winsize(master_fd, 24, 80)
        os.set_blocking(master_fd, False)

        proc = subprocess.Popen(
            [
                "docker",
                "run",
                "--rm",
                "-it",
                "--name",
                container_name,
                "--network=none",
                "--memory=256m",
                "--cpus=0.5",
                "--pids-limit=64",
                RUNNER_IMAGE,
            ],
            stdin=slave_fd,
            stdout=slave_fd,
            stderr=slave_fd,
            close_fds=True,
            start_new_session=True,
        )
        os.close(slave_fd)
        slave_fd = None

        loop.add_reader(master_fd, on_pty_readable)
        reader_registered = True

        await send_event({"type": "status", "status": "running", "container": container_name})

        forward_task = asyncio.create_task(forward_pty_output())
        recv_task = asyncio.create_task(ws.receive_text())
        last_input_time = time.monotonic()

        while True:
            done, _ = await asyncio.wait(
                {recv_task, forward_task},
                timeout=15.0,
                return_when=asyncio.FIRST_COMPLETED,
            )

            if forward_task in done:
                with contextlib.suppress(Exception):
                    forward_task.result()
                break

            if recv_task in done:
                try:
                    raw = recv_task.result()
                except WebSocketDisconnect:
                    break

                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    msg = {}

                msg_type = msg.get("type")
                if msg_type == "input":
                    data = msg.get("data")
                    if isinstance(data, str) and data and master_fd is not None:
                        last_input_time = time.monotonic()
                        with contextlib.suppress(OSError):
                            os.write(master_fd, data.encode("utf-8"))
                elif msg_type == "resize" and master_fd is not None:
                    cols = msg.get("cols")
                    rows = msg.get("rows")
                    if isinstance(cols, int) and isinstance(rows, int):
                        with contextlib.suppress(OSError):
                            set_pty_winsize(master_fd, rows, cols)
                elif msg_type == "ping":
                    await send_event({"type": "pong"})
                elif msg_type == "list_saves":
                    last_input_time = time.monotonic()
                    files = await asyncio.to_thread(list_saves_sync, container_name)
                    await send_event({"type": "saves_list", "files": files})
                elif msg_type == "download_save":
                    last_input_time = time.monotonic()
                    filename = msg.get("filename")
                    if not isinstance(filename, str) or not SAFE_SAVE_RE.match(filename):
                        await send_event({"type": "save_error", "message": "Invalid save filename."})
                    else:
                        content = await asyncio.to_thread(read_save_sync, container_name, filename)
                        if content is None:
                            await send_event({
                                "type": "save_error",
                                "message": f"Could not read '{filename}' (missing or exceeds 512 KB).",
                            })
                        else:
                            await send_event({
                                "type": "save_content",
                                "filename": filename,
                                "content": content,
                            })
                elif msg_type == "upload_save":
                    last_input_time = time.monotonic()
                    filename = msg.get("filename")
                    content = msg.get("content")
                    if not isinstance(filename, str) or not SAFE_SAVE_RE.match(filename):
                        await send_event({
                            "type": "save_error",
                            "message": "Filename must match [A-Za-z0-9][A-Za-z0-9._-]*.json (max 64 chars).",
                        })
                    elif not isinstance(content, str):
                        await send_event({"type": "save_error", "message": "Save content must be text."})
                    else:
                        content_bytes = content.encode("utf-8")
                        if len(content_bytes) > MAX_SAVE_BYTES:
                            await send_event({
                                "type": "save_error",
                                "message": "Save file exceeds the 512 KB size limit.",
                            })
                        else:
                            try:
                                parsed = json.loads(content)
                            except json.JSONDecodeError:
                                parsed = None
                            if not isinstance(parsed, dict):
                                await send_event({
                                    "type": "save_error",
                                    "message": "Save file must contain a valid JSON object.",
                                })
                            else:
                                ok = await asyncio.to_thread(
                                    write_save_sync, container_name, filename, content_bytes
                                )
                                if ok:
                                    files = await asyncio.to_thread(list_saves_sync, container_name)
                                    await send_event({
                                        "type": "save_uploaded",
                                        "filename": filename,
                                        "files": files,
                                    })
                                else:
                                    await send_event({
                                        "type": "save_error",
                                        "message": f"Failed to write '{filename}' into the sandbox.",
                                    })

                recv_task = asyncio.create_task(ws.receive_text())
            else:
                if proc.poll() is not None and out_queue.empty():
                    with contextlib.suppress(Exception):
                        await send_event({"type": "status", "status": "exited", "container": container_name})
                    break
                if time.monotonic() - last_input_time > IDLE_TIMEOUT_SECONDS:
                    with contextlib.suppress(Exception):
                        await send_event({
                            "type": "output",
                            "data": "\r\n[Session closed after 15 minutes of inactivity.]\r\n",
                        })
                        await send_event({"type": "status", "status": "exited", "container": container_name})
                    break
    except WebSocketDisconnect:
        pass
    finally:
        if recv_task is not None and not recv_task.done():
            recv_task.cancel()
            with contextlib.suppress(BaseException):
                await recv_task
        if forward_task is not None and not forward_task.done():
            forward_task.cancel()
            with contextlib.suppress(BaseException):
                await forward_task
        if slave_fd is not None:
            with contextlib.suppress(OSError):
                os.close(slave_fd)
        if master_fd is not None:
            if reader_registered:
                with contextlib.suppress(Exception):
                    loop.remove_reader(master_fd)
            with contextlib.suppress(OSError):
                os.close(master_fd)
        await asyncio.to_thread(remove_container_sync, container_name)
        if proc is not None:
            await asyncio.to_thread(reap_process_sync, proc)
        active_sessions.discard(container_name)
        with contextlib.suppress(Exception):
            await ws.close()
