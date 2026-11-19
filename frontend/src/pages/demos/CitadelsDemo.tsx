import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import type { Terminal } from '@xterm/xterm';
import {
  Download,
  ExternalLink,
  HelpCircle,
  RefreshCw,
  Save,
  Terminal as TerminalIcon,
  Upload,
} from 'lucide-react';
import { CommandGroupList } from '../../components/CommandGroupList';
import { DemoButton, DemoIconButton, DemoPage, Notice } from '../../components/demo/DemoPage';
import { Modal } from '../../components/demo/Modal';
import { TerminalWindow } from '../../components/demo/TerminalWindow';
import { ansi, createTerminal } from '../../lib/terminal';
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
    const hostEl = terminalContainerRef.current;
    if (!hostEl) return;

    const { term, fit: fitAddon } = createTerminal(hostEl);
    term.focus();

    termRef.current = term;
    term.writeln(ansi.info('[Starting isolated Citadels Java 17 sandbox...]'));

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
    <DemoPage
      backTo="/projects/citadel-game"
      backLabel="Back to Citadel Game"
      icon={TerminalIcon}
      title="Citadel Game — Interactive CLI Demo"
      subtitle="Java 17 · Ephemeral Docker Sandbox · xterm.js"
      actions={
        <>
          <DemoIconButton label="Download / Upload Save Files" onClick={openSaves}>
            <Save className="h-5 w-5" />
          </DemoIconButton>
          <DemoIconButton label="Help" onClick={() => setShowHelp(true)}>
            <HelpCircle className="h-5 w-5" />
          </DemoIconButton>
        </>
      }
    >
      <TerminalWindow title="interactive-pty — citadels.jar" hint="Click inside the terminal to type commands">
        <div className="min-h-0 flex-1 p-3">
          <div ref={terminalContainerRef} className="h-full w-full" />
        </div>
      </TerminalWindow>

      {showSaves && (
        <Modal
          title="Save Files"
          description={
            <>
              Upload a local <code className="font-mono text-xs">.json</code> save or download saves
              created in the terminal.
            </>
          }
          onClose={closeSaves}
        >
          <div className="space-y-5">
            <div>
              <h3 className="eyebrow mb-2">Upload Save</h3>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleUploadChange}
                className="hidden"
              />
              <DemoButton variant="primary" onClick={() => fileInputRef.current?.click()}>
                <Upload className="h-4 w-4" />
                Upload .json Save
              </DemoButton>
            </div>

            {saveNotice && <Notice tone="success">{saveNotice}</Notice>}
            {saveError && <Notice tone="error">{saveError}</Notice>}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="eyebrow">Sandbox Saves (/game)</h3>
                <DemoButton size="sm" onClick={requestSaveList} disabled={loadingSaves}>
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingSaves ? 'animate-spin' : ''}`} />
                  Refresh
                </DemoButton>
              </div>

              {saveFiles.length === 0 ? (
                <p className="rounded-xl border border-border bg-bg/50 px-3.5 py-3 text-sm text-text-secondary">
                  {loadingSaves ? (
                    'Loading save files...'
                  ) : (
                    <>
                      No save files in this session yet. Type{' '}
                      <code className="font-mono text-xs text-primary">save mygame</code> in the
                      terminal, then click Refresh.
                    </>
                  )}
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border bg-bg/50">
                  {saveFiles.map((file) => (
                    <li key={file} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <code className="font-mono text-xs sm:text-sm text-text">{file}</code>
                      <DemoButton size="sm" onClick={() => handleDownloadSave(file)}>
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </DemoButton>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Modal>
      )}

      {showHelp && (
        <Modal
          title="Citadels CLI Reference & Rules"
          description="Commands are case-insensitive unless otherwise noted. Press Enter after each input."
          size="lg"
          onClose={closeHelp}
        >
          <div className="space-y-5">
            <CommandGroupList groups={COMMAND_GROUPS} />

            <div>
              <h3 className="eyebrow mb-2">Game Rules & Documentation</h3>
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
        </Modal>
      )}
    </DemoPage>
  );
}
