import asyncio
import contextlib
import errno
import fcntl
import io
import json
import os
import pty
import re
import struct
import subprocess
import termios
import time
import uuid
from dataclasses import dataclass, field

from fastapi import APIRouter, File, Header, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import Response
from PIL import Image, ImageOps

MAX_SESSIONS = 8
MAX_CLIENTS_PER_SESSION = 8
MAX_POOL_SIZE = 16
IDLE_TIMEOUT_SECONDS = 900
RUNNER_IMAGE = "comp2017-runner:latest"

SAFE_VIDEO_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\.mp4$")
SAFE_BMP_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\.bmp$")
SAFE_STEM_RE = re.compile(r"[^A-Za-z0-9._-]+")
SERVER_PID_RE = re.compile(r"Server PID:\s*(\d+)\.")

MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024
MAX_VIDEO_BYTES = 50 * 1024 * 1024
MAX_SPRITE_DIM = 128
MAX_USERS_TXT_BYTES = 16 * 1024

router = APIRouter()


@dataclass
class TabHandle:
    tab_id: str
    kind: str  # "server" | "client"
    title: str
    proc: subprocess.Popen[bytes]
    master_fd: int
    reader_task: asyncio.Task[None] | None = None
    alive: bool = True
    suppress_exit_notice: bool = False


@dataclass
class Comp2017Session:
    session_id: str
    container_name: str
    websocket: WebSocket
    ws_lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    server_pid: int | None = None
    pool_size: int = 4
    client_counter: int = 0
    container_started: bool = False
    tabs: dict[str, TabHandle] = field(default_factory=dict)
    cols: int = 100
    rows: int = 28
    last_activity: float = field(default_factory=time.monotonic)


_sessions: dict[str, Comp2017Session] = {}


def set_pty_winsize(fd: int, rows: int, cols: int) -> None:
    clamped_rows = max(10, min(120, rows))
    clamped_cols = max(40, min(300, cols))
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", clamped_rows, clamped_cols, 0, 0))


def _remove_container_sync(container_name: str) -> None:
    subprocess.run(
        ["docker", "rm", "-f", container_name],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )


