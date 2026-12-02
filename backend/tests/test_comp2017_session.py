import asyncio
import subprocess
from dataclasses import replace

import pytest

from app.demos.comp2017.config import Comp2017Config
from app.demos.comp2017.session import PROMPT, Comp2017Session
from app.demos.comp2017.terminal_tab import ServerPidDetector
from app.demos.comp2017.workspace import Comp2017Workspace
from tests.conftest import FakeChannel, FakeSandbox, drain, run


def make_session(**config_overrides):
    config = replace(Comp2017Config(), **config_overrides)
    session = Comp2017Session(websocket=None, config=config)  # type: ignore[arg-type]
    sandbox = FakeSandbox(session.container_name)
    session.workspace = Comp2017Workspace(sandbox, config)  # type: ignore[arg-type]
    session.channel = FakeChannel()  # type: ignore[assignment]
    return session, session.channel, sandbox


async def start_with_client(session, fake_ptys, pid=4242):
    await session.start_server(2, "alice 1\n")
    fake_ptys[0].emit(f"Server PID: {pid}.\n")
    await drain()


# ── ServerPidDetector ───────────────────────────────────────────────────


def test_pid_detector_handles_split_chunks_and_reports_once():
    d = ServerPidDetector()
    assert d.feed("booting...\nServer PI") is None
    assert d.feed("D: 1234.\n") == 1234
    assert d.feed("Server PID: 99.") is None and d.found


def test_pid_detector_window_is_bounded():
    d = ServerPidDetector(window=16)
    d.feed("x" * 1000)
    assert d.feed("Server PID: 7.") == 7


# ── Workspace ───────────────────────────────────────────────────────────


def test_workspace_list_media_parses_and_filters():
    session, _, sandbox = make_session()
    listing = b"mp4\tb.mp4\t20\nmp4\ta.mp4\tbad\nbmp\ts.bmp\t5\nmp4\t../x.mp4\t1\nbroken line\n"
    sandbox.exec_results["sh"] = subprocess.CompletedProcess([], 0, listing, b"")
    assert session.workspace.list_media() == {
        "mp4Files": [{"name": "a.mp4", "size": 0}, {"name": "b.mp4", "size": 20}],
        "bmpFiles": [{"name": "s.bmp", "size": 5}],
    }
    sandbox.exec_results["sh"] = subprocess.CompletedProcess([], 1, b"", b"")
    assert session.workspace.list_media() == {"mp4Files": [], "bmpFiles": []}


def test_workspace_read_video_validates_name_and_size():
    session, _, sandbox = make_session(max_video_bytes=4)
    sandbox.files["/workspace/a.mp4"] = b"1234"
    sandbox.files["/workspace/big.mp4"] = b"12345"
    assert session.workspace.read_video("a.mp4") == b"1234"
    assert session.workspace.read_video("big.mp4") is None
    assert session.workspace.read_video("../a.mp4") is None


def test_workspace_write_uses_argv_not_shell():
    """B5: the filename used to be interpolated into a `sh -c` string."""
    session, _, sandbox = make_session()
    assert session.workspace.write_file('a"; rm -rf ~; ".bmp', b"x") is True
    assert sandbox.calls[-1] == ("write_file", ('/workspace/a"; rm -rf ~; ".bmp', b"x"))
    assert all(name != "exec" for name in sandbox.names())


@pytest.mark.parametrize("name", ["../etc/passwd", "a/b.bmp", "", ".", ".."])
def test_workspace_write_rejects_paths_outside_workspace(name):
    session, _, sandbox = make_session()
    assert session.workspace.write_file(name, b"x") is False
    assert sandbox.calls == []


# ── Server / client lifecycle ───────────────────────────────────────────


def test_start_server_first_time_starts_container_and_writes_users(fake_ptys):
    session, channel, sandbox = make_session()
    run(session.start_server(99, "bob 5\nbad\n"))

    assert session.container_started and session.pool_size == 16  # clamped
    assert sandbox.names()[:3] == ["remove", "start_detached", "write_file"]
    assert sandbox.calls[2][1] == ("/workspace/users.txt", b"bob 5\n")
    assert fake_ptys[0].argv == ["docker", "exec", "-it", session.container_name, "./animate_server", "16"]
    assert fake_ptys[0].kwargs["env"]["TERM"] == "xterm-256color"
    # B4: new session via start_new_session (async-signal-safe), never preexec_fn
    assert fake_ptys[0].kwargs["start_new_session"] is True
    assert "preexec_fn" not in fake_ptys[0].kwargs
    assert channel.sent == [
        {"type": "tab_opened", "tabId": "server", "kind": "server", "title": "Server"},
        {"type": "output", "tabId": "server", "data": f"{PROMPT}./animate_server 16\r\n"},
    ]


def test_server_pid_auto_opens_first_client(fake_ptys):
    async def main():
        session, channel, _ = make_session()
        await start_with_client(session, fake_ptys)
        return session, channel

    session, channel = run(main())
    assert session.server_pid == 4242
    types = [m["type"] for m in channel.sent]
    assert types == ["tab_opened", "output", "output", "server_started", "tab_opened", "output"]
    assert channel.of_type("server_started") == [{"type": "server_started", "pid": 4242, "poolSize": 2}]
    assert fake_ptys[1].argv[-2:] == ["./animate_client", "4242"]
    assert list(session.tabs) == ["server", "client-1"]


def test_client_limit_and_errors(fake_ptys):
    async def main():
        session, channel, _ = make_session(max_clients_per_session=2)
        await session.handle_new_client({})  # before start
        await start_with_client(session, fake_ptys)
        await session.handle_new_client({})
        await session.handle_new_client({})  # over limit
        return session, channel

    session, channel = run(main())
    assert [m["message"] for m in channel.of_type("error")] == [
        "Start the server before adding a client.",
        "Maximum of 2 client tabs reached.",
    ]
    assert list(session.tabs) == ["server", "client-1", "client-2"]


