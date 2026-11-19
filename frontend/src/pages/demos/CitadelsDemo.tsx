import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  HelpCircle,
  RefreshCw,
  Save,
  Terminal as TerminalIcon,
  Upload,
  X,
} from 'lucide-react';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const MAX_SAVE_BYTES = 512 * 1024;

const COMMAND_GROUPS = [
  {
    title: 'Setup & Turn Flow',
    items: [
      { cmd: '4 .. 7', desc: 'Choose total player count when prompted at startup' },
      { cmd: 't', desc: 'Advance to the next character / AI turn step' },
      { cmd: 'end', desc: 'Finish your turn' },
      { cmd: 'help', desc: 'Print in-game command summary' },
      { cmd: 'cls', desc: 'Scroll/clear terminal output' },
      { cmd: 'debug', desc: 'Toggle visibility of AI hands' },
      { cmd: 'quit / exit', desc: 'Leave the current game session' },
    ],
  },
  {
    title: 'Character Draft & Turn Actions',
    items: [
      {
        cmd: '<Character>',
        desc: 'Draft by name: Assassin, Thief, Magician, King, Bishop, Merchant, Architect, Warlord',
      },
      { cmd: '0 or 2..8', desc: 'Choose Assassin (2–8) or Thief (3–8) target; enter 0 to skip' },
      { cmd: 'golds | cards', desc: 'Collect 2 gold or draw 2 cards (3 with Observatory)' },
      { cmd: 'collect card <n>', desc: 'Keep the n-th drawn district card (1-based index)' },
      { cmd: 'build <n>', desc: 'Build the n-th card in your hand (1-based index)' },
      { cmd: 'action', desc: 'Show character ability syntax for the active character' },
      { cmd: 'action swap <p>', desc: 'Magician: swap hand with player <p>' },
      { cmd: 'action redraw <id1,id2,...>', desc: 'Magician: discard comma-separated hand indices and redraw' },
      { cmd: 'action destroy <p> <id>', desc: 'Warlord: destroy district <id> in player <p>\'s city' },
      {
        cmd: 'card <purple_card> [params]',
        desc: 'Activate a built purple district (replace spaces with _; pass ? or help for syntax)',
      },
    ],
  },
  {
    title: 'Inspection & Save / Load',
    items: [
      { cmd: 'hand', desc: 'Show your gold and numbered district cards in hand' },
      { cmd: 'gold', desc: 'Show your current gold count' },
      { cmd: 'citadel [p]', desc: 'List built districts for player p (or yourself if omitted)' },
      { cmd: 'all', desc: 'Summarize hand size, gold, and built cities for all players' },
      { cmd: 'info <card>', desc: 'Display a character or district card\'s ability' },
      { cmd: 'save <file>', desc: 'Export full game state to <file>.json in the sandbox' },
      { cmd: 'load <file>', desc: 'Restore game state from <file>.json in the sandbox' },
    ],
  },
];

const RULES_LINKS = [
  {
    label: 'Citadels Game Rules Overview (Wikipedia)',
    href: 'https://en.wikipedia.org/wiki/Citadels_(card_game)',
  },
  {
    label: 'Citadels on BoardGameGeek',
    href: 'https://boardgamegeek.com/boardgame/478/citadels',
  },
];

function sanitizeSaveFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? 'save.json';
  const withoutExt = base.replace(/\.json$/i, '');
  const cleaned = withoutExt
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/^[._-]+/, '')
    .slice(0, 64);
  const stem = cleaned || 'uploaded_save';
  return `${stem}.json`;
}