def _start_container_sync(container_name: str) -> None:
    res = subprocess.run(
        [
            "docker",
            "run",
            "-d",
            "--rm",
            "--init",
            "--name",
            container_name,
            "--network",
            "none",
            "--memory",
            "256m",
            "--memory-swap",
            "256m",
            "--cpus",
            "0.75",
            "--pids-limit",
            "128",
            RUNNER_IMAGE,
            "sleep",
            "infinity",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    if res.returncode != 0:
        raise RuntimeError(res.stderr.strip() or "Failed to start sandbox container")


def _kill_sandbox_processes_sync(container_name: str) -> None:
    script = (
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
    subprocess.run(
        ["docker", "exec", container_name, "sh", "-c", script],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )


def _write_workspace_file_sync(container_name: str, filename: str, content_bytes: bytes) -> bool:
    res = subprocess.run(
        ["docker", "exec", "-i", container_name, "sh", "-c", f'cat > "/workspace/{filename}"'],
        input=content_bytes,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )
    return res.returncode == 0


def _list_workspace_files_sync(container_name: str) -> dict[str, list[dict[str, object]]]:
    cmd = (
        "for ext in mp4 bmp; do "
        'for f in /workspace/*."$ext"; do '
        '[ -f "$f" ] || continue; '
        'sz=$(wc -c < "$f" 2>/dev/null || echo 0); '
        'printf "%s\\t%s\\t%s\\n" "$ext" "${f##*/}" "$sz"; '
        "done; "
        "done"
    )
    res = subprocess.run(
        ["docker", "exec", container_name, "sh", "-c", cmd],
        capture_output=True,
        text=True,
        check=False,
    )
    mp4_files: list[dict[str, object]] = []
    bmp_files: list[dict[str, object]] = []
    if res.returncode != 0:
        return {"mp4Files": mp4_files, "bmpFiles": bmp_files}

    for line in res.stdout.splitlines():
        parts = line.split("\t")
        if len(parts) != 3:
            continue
        ext, name, size_str = parts
        try:
            size = int(size_str.strip())
        except ValueError:
            size = 0
        if ext == "mp4" and SAFE_VIDEO_RE.match(name):
            mp4_files.append({"name": name, "size": size})
        elif ext == "bmp" and SAFE_BMP_RE.match(name):
            bmp_files.append({"name": name, "size": size})

    mp4_files.sort(key=lambda x: str(x["name"]))
    bmp_files.sort(key=lambda x: str(x["name"]))
    return {"mp4Files": mp4_files, "bmpFiles": bmp_files}


def _read_video_bytes_sync(container_name: str, filename: str) -> bytes | None:
    if not SAFE_VIDEO_RE.match(filename):
        return None
    res = subprocess.run(
        ["docker", "exec", container_name, "cat", f"/workspace/{filename}"],
        capture_output=True,
        check=False,
    )
    if res.returncode != 0 or len(res.stdout) > MAX_VIDEO_BYTES:
        return None
    return res.stdout


def _image_bytes_to_bmpv5(raw_bytes: bytes) -> tuple[bytes, int, int]:
    """Convert an uploaded image to the 138-byte header ARGB32 BMPv5 format for libanimate."""
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(raw_bytes))).convert("RGBA")
    if img.width > MAX_SPRITE_DIM or img.height > MAX_SPRITE_DIM:
        img.thumbnail((MAX_SPRITE_DIM, MAX_SPRITE_DIM), Image.Resampling.LANCZOS)

    w, h = img.size
    if w <= 0 or h <= 0:
        raise ValueError("Image has zero dimensions")

    # Pillow outputs top-to-bottom BGRA; libanimate reads bottom-to-top 0xAARRGGBB uint32 pixels.
    flipped = img.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    pixel_bytes = flipped.tobytes("raw", "BGRA")
    img_size = len(pixel_bytes)
    header_size = 14 + 124

    bitmap_header = struct.pack(
        "<2sIHHI",
        b"BM",
        header_size + img_size,
        0,
        0,
        header_size,
    )
    v5_header = struct.pack(
        "<3I2H11I36s4I",
        124,           # bV5Size
        w,             # bV5Width
        h,             # bV5Height
        1,             # bV5Planes
        32,            # bV5BitCount
        3,             # bV5Compression (BI_BITFIELDS)
        img_size,      # bV5SizeImage
        0,             # bV5XPelsPerMeter
        0,             # bV5YPelsPerMeter
        0,             # bV5ClrUsed
        0,             # bV5ClrImportant
        0x00FF0000,    # bV5RedMask
        0x0000FF00,    # bV5GreenMask
        0x000000FF,    # bV5BlueMask
        0xFF000000,    # bV5AlphaMask
        0x73524742,    # bV5CSType ('sRGB')
        b"\x00" * 36,  # bV5Endpoints
        0,             # bV5GammaRed
        0,             # bV5GammaGreen
        0,             # bV5GammaBlue
        0,             # bV5Intent
    )
    # Append the remaining 3 fields (bV5ProfileData, bV5ProfileSize, bV5Reserved) = 12 bytes
    v5_tail = struct.pack("<3I", 0, 0, 0)
    return bitmap_header + v5_header + v5_tail + pixel_bytes, w, h


def _sanitize_users_txt(raw_text: str) -> bytes:
    lines: list[str] = []
    for raw_line in raw_text.splitlines():
        parts = raw_line.strip().split()
        if len(parts) != 2:
            continue
        username, balance_str = parts
        if len(username) > 32:
            username = username[:32]
        try:
            int(balance_str)
        except ValueError:
            continue
        lines.append(f"{username} {balance_str}")
        if len(lines) >= 64:
            break

    if not lines:
        lines = ["alice 100", "bob 50", "charlie 25", "guest 0"]
    encoded = ("\n".join(lines) + "\n").encode("utf-8")
    return encoded[:MAX_USERS_TXT_BYTES]


def _sanitize_sprite_filename(raw_name: str) -> str:
    stem = os.path.splitext(os.path.basename(raw_name or "sprite"))[0]
    cleaned = SAFE_STEM_RE.sub("_", stem).strip("._-")
    if not cleaned:
        cleaned = "sprite"
    cleaned = cleaned[:48]
    return f"{cleaned}.bmp"


async def _send_json(session: Comp2017Session, payload: dict[str, object]) -> None:
    async with session.ws_lock:
        await session.websocket.send_text(json.dumps(payload))


def _close_tab_handle_sync(tab: TabHandle) -> None:
    tab.alive = False
    if tab.master_fd >= 0:
        with contextlib.suppress(OSError):
            os.close(tab.master_fd)
        tab.master_fd = -1
    if tab.proc.poll() is None:
        with contextlib.suppress(OSError):
            tab.proc.terminate()
        try:
            tab.proc.wait(timeout=1.5)
        except subprocess.TimeoutExpired:
            with contextlib.suppress(OSError):
                tab.proc.kill()
            with contextlib.suppress(OSError, subprocess.TimeoutExpired):
                tab.proc.wait(timeout=1.5)


async def _close_all_tabs(session: Comp2017Session) -> None:
    tabs = list(session.tabs.values())
    session.tabs.clear()
    for tab in tabs:
        tab.suppress_exit_notice = True
        if tab.reader_task and not tab.reader_task.done():
            tab.reader_task.cancel()
        await asyncio.to_thread(_close_tab_handle_sync, tab)
        if tab.reader_task:
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await tab.reader_task


async def _spawn_pty_tab(
    session: Comp2017Session,
    tab_id: str,
    kind: str,
    title: str,
    cmd_args: list[str],
    banner_cmd: str,
) -> None:
    loop = asyncio.get_running_loop()
    master_fd, slave_fd = pty.openpty()
    set_pty_winsize(master_fd, session.rows, session.cols)
    os.set_blocking(master_fd, False)

    out_queue: asyncio.Queue[bytes | None] = asyncio.Queue()
    reader_registered = False

    def stop_reader() -> None:
        nonlocal reader_registered
        if reader_registered and master_fd >= 0:
            with contextlib.suppress(Exception):
                loop.remove_reader(master_fd)
            reader_registered = False

    def on_pty_readable() -> None:
        if handle.master_fd < 0:
            stop_reader()
            out_queue.put_nowait(None)
            return
        try:
            chunk = os.read(handle.master_fd, 4096)
        except BlockingIOError:
            return
        except OSError as exc:
            if exc.errno in (errno.EAGAIN, errno.EWOULDBLOCK):
                return
            stop_reader()
            out_queue.put_nowait(None)
            return

        if not chunk:
            stop_reader()
            out_queue.put_nowait(None)
            return

        out_queue.put_nowait(chunk)

    env = os.environ.copy()
    env["TERM"] = "xterm-256color"

    try:
        proc = subprocess.Popen(
            ["docker", "exec", "-it", session.container_name, *cmd_args],
            stdin=slave_fd,
            stdout=slave_fd,
            stderr=slave_fd,
            close_fds=True,
            preexec_fn=os.setsid,
            env=env,
        )
    except Exception:
        with contextlib.suppress(OSError):
            os.close(master_fd)
        raise
    finally:
        with contextlib.suppress(OSError):
            os.close(slave_fd)

    handle = TabHandle(tab_id=tab_id, kind=kind, title=title, proc=proc, master_fd=master_fd)
    session.tabs[tab_id] = handle

    loop.add_reader(master_fd, on_pty_readable)
    reader_registered = True

    await _send_json(session, {"type": "tab_opened", "tabId": tab_id, "kind": kind, "title": title})
    prompt_line = f"\x1b[32msandbox@comp2017\x1b[0m:\x1b[34m/workspace\x1b[0m$ {banner_cmd}\r\n"
    await _send_json(session, {"type": "output", "tabId": tab_id, "data": prompt_line})

    async def reader_loop() -> None:
        server_pid_buffer = ""
        server_announced = False
        try:
            while True:
                chunk = await out_queue.get()
                if chunk is None:
                    break

                session.last_activity = time.monotonic()
                text = chunk.decode("utf-8", errors="replace")
                await _send_json(session, {"type": "output", "tabId": tab_id, "data": text})

                if kind == "server" and not server_announced:
                    server_pid_buffer = (server_pid_buffer + text)[-512:]
                    match = SERVER_PID_RE.search(server_pid_buffer)
                    if match:
                        server_announced = True
                        pid = int(match.group(1))
                        session.server_pid = pid
                        await _send_json(
                            session,
                            {
                                "type": "server_started",
                                "pid": pid,
                                "poolSize": session.pool_size,
                            },
                        )
                        await _spawn_client_tab(session)
        except asyncio.CancelledError:
            pass
        finally:
            handle.alive = False
            stop_reader()
            if handle.master_fd >= 0:
                with contextlib.suppress(OSError):
                    os.close(handle.master_fd)
                handle.master_fd = -1
            if not handle.suppress_exit_notice:
                exit_code = handle.proc.poll()
                if exit_code is None:
                    try:
                        exit_code = await asyncio.to_thread(handle.proc.wait, 2.0)
                    except subprocess.TimeoutExpired:
                        with contextlib.suppress(OSError):
                            handle.proc.kill()
                        with contextlib.suppress(OSError, subprocess.TimeoutExpired):
                            await asyncio.to_thread(handle.proc.wait, 2.0)
                        exit_code = -1
                with contextlib.suppress(Exception):
                    await _send_json(
                        session,
                        {
                            "type": "output",
                            "tabId": tab_id,
                            "data": f"\r\n\x1b[33m[Process exited with code {exit_code} — terminal deactivated]\x1b[0m\r\n",
                        },
                    )
                    await _send_json(
                        session,
                        {"type": "tab_exited", "tabId": tab_id, "exitCode": exit_code},
                    )

    handle.reader_task = asyncio.create_task(reader_loop())


async def _spawn_client_tab(session: Comp2017Session) -> None:
    if session.server_pid is None:
        return
    active_clients = sum(1 for t in session.tabs.values() if t.kind == "client")
    if active_clients >= MAX_CLIENTS_PER_SESSION:
        await _send_json(
            session,
            {"type": "error", "message": f"Maximum of {MAX_CLIENTS_PER_SESSION} client tabs reached."},
        )
        return

    session.client_counter += 1
    idx = session.client_counter
    tab_id = f"client-{idx}"
    title = f"Client {idx}"
    pid_str = str(session.server_pid)
    await _spawn_pty_tab(
        session,
        tab_id=tab_id,
        kind="client",
        title=title,
        cmd_args=["./animate_client", pid_str],
        banner_cmd=f"./animate_client {pid_str}",
    )


async def _start_server_flow(session: Comp2017Session, pool_size: int, users_txt: str) -> None:
    clamped_pool = max(1, min(MAX_POOL_SIZE, pool_size))
    session.pool_size = clamped_pool
    session.server_pid = None
    session.client_counter = 0

    if not session.container_started:
        await _close_all_tabs(session)
        await asyncio.to_thread(_remove_container_sync, session.container_name)
        await asyncio.to_thread(_start_container_sync, session.container_name)
        session.container_started = True
    else:
        await asyncio.to_thread(_kill_sandbox_processes_sync, session.container_name)
        await _close_all_tabs(session)

    users_bytes = _sanitize_users_txt(users_txt)
    ok = await asyncio.to_thread(_write_workspace_file_sync, session.container_name, "users.txt", users_bytes)
    if not ok:
        raise RuntimeError("Failed to write users.txt inside sandbox container")

    await _spawn_pty_tab(
        session,
        tab_id="server",
        kind="server",
        title="Server",
        cmd_args=["./animate_server", str(clamped_pool)],
        banner_cmd=f"./animate_server {clamped_pool}",
    )


@router.get("/api/comp2017/health")
def comp2017_health() -> dict[str, object]:
    return {
        "status": "OK",
        "activeSessions": len(_sessions),
        "maxSessions": MAX_SESSIONS,
        "runnerImage": RUNNER_IMAGE,
    }


@router.get("/api/comp2017/{session_id}/files")
async def list_session_files(session_id: str) -> dict[str, list[dict[str, object]]]:
    session = _sessions.get(session_id)
    if session is None or not session.container_started:
        raise HTTPException(status_code=404, detail="Active session not found.")
    session.last_activity = time.monotonic()
    return await asyncio.to_thread(_list_workspace_files_sync, session.container_name)


@router.get("/api/comp2017/{session_id}/videos/{filename}")
async def get_session_video(
    session_id: str,
    filename: str,
    download: bool = Query(False),
    range_header: str | None = Header(default=None, alias="Range"),
) -> Response:
    session = _sessions.get(session_id)
    if session is None or not session.container_started:
        raise HTTPException(status_code=404, detail="Active session not found.")
    if not SAFE_VIDEO_RE.match(filename):
        raise HTTPException(status_code=400, detail="Invalid video filename.")

    session.last_activity = time.monotonic()
    data = await asyncio.to_thread(_read_video_bytes_sync, session.container_name, filename)
    if data is None:
        raise HTTPException(status_code=404, detail="Video not found or exceeds 50 MB limit.")

    total_len = len(data)
    disposition = f'attachment; filename="{filename}"' if download else f'inline; filename="{filename}"'
    base_headers = {
        "Content-Disposition": disposition,
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-store",
    }

    if not download and range_header and range_header.startswith("bytes="):
        spec = range_header[6:].split(",", 1)[0].strip()
        start_str, _, end_str = spec.partition("-")
        try:
            start = int(start_str) if start_str else 0
            end = int(end_str) if end_str else total_len - 1
        except ValueError:
            raise HTTPException(status_code=416, detail="Invalid byte range.") from None
        if total_len == 0 or start < 0 or start >= total_len:
            raise HTTPException(status_code=416, detail="Requested range not satisfiable.")
        end = min(end, total_len - 1)
        if end < start:
            raise HTTPException(status_code=416, detail="Requested range not satisfiable.")
        chunk = data[start : end + 1]
        return Response(
            content=chunk,
            status_code=206,
            media_type="video/mp4",
            headers={
                **base_headers,
                "Content-Range": f"bytes {start}-{end}/{total_len}",
                "Content-Length": str(len(chunk)),
            },
        )

    return Response(
        content=data,
        media_type="video/mp4",
        headers={
            **base_headers,
            "Content-Length": str(total_len),
        },
    )


@router.post("/api/comp2017/{session_id}/sprites")
async def upload_session_sprite(session_id: str, file: UploadFile = File(...)) -> dict[str, object]:
    session = _sessions.get(session_id)
    if session is None or not session.container_started:
        raise HTTPException(status_code=404, detail="Active session not found.")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty file upload.")
    if len(raw_bytes) > MAX_UPLOAD_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Uploaded image exceeds 5 MB limit.")

    try:
        bmp_bytes, width, height = await asyncio.to_thread(_image_bytes_to_bmpv5, raw_bytes)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc

    target_name = _sanitize_sprite_filename(file.filename or "sprite.png")
    session.last_activity = time.monotonic()
    ok = await asyncio.to_thread(_write_workspace_file_sync, session.container_name, target_name, bmp_bytes)
    if not ok:
        raise HTTPException(status_code=500, detail="Failed to write sprite to sandbox workspace.")

    files = await asyncio.to_thread(_list_workspace_files_sync, session.container_name)
    return {
        "filename": target_name,
        "width": width,
        "height": height,
        "size": len(bmp_bytes),
        "bmpFiles": files["bmpFiles"],
    }


@router.websocket("/ws/comp2017")
async def comp2017_terminal(websocket: WebSocket) -> None:
    await websocket.accept()

    if len(_sessions) >= MAX_SESSIONS:
        await websocket.send_text(
            json.dumps(
                {
                    "type": "error",
                    "message": f"Server is currently at max capacity ({MAX_SESSIONS} active sessions). Please try again later.",
                }
            )
        )
        await websocket.close(code=1013)
        return

    session_id = uuid.uuid4().hex[:16]
    container_name = f"comp2017-sandbox-{session_id}"
    session = Comp2017Session(
        session_id=session_id,
        container_name=container_name,
        websocket=websocket,
    )
    _sessions[session_id] = session

    async def idle_watchdog() -> None:
        try:
            while session_id in _sessions:
                await asyncio.sleep(5)
                if time.monotonic() - session.last_activity > IDLE_TIMEOUT_SECONDS:
                    with contextlib.suppress(Exception):
                        await _send_json(
                            session,
                            {
                                "type": "error",
                                "message": "Session timed out after 15 minutes of inactivity.",
                            },
                        )
                        await websocket.close(code=1000)
                    break
        except asyncio.CancelledError:
            pass

    watchdog_task = asyncio.create_task(idle_watchdog())

    try:
        await _send_json(session, {"type": "session_ready", "sessionId": session_id})

        while True:
            raw_msg = await websocket.receive_text()
            session.last_activity = time.monotonic()
            try:
                msg = json.loads(raw_msg)
            except json.JSONDecodeError:
                continue

            msg_type = msg.get("type")

            if msg_type == "ping":
                continue

            if msg_type == "start_server":
                pool_size = int(msg.get("poolSize", 4))
                users_txt = str(msg.get("usersTxt", ""))
                try:
                    await _start_server_flow(session, pool_size, users_txt)
                except Exception as exc:
                    await _send_json(session, {"type": "error", "message": str(exc)})

            elif msg_type == "new_client":
                if not session.container_started or session.server_pid is None:
                    await _send_json(
                        session,
                        {"type": "error", "message": "Start the server before adding a client."},
                    )
                else:
                    await _spawn_client_tab(session)

            elif msg_type == "input":
                tab_id = str(msg.get("tabId", ""))
                data = str(msg.get("data", ""))
                tab = session.tabs.get(tab_id)
                if tab and tab.kind == "client" and tab.alive and tab.master_fd >= 0 and data:
                    await asyncio.to_thread(os.write, tab.master_fd, data.encode("utf-8"))

            elif msg_type == "resize":
                session.cols = int(msg.get("cols", session.cols))
                session.rows = int(msg.get("rows", session.rows))
                for tab in session.tabs.values():
                    if tab.alive and tab.master_fd >= 0:
                        with contextlib.suppress(OSError):
                            set_pty_winsize(tab.master_fd, session.rows, session.cols)

            elif msg_type == "close_tab":
                tab_id = str(msg.get("tabId", ""))
                tab = session.tabs.get(tab_id)
                if tab and tab.kind == "client":
                    session.tabs.pop(tab_id, None)
                    if tab.reader_task and not tab.reader_task.done():
                        tab.reader_task.cancel()
                    await asyncio.to_thread(_close_tab_handle_sync, tab)

    except WebSocketDisconnect:
        pass
    finally:
        _sessions.pop(session_id, None)
        watchdog_task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await watchdog_task
        if session.container_started:
            await asyncio.to_thread(_remove_container_sync, container_name)
        await _close_all_tabs(session)