def test_input_only_reaches_live_client_tabs(fake_ptys):
    async def main():
        session, _, _ = make_session()
        await start_with_client(session, fake_ptys)
        await session.handle_input({"tabId": "client-1", "data": "Login alice\n"})
        await session.handle_input({"tabId": "server", "data": "nope"})
        await session.handle_input({"tabId": "client-1", "data": ""})
        await session.handle_input({"tabId": "missing", "data": "x"})
        return session

    run(main())
    server, client = fake_ptys
    assert client.written == [b"Login alice\n"] and server.written == []


def test_resize_applies_to_open_tabs(fake_ptys):
    async def main():
        session, _, _ = make_session()
        await start_with_client(session, fake_ptys)
        await session.handle_resize({"cols": 120, "rows": 30})
        return session

    session = run(main())
    assert (session.rows, session.cols) == (30, 120)
    assert all(p.resized == [(30, 120)] for p in fake_ptys)
    assert fake_ptys[0].kwargs["rows"] == 28 and fake_ptys[0].kwargs["cols"] == 100


def test_close_client_tab_sends_exit_notice(fake_ptys):
    async def main():
        session, channel, _ = make_session()
        await start_with_client(session, fake_ptys)
        await session.handle_close_tab({"tabId": "server"})  # servers cannot be closed
        await session.handle_close_tab({"tabId": "client-1"})
        await drain()
        return session, channel

    session, channel = run(main())
    assert list(session.tabs) == ["server"]
    assert channel.of_type("tab_exited") == [{"type": "tab_exited", "tabId": "client-1", "exitCode": -15}]
    notice = [m for m in channel.of_type("output") if m["tabId"] == "client-1"][-1]["data"]
    assert "Process exited with code -15" in notice


def test_process_exit_marks_tab_dead(fake_ptys):
    async def main():
        session, channel, _ = make_session()
        await start_with_client(session, fake_ptys)
        fake_ptys[1].eof(3)
        await drain()
        return session, channel

    session, channel = run(main())
    assert not session.tabs["client-1"].alive
    assert channel.of_type("tab_exited")[-1] == {"type": "tab_exited", "tabId": "client-1", "exitCode": 3}


def test_shutdown_removes_container_and_closes_tabs_silently(fake_ptys):
    async def main():
        session, channel, sandbox = make_session()
        await start_with_client(session, fake_ptys)
        before = len(channel.sent)
        await session.shutdown()
        await drain()
        return session, channel, sandbox, before

    session, channel, sandbox, before = run(main())
    assert sandbox.names()[-1] == "remove"
    assert session.tabs == {}
    assert len(channel.sent) == before  # no exit notices on teardown


def test_start_server_failure_is_reported(fake_ptys):
    async def main():
        session, channel, sandbox = make_session()
        sandbox.write_ok = False
        await session.handle_start_server({"poolSize": 4, "usersTxt": ""})
        return channel

    channel = run(main())
    assert channel.of_type("error") == [
        {"type": "error", "message": "Failed to write users.txt inside sandbox container"}
    ]


# ── Known bugs (strict xfail: they start failing once fixed) ────────────


def test_bad_numbers_fall_back_instead_of_raising(fake_ptys):
    """B2: non-numeric poolSize/cols/rows used to raise and kill the session."""

    async def main():
        session, _, _ = make_session()
        await session.handle_resize({"cols": "wide", "rows": 10})
        size_after_bad = (session.rows, session.cols)
        await session.handle_resize({"cols": "132", "rows": None})
        await session.handle_start_server({"poolSize": "lots", "usersTxt": ""})
        return session, size_after_bad

    session, size_after_bad = run(main())
    assert size_after_bad == (10, 100)  # bad cols keeps the previous value
    assert (session.rows, session.cols) == (10, 132)
    assert session.pool_size == 4  # default pool size
    assert fake_ptys[0].argv[-1] == "4"


def test_input_to_closed_pty_does_not_raise(fake_ptys):
    """B3: a write racing with process exit used to raise OSError and kill the session."""

    async def main():
        session, _, _ = make_session()
        await start_with_client(session, fake_ptys)

        def closed_between_check_and_write(data):
            raise OSError(5, "Input/output error")

        fake_ptys[1].write = closed_between_check_and_write  # type: ignore[method-assign]
        await session.handle_input({"tabId": "client-1", "data": "x"})

    run(main())


def test_restart_does_not_leak_old_exit_notices(fake_ptys):
    """B12: the old server's exit notice used to appear at the top of the new Server tab."""

    async def main():
        session, channel, sandbox = make_session()
        await start_with_client(session, fake_ptys)

        # Killing the sandbox processes makes the old PTYs hit EOF immediately
        # (this runs in a worker thread, like the real docker exec call).
        loop = asyncio.get_running_loop()
        old_ptys = list(fake_ptys)

        def kill():
            for pty in old_ptys:
                loop.call_soon_threadsafe(pty.emit, "Killed\r\n")
                loop.call_soon_threadsafe(pty.eof, 137)

        session.workspace.kill_sandbox_processes = kill  # type: ignore[method-assign]
        before = len(channel.sent)
        await session.start_server(2, "")
        await drain()
        return channel.sent[before:]

    after_restart = run(main())
    assert after_restart == [
        {"type": "tab_opened", "tabId": "server", "kind": "server", "title": "Server"},
        {"type": "output", "tabId": "server", "data": f"{PROMPT}./animate_server 2\r\n"},
    ]
