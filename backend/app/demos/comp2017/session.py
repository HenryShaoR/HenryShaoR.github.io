"""One multiplexed WebSocket session: a sandbox running animate_server plus client tabs."""

from __future__ import annotations

import asyncio
import contextlib
import os
import time
import uuid
from collections.abc import Sequence

from fastapi import WebSocket

from app.core.pty_process import PtyProcess
from app.core.sandbox import DockerSandbox
from app.core.ws import Message, WsChannel, coerce_int
from app.demos.comp2017.config import Comp2017Config
from app.demos.comp2017.media import sanitize_users_txt
from app.demos.comp2017.terminal_tab import (
    ExitListener,
    OutputListener,
    ServerPidDetector,
    TabKind,
    TerminalTab,
)
from app.demos.comp2017.workspace import Comp2017Workspace

SERVER_TAB_ID = "server"
PROMPT = "\x1b[32msandbox@comp2017\x1b[0m:\x1b[34m/workspace\x1b[0m$ "


class Comp2017Session:
    """Container lifecycle, terminal tabs and the server→client handshake for one user.

    Server → client messages: ``session_ready``, ``tab_opened``, ``output``,
    ``server_started``, ``tab_exited``, ``error``.
    """

    def __init__(self, websocket: WebSocket, config: Comp2017Config) -> None:
        self.session_id = uuid.uuid4().hex[:16]
        self.container_name = f"{config.container_prefix}{self.session_id}"
        self.websocket = websocket
        self.channel = WsChannel(websocket)
        self.workspace = Comp2017Workspace(
            DockerSandbox(self.container_name, config.runner_image, config.limits), config
        )
        self._config = config

        self.server_pid: int | None = None
        self.pool_size = config.default_pool_size
        self.client_counter = 0
        self.container_started = False
        self.tabs: dict[str, TerminalTab] = {}
        self.cols = config.default_cols
        self.rows = config.default_rows
        self.last_activity = time.monotonic()

    # ── Activity / idle ─────────────────────────────────────────────────

    def touch(self) -> None:
        self.last_activity = time.monotonic()

    def is_idle(self) -> bool:
        return time.monotonic() - self.last_activity > self._config.idle_timeout_seconds

    async def send_error(self, message: str) -> None:
        await self.channel.send({"type": "error", "message": message})

    # ── Server / clients ────────────────────────────────────────────────

    async def start_server(self, pool_size: int, users_txt: str) -> None:
        """(Re)start the sandbox processes and launch ``animate_server`` in the server tab."""
        clamped_pool = max(1, min(self._config.max_pool_size, pool_size))
        self.pool_size = clamped_pool
        self.server_pid = None
        self.client_counter = 0

        if not self.container_started:
            await self.close_all_tabs()
            await asyncio.to_thread(self.workspace.remove)
            await asyncio.to_thread(self.workspace.start)
            self.container_started = True
        else:
            # Silence the old tabs first: killing their processes makes them hit EOF, and their
            # exit notices would otherwise reach the browser after it has reset the tab list.
            for tab in self.tabs.values():
                tab.silence()
            await asyncio.to_thread(self.workspace.kill_sandbox_processes)
            await self.close_all_tabs()

        users_bytes = sanitize_users_txt(users_txt)
        ok = await asyncio.to_thread(self.workspace.write_file, "users.txt", users_bytes)
        if not ok:
            raise RuntimeError("Failed to write users.txt inside sandbox container")

        await self._open_tab(
            SERVER_TAB_ID,
            kind="server",
            title="Server",
            command=["./animate_server", str(clamped_pool)],
        )

    async def spawn_client(self) -> None:
        """Open a new ``animate_client`` tab connected to the running server."""
        if self.server_pid is None:
            return
        active_clients = sum(1 for t in self.tabs.values() if t.kind == "client")
        limit = self._config.max_clients_per_session
        if active_clients >= limit:
            await self.send_error(f"Maximum of {limit} client tabs reached.")
            return

        self.client_counter += 1
        idx = self.client_counter
        await self._open_tab(
            f"client-{idx}",
            kind="client",
            title=f"Client {idx}",
            command=["./animate_client", str(self.server_pid)],
        )

    # ── Tabs ────────────────────────────────────────────────────────────

    async def _open_tab(self, tab_id: str, *, kind: TabKind, title: str, command: Sequence[str]) -> None:
        env = os.environ.copy()
        env["TERM"] = "xterm-256color"
        pty = PtyProcess.spawn(
            self.workspace.sandbox.interactive_exec_argv(command),
            rows=self.rows,
            cols=self.cols,
            env=env,
            start_new_session=True,
        )
        tab = TerminalTab(tab_id=tab_id, kind=kind, title=title, pty=pty)
        self.tabs[tab_id] = tab
        tab.capture_output()

        await self.channel.send({"type": "tab_opened", "tabId": tab_id, "kind": kind, "title": title})
        await self.channel.send({"type": "output", "tabId": tab_id, "data": f"{PROMPT}{' '.join(command)}\r\n"})

        tab.stream_output(self._output_listener(tab), self._exit_listener(tab))

    def _output_listener(self, tab: TerminalTab) -> OutputListener:
        detector = ServerPidDetector() if tab.kind == "server" else None

        async def on_output(text: str) -> None:
            self.touch()
            await self.channel.send({"type": "output", "tabId": tab.tab_id, "data": text})
            if detector is None:
                return
            pid = detector.feed(text)
            if pid is not None:
                self.server_pid = pid
                await self.channel.send({"type": "server_started", "pid": pid, "poolSize": self.pool_size})
                await self.spawn_client()

        return on_output

    def _exit_listener(self, tab: TerminalTab) -> ExitListener:
        async def on_exit(exit_code: int) -> None:
            notice = f"\r\n\x1b[33m[Process exited with code {exit_code} — terminal deactivated]\x1b[0m\r\n"
            await self.channel.send({"type": "output", "tabId": tab.tab_id, "data": notice})
            await self.channel.send({"type": "tab_exited", "tabId": tab.tab_id, "exitCode": exit_code})

        return on_exit

    async def close_all_tabs(self) -> None:
        tabs = list(self.tabs.values())
        self.tabs.clear()
        for tab in tabs:
            await tab.close(silent=True)

    async def close_client_tab(self, tab_id: str) -> None:
        tab = self.tabs.get(tab_id)
        if tab and tab.kind == "client":
            self.tabs.pop(tab_id, None)
            await tab.close(silent=False)

    async def write_input(self, tab_id: str, data: str) -> None:
        tab = self.tabs.get(tab_id)
        if tab and tab.accepts_input and data:
            # The process can exit between the check and the write; losing the keystrokes is fine.
            with contextlib.suppress(OSError):
                await asyncio.to_thread(tab.pty.write, data.encode("utf-8"))

    def resize(self, rows: int, cols: int) -> None:
        self.cols = cols
        self.rows = rows
        for tab in self.tabs.values():
            if tab.alive and tab.pty.is_open:
                with contextlib.suppress(OSError):
                    tab.pty.resize(self.rows, self.cols)

    # ── Message handlers (see Comp2017Demo for the router) ──────────────

    async def handle_start_server(self, msg: Message) -> None:
        pool_size = coerce_int(msg.get("poolSize"), self._config.default_pool_size)
        users_txt = str(msg.get("usersTxt", ""))
        try:
            await self.start_server(pool_size, users_txt)
        except Exception as exc:
            await self.send_error(str(exc))

    async def handle_new_client(self, _msg: Message) -> None:
        if not self.container_started or self.server_pid is None:
            await self.send_error("Start the server before adding a client.")
        else:
            await self.spawn_client()

    async def handle_input(self, msg: Message) -> None:
        await self.write_input(str(msg.get("tabId", "")), str(msg.get("data", "")))

    async def handle_resize(self, msg: Message) -> None:
        self.resize(rows=coerce_int(msg.get("rows"), self.rows), cols=coerce_int(msg.get("cols"), self.cols))

    async def handle_close_tab(self, msg: Message) -> None:
        await self.close_client_tab(str(msg.get("tabId", "")))

    async def handle_ping(self, _msg: Message) -> None:
        return None

    # ── Teardown ────────────────────────────────────────────────────────

    async def shutdown(self) -> None:
        if self.container_started:
            await asyncio.to_thread(self.workspace.remove)
        await self.close_all_tabs()