export function CitadelsDemo() {
  useDocumentTitle('Citadel Game — Interactive CLI Demo');

  const [showHelp, setShowHelp] = useState(false);
  const [showSaves, setShowSaves] = useState(false);
  const [saveFiles, setSaveFiles] = useState<string[]>([]);
  const [loadingSaves, setLoadingSaves] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const terminalContainerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const requestSaveList = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setLoadingSaves(false);
      setSaveError('Terminal session is not connected.');
      return;
    }
    setLoadingSaves(true);
    setSaveError(null);
    ws.send(JSON.stringify({ type: 'list_saves' }));
  }, []);

  const openSaves = useCallback(() => {
    setSaveNotice(null);
    setShowSaves(true);
    requestSaveList();
  }, [requestSaveList]);

  const closeHelp = useCallback(() => {
    setShowHelp(false);
    termRef.current?.focus();
  }, []);

  const closeSaves = useCallback(() => {
    setShowSaves(false);
    termRef.current?.focus();
  }, []);

  const handleDownloadSave = useCallback((filename: string) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setSaveError('Terminal session is not connected.');
      return;
    }
    setSaveError(null);
    ws.send(JSON.stringify({ type: 'download_save', filename }));
  }, []);

  const handleUploadChange = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setSaveError(null);
    setSaveNotice(null);

    if (file.size > MAX_SAVE_BYTES) {
      setSaveError('Save file exceeds the 512 KB size limit.');
      return;
    }

    let text: string;
    try {
      text = await file.text();
    } catch {
      setSaveError('Failed to read the selected file.');
      return;
    }

    if (new TextEncoder().encode(text).length > MAX_SAVE_BYTES) {
      setSaveError('Save file exceeds the 512 KB size limit.');
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setSaveError('Invalid JSON file. Please select a valid Citadels save (.json).');
      return;
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      setSaveError('Save file must contain a JSON object.');
      return;
    }

    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setSaveError('Terminal session is not connected.');
      return;
    }

    const sanitized = sanitizeSaveFilename(file.name);
    setLoadingSaves(true);
    ws.send(JSON.stringify({ type: 'upload_save', filename: sanitized, content: text }));
  }, []);

  useEffect(() => {
    if (!showHelp && !showSaves) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSaves) closeSaves();
        if (showHelp) closeHelp();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showHelp, showSaves, closeHelp, closeSaves]);

  useEffect(() => {
    const hostEl = terminalContainerRef.current;
    if (!hostEl) return;

    const term = new Terminal({
      cursorBlink: true,
      convertEol: false,
      fontFamily: '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: 13.5,
      lineHeight: 1.35,
      scrollback: 3000,
      theme: {
        background: '#0b1120',
        foreground: '#e2e8f0',
        cursor: '#818cf8',
        selectionBackground: '#312e81',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(hostEl);
    fitAddon.fit();
    term.focus();

    termRef.current = term;
    term.writeln('\x1b[36m[Starting isolated Citadels Java 17 sandbox...]\x1b[0m');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/citadels`);
    wsRef.current = ws;

    let pingTimer: number | undefined;
    let disposed = false;

    const syncResize = () => {
      if (disposed) return;
      try {
        fitAddon.fit();
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
        }
      } catch {
        // Ignore fit errors during unmount.
      }
    };

    const dataDisposable = term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      syncResize();
    });
    resizeObserver.observe(hostEl);

    ws.onopen = () => {
      syncResize();
      pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25000);
    };

    ws.onmessage = (event) => {
      if (disposed) return;
      try {
        const msg = JSON.parse(event.data as string) as {
          type?: string;
          data?: string;
          status?: string;
          files?: string[];
          filename?: string;
          content?: string;
          message?: string;
        };
        if (msg.type === 'output' && typeof msg.data === 'string') {
          term.write(msg.data);
        } else if (msg.type === 'status' && msg.status === 'exited') {
          term.writeln(
            '\r\n\x1b[33m[Game session ended. Refresh the page to start a new game.]\x1b[0m',
          );
        } else if (msg.type === 'saves_list' && Array.isArray(msg.files)) {
          setSaveFiles(msg.files);
          setLoadingSaves(false);
        } else if (
          msg.type === 'save_content' &&
          typeof msg.filename === 'string' &&
          typeof msg.content === 'string'
        ) {
          const blob = new Blob([msg.content], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = msg.filename;
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
          URL.revokeObjectURL(url);
          setSaveNotice(`Downloaded ${msg.filename}.`);
        } else if (msg.type === 'save_uploaded' && typeof msg.filename === 'string') {
          if (Array.isArray(msg.files)) {
            setSaveFiles(msg.files);
          }
          setLoadingSaves(false);
          setSaveNotice(`Uploaded ${msg.filename} — type "load ${msg.filename}" in the terminal to resume it.`);
        } else if (msg.type === 'save_error' && typeof msg.message === 'string') {
          setLoadingSaves(false);
          setSaveError(msg.message);
        }
      } catch {
        // Ignore malformed non-JSON messages.
      }
    };

    ws.onerror = () => {
      if (!disposed) {
        term.writeln('\r\n\x1b[31m[WebSocket connection error.]\x1b[0m');
      }
    };

    ws.onclose = () => {
      if (pingTimer !== undefined) {
        window.clearInterval(pingTimer);
      }
    };

    return () => {
      disposed = true;
      if (pingTimer !== undefined) {
        window.clearInterval(pingTimer);
      }
      resizeObserver.disconnect();
      dataDisposable.dispose();
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
      wsRef.current = null;
      term.dispose();
      termRef.current = null;
    };
  }, []);

  return (
    <section className="w-full max-w-6xl mx-auto flex min-h-0 flex-1 flex-col px-6 pt-22 pb-6">
      {/* Top Bar */}
      <div className="shrink-0">
        <Link
          to="/projects/citadel-game"
          className="group inline-flex items-center gap-1.5 text-sm text-text-tertiary hover:text-text transition-colors duration-200"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
          Back to Citadel Game
        </Link>

        <div className="mt-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary border border-border">
              <TerminalIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-text">
                Citadel Game — Interactive CLI Demo
              </h1>
              <p className="text-xs sm:text-sm text-text-secondary">
                Java 17 · Ephemeral Docker Sandbox · xterm.js
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openSaves}
              aria-label="Save files"
              title="Download / Upload Save Files"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full card card-hover text-text-secondary hover:text-text cursor-pointer"
            >
              <Save className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowHelp(true)}
              aria-label="Help"
              title="Help"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full card card-hover text-text-secondary hover:text-text cursor-pointer"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Full-Height xterm.js Terminal Panel */}
      <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1120] shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2 text-xs text-slate-400">
          <span className="font-mono">interactive-pty — citadels.jar</span>
          <span>Click inside the terminal to type commands</span>
        </div>
        <div className="min-h-0 flex-1 p-2">
          <div ref={terminalContainerRef} className="h-full w-full" />
        </div>
      </div>

      {/* Save Files Modal */}
      {showSaves && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
          onClick={closeSaves}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="citadels-saves-title"
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 id="citadels-saves-title" className="font-heading text-xl font-semibold text-text">
                  Save Files
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  Upload a local <code className="font-mono text-xs">.json</code> save or download saves created in the terminal.
                </p>
              </div>
              <button
                type="button"
                onClick={closeSaves}
                aria-label="Close save files"
                className="rounded-full p-1.5 text-text-tertiary hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Upload Section */}
              <div>
                <h3 className="eyebrow mb-2">Upload Save</h3>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleUploadChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm shadow-primary/25 hover:bg-primary-dark transition-colors cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  Upload .json Save
                </button>
              </div>

              {saveNotice && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-800">
                  {saveNotice}
                </p>
              )}

              {saveError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-800">
                  {saveError}
                </p>
              )}

              {/* Download Section */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="eyebrow">Sandbox Saves (/game)</h3>
                  <button
                    type="button"
                    onClick={requestSaveList}
                    disabled={loadingSaves}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingSaves ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>

                {loadingSaves && saveFiles.length === 0 ? (
                  <p className="rounded-xl border border-border bg-bg/50 px-3.5 py-3 text-sm text-text-secondary">
                    Loading save files...
                  </p>
                ) : saveFiles.length === 0 ? (
                  <p className="rounded-xl border border-border bg-bg/50 px-3.5 py-3 text-sm text-text-secondary">
                    No save files in this session yet. Type{' '}
                    <code className="font-mono text-xs text-primary">save mygame</code> in the terminal, then click Refresh.
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-xl border border-border bg-bg/50">
                    {saveFiles.map((file) => (
                      <li key={file} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <code className="font-mono text-xs sm:text-sm text-text">{file}</code>
                        <button
                          type="button"
                          onClick={() => handleDownloadSave(file)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-text-secondary hover:border-border-hover hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Input Formats & Game Rules Modal */}
      {showHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
          onClick={closeHelp}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="citadels-help-title"
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 id="citadels-help-title" className="font-heading text-xl font-semibold text-text">
                  Citadels CLI Reference &amp; Rules
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  Commands are case-insensitive unless otherwise noted. Press Enter after each input.
                </p>
              </div>
              <button
                type="button"
                onClick={closeHelp}
                aria-label="Close help"
                className="rounded-full p-1.5 text-text-tertiary hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {COMMAND_GROUPS.map((group) => (
                <div key={group.title}>
                  <h3 className="eyebrow mb-2">{group.title}</h3>
                  <ul className="divide-y divide-border rounded-xl border border-border bg-bg/50">
                    {group.items.map((item) => (
                      <li key={item.cmd} className="flex flex-col gap-1 px-3.5 py-2 sm:flex-row sm:items-baseline sm:gap-3">
                        <code className="shrink-0 font-mono text-xs font-medium text-primary sm:w-52">
                          {item.cmd}
                        </code>
                        <span className="text-xs sm:text-sm text-text-secondary">{item.desc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div>
                <h3 className="eyebrow mb-2">Game Rules &amp; Documentation</h3>
                <div className="flex flex-col gap-2">
                  {RULES_LINKS.map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-between rounded-xl border border-border bg-bg/50 px-3.5 py-2.5 text-sm font-medium text-text hover:border-border-hover hover:bg-surface-hover transition-colors"
                    >
                      <span>{link.label}</span>
                      <ExternalLink className="h-4 w-4 text-text-tertiary" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
