import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import {
  ArrowLeft,
  Download,
  Film,
  HelpCircle,
  Loader2,
  MoreHorizontal,
  Play,
  Plus,
  RefreshCw,
  Server,
  Terminal as TerminalIcon,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { CommandGroupList } from '../../components/CommandGroupList';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const DEFAULT_USERS_TXT = `alice 100
bob 50
charlie 25
guest 0`;

const TAB_SLOT_PX = 128;

const COMMAND_GROUPS = [
  {
    title: 'Session & Authentication',
    items: [
      { cmd: 'Login <username>', desc: 'Authenticate as a user defined in users.txt' },
      { cmd: 'Disconnect', desc: 'Gracefully disconnect and close this client session' },
    ],
  },
  {
    title: 'Canvases & Synchronization',
    items: [
      {
        cmd: 'create_canvas <h> <w> <bg_color>',
        desc: 'Create canvas (height × width px, base-10 uint32 ARGB color)',
      },
      { cmd: 'destroy_canvas <cid>', desc: 'Destroy canvas when no other active editors remain' },
      { cmd: 'share_canvas <cid> <username>', desc: 'Grant another user edit access to your canvas' },
      { cmd: 'barrier <cid>', desc: 'Wait until all active editors on <cid> also call barrier' },
      {
        cmd: 'generate <cid> <name> <start> <end> <fps>',
        desc: 'Render frames <start>..=<end> at <fps> into <name>.mp4',
      },
    ],
  },
  {
    title: 'Sprites',
    items: [
      { cmd: 'create_sprite <bmp_path>', desc: 'Load an uploaded 32-bit ARGB BMPv5 sprite (upload via Videos & Sprites)' },
      { cmd: 'create_rectangle <w> <h> <color> <0|1>', desc: 'Create rectangle sprite (0=outline, 1=filled)' },
      { cmd: 'create_circle <r> <color> <0|1>', desc: 'Create circle sprite of radius <r>' },
      { cmd: 'destroy_sprite <sid>', desc: 'Destroy unused sprite' },
    ],
  },
  {
    title: 'Placements & Motion Kinematics',
    items: [
      { cmd: 'place_sprite <cid> <sid> <x> <y>', desc: 'Place sprite <sid> onto canvas <cid> at (x, y)' },
      {
        cmd: 'set_animation_params <pid> <vx> <vy> <ax> <ay>',
        desc: 'Set velocity (px/s) and acceleration (px/s²) on placement <pid>',
      },
      { cmd: 'placement_up | placement_down <pid>', desc: 'Move placement up or down one z-order layer' },
      { cmd: 'placement_top | placement_bottom <pid>', desc: 'Bring placement to front or send to back' },
      { cmd: 'destroy_placement <pid>', desc: 'Remove placement from canvas' },
    ],
  },
];

interface TerminalTab {
  tabId: string;
  kind: 'server' | 'client';
  title: string;
  alive: boolean;
}

interface WorkspaceFileItem {
  name: string;
  size: number;
}

interface PaneController {
  write: (data: string) => void;
  fit: () => { cols: number; rows: number } | null;
}

interface TerminalPaneProps {
  tabId: string;
  isActive: boolean;
  isReadOnly: boolean;
  registerPane: (tabId: string, controller: PaneController | null) => void;
  onInput: (tabId: string, data: string) => void;
  onResize: (cols: number, rows: number) => void;
}

function TerminalPane({
  tabId,
  isActive,
  isReadOnly,
  registerPane,
  onInput,
  onResize,
}: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const readOnlyRef = useRef(isReadOnly);
  const isActiveRef = useRef(isActive);
  const onInputRef = useRef(onInput);
  const onResizeRef = useRef(onResize);

  useEffect(() => {
    readOnlyRef.current = isReadOnly;
    if (termRef.current) {
      termRef.current.options.disableStdin = isReadOnly;
      termRef.current.options.cursorBlink = !isReadOnly;
    }
  }, [isReadOnly]);

  useEffect(() => {
    isActiveRef.current = isActive;
    if (isActive && fitAddonRef.current && termRef.current) {
      const raf = window.requestAnimationFrame(() => {
        if (fitAddonRef.current && termRef.current) {
          fitAddonRef.current.fit();
          onResizeRef.current(termRef.current.cols, termRef.current.rows);
          if (!readOnlyRef.current) {
            termRef.current.focus();
          }
        }
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [isActive]);

  useEffect(() => {
    onInputRef.current = onInput;
    onResizeRef.current = onResize;
  }, [onInput, onResize]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const term = new Terminal({
      cursorBlink: !readOnlyRef.current,
      disableStdin: readOnlyRef.current,
      fontSize: 14,
      fontFamily: '"JetBrains Mono", "Fira Code", Menlo, Consolas, monospace',
      theme: {
        background: '#09090b',
        foreground: '#e4e4e7',
        cursor: '#10b981',
        selectionBackground: '#27272a',
      },
      scrollback: 3000,
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(container);
    fitAddon.fit();

    termRef.current = term;
    fitAddonRef.current = fitAddon;

    const dataSub = term.onData((data) => {
      if (!readOnlyRef.current) {
        onInputRef.current(tabId, data);
      }
    });

    const controller: PaneController = {
      write: (text: string) => term.write(text),
      fit: () => {
        if (!containerRef.current || !fitAddonRef.current || !termRef.current) return null;
        fitAddonRef.current.fit();
        return { cols: termRef.current.cols, rows: termRef.current.rows };
      },
    };
    registerPane(tabId, controller);

    const observer = new ResizeObserver(() => {
      if (!isActiveRef.current || !fitAddonRef.current || !termRef.current) return;
      fitAddonRef.current.fit();
      onResizeRef.current(termRef.current.cols, termRef.current.rows);
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      dataSub.dispose();
      registerPane(tabId, null);
      term.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
    };
  }, [registerPane, tabId]);

  return (
    <div
      ref={containerRef}
      className={isActive ? 'min-h-0 w-full flex-1 p-3' : 'hidden'}
    />
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function Comp2017Demo() {
  useDocumentTitle('PointerPro Animate Service Live Demo');

  const wsRef = useRef<WebSocket | null>(null);
  const paneControllersRef = useRef<Map<string, PaneController>>(new Map());
  const tabHistoryRef = useRef<Map<string, string[]>>(new Map());
  const tabStripRef = useRef<HTMLDivElement | null>(null);
  const spriteFileInputRef = useRef<HTMLInputElement | null>(null);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [serverPid, setServerPid] = useState<number | null>(null);
  const [tabs, setTabs] = useState<TerminalTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string>('server');
  const [maxVisibleTabs, setMaxVisibleTabs] = useState<number>(6);
  const [overflowOpen, setOverflowOpen] = useState(false);

  // Modals
  const [serverModalOpen, setServerModalOpen] = useState(true);
  const [poolSizeInput, setPoolSizeInput] = useState(4);
  const [usersTxtInput, setUsersTxtInput] = useState(DEFAULT_USERS_TXT);
  const [startingServer, setStartingServer] = useState(false);

  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mp4Files, setMp4Files] = useState<WorkspaceFileItem[]>([]);
  const [bmpFiles, setBmpFiles] = useState<WorkspaceFileItem[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [videoBust, setVideoBust] = useState<number>(0);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploadingSprite, setUploadingSprite] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const [helpOpen, setHelpOpen] = useState(false);
  const [pickerHex, setPickerHex] = useState('#ef4444');
  const [pickerAlpha, setPickerAlpha] = useState(255);
  const [wsError, setWsError] = useState<string | null>(null);

  const colorUint32 = useMemo(() => {
    const clean = pickerHex.replace('#', '');
    const rgb = Number.parseInt(clean.length === 6 ? clean : '000000', 16) >>> 0;
    const a = Math.max(0, Math.min(255, pickerAlpha)) >>> 0;
    return (((a << 24) | rgb) >>> 0);
  }, [pickerAlpha, pickerHex]);

  const appendOutput = useCallback((tabId: string, data: string) => {
    const history = tabHistoryRef.current.get(tabId) ?? [];
    history.push(data);
    tabHistoryRef.current.set(tabId, history);
    const controller = paneControllersRef.current.get(tabId);
    if (controller) {
      controller.write(data);
    }
  }, []);

  const registerPane = useCallback((tabId: string, controller: PaneController | null) => {
    if (controller) {
      paneControllersRef.current.set(tabId, controller);
      const history = tabHistoryRef.current.get(tabId);
      if (history && history.length > 0) {
        history.forEach((chunk) => controller.write(chunk));
      }
    } else {
      paneControllersRef.current.delete(tabId);
    }
  }, []);

  const sendWsJson = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const handleTerminalInput = useCallback(
    (tabId: string, data: string) => {
      sendWsJson({ type: 'input', tabId, data });
    },
    [sendWsJson],
  );

  const handleTerminalResize = useCallback(
    (cols: number, rows: number) => {
      sendWsJson({ type: 'resize', cols, rows });
    },
    [sendWsJson],
  );

  // Measure tab strip container width so excess client tabs collapse into `...` menu.
  useEffect(() => {
    const el = tabStripRef.current;
    if (!el) return;

    const updateCapacity = () => {
      const width = el.clientWidth;
      // Reserve ~165px for "+ New Client", "..." overflow button, and gaps.
      const available = Math.max(220, width - 165);
      setMaxVisibleTabs(Math.max(2, Math.floor(available / TAB_SLOT_PX)));
    };

    updateCapacity();
    const observer = new ResizeObserver(updateCapacity);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Open multiplexed WebSocket connection to /ws/comp2017.
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/comp2017`);
    wsRef.current = ws;
    let pingTimer: number | undefined;
    let disposed = false;

    ws.onopen = () => {
      if (disposed) return;
      setWsConnected(true);
      setWsError(null);
      pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25000);
    };

    ws.onmessage = (event) => {
      if (disposed || typeof event.data !== 'string') return;
      try {
        const msg = JSON.parse(event.data) as {
          type?: string;
          sessionId?: string;
          pid?: number;
          tabId?: string;
          kind?: 'server' | 'client';
          title?: string;
          data?: string;
          message?: string;
        };

        if (msg.type === 'session_ready' && msg.sessionId) {
          setSessionId(msg.sessionId);
        } else if (msg.type === 'tab_opened' && msg.tabId && msg.kind && msg.title) {
          const opened: TerminalTab = {
            tabId: msg.tabId,
            kind: msg.kind,
            title: msg.title,
            alive: true,
          };
          setTabs((prev) => {
            const exists = prev.some((t) => t.tabId === opened.tabId);
            return exists ? prev : [...prev, opened];
          });
          setActiveTabId(opened.tabId);
          setStartingServer(false);
        } else if (msg.type === 'server_started' && typeof msg.pid === 'number') {
          setServerPid(msg.pid);
          setStartingServer(false);
        } else if (msg.type === 'output' && msg.tabId && typeof msg.data === 'string') {
          appendOutput(msg.tabId, msg.data);
        } else if (msg.type === 'tab_exited' && msg.tabId) {
          const exitedId = msg.tabId;
          setTabs((prev) =>
            prev.map((t) => (t.tabId === exitedId ? { ...t, alive: false } : t)),
          );
          if (exitedId === 'server') {
            setServerPid(null);
          }
        } else if (msg.type === 'error' && msg.message) {
          setWsError(msg.message);
          setStartingServer(false);
        }
      } catch {
        // Ignore malformed non-JSON messages.
      }
    };

    ws.onerror = () => {
      if (!disposed) {
        setWsError('WebSocket connection error.');
      }
    };

    ws.onclose = () => {
      if (pingTimer !== undefined) {
        window.clearInterval(pingTimer);
      }
      if (!disposed) {
        setWsConnected(false);
      }
    };

    return () => {
      disposed = true;
      if (pingTimer !== undefined) {
        window.clearInterval(pingTimer);
      }
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
      wsRef.current = null;
    };
  }, [appendOutput]);

  const handleStartServer = () => {
    if (!wsConnected) return;
    setStartingServer(true);
    setWsError(null);
    setServerPid(null);
    tabHistoryRef.current.clear();
    setTabs([]);
    setSelectedVideo(null);
    setMp4Files([]);
    sendWsJson({
      type: 'start_server',
      poolSize: Math.max(1, Math.min(16, Number(poolSizeInput) || 4)),
      usersTxt: usersTxtInput,
    });
    setServerModalOpen(false);
  };

  const handleCloseClientTab = (tabId: string) => {
    sendWsJson({ type: 'close_tab', tabId });
    tabHistoryRef.current.delete(tabId);
    setTabs((prev) => {
      const remaining = prev.filter((t) => t.tabId !== tabId);
      if (activeTabId === tabId) {
        setActiveTabId(remaining[remaining.length - 1]?.tabId ?? 'server');
      }
      return remaining;
    });
  };

  const refreshFiles = useCallback(async () => {
    if (!sessionId) return;
    setLoadingFiles(true);
    setMediaError(null);
    try {
      const res = await fetch(`/api/comp2017/${sessionId}/files`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        mp4Files: WorkspaceFileItem[];
        bmpFiles: WorkspaceFileItem[];
      };
      setMp4Files(data.mp4Files ?? []);
      setBmpFiles(data.bmpFiles ?? []);
      setVideoBust(Date.now());
      if (data.mp4Files?.length && (!selectedVideo || !data.mp4Files.some((f) => f.name === selectedVideo))) {
        setSelectedVideo(data.mp4Files[0].name);
      }
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Failed to list workspace files.');
    } finally {
      setLoadingFiles(false);
    }
  }, [selectedVideo, sessionId]);

  const handleUploadSprite = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !sessionId) return;

    setUploadingSprite(true);
    setMediaError(null);
    setMediaNotice(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`/api/comp2017/${sessionId}/sprites`, {
        method: 'POST',
        body: formData,
      });
      const payload = (await res.json()) as {
        filename?: string;
        width?: number;
        height?: number;
        bmpFiles?: WorkspaceFileItem[];
        detail?: string;
      };
      if (!res.ok) {
        throw new Error(payload.detail || `Upload failed (HTTP ${res.status})`);
      }
      if (payload.bmpFiles) {
        setBmpFiles(payload.bmpFiles);
      }
      setMediaNotice(
        `Saved ${payload.filename} (${payload.width}×${payload.height} ARGB32 BMPv5). Use "create_sprite ${payload.filename}" in a client tab.`,
      );
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Failed to upload sprite.');
    } finally {
      setUploadingSprite(false);
    }
  };

  // Compute visible vs overflow tabs while keeping activeTabId visible in the strip.
  const { visibleTabs, hiddenTabs } = useMemo(() => {
    if (tabs.length <= maxVisibleTabs) {
      return { visibleTabs: tabs, hiddenTabs: [] as TerminalTab[] };
    }
    let slice = tabs.slice(0, maxVisibleTabs);
    if (!slice.some((t) => t.tabId === activeTabId)) {
      const activeObj = tabs.find((t) => t.tabId === activeTabId);
      if (activeObj && maxVisibleTabs >= 2) {
        slice = [...tabs.slice(0, maxVisibleTabs - 1), activeObj];
      }
    }
    const visibleSet = new Set(slice.map((t) => t.tabId));
    return {
      visibleTabs: slice,
      hiddenTabs: tabs.filter((t) => !visibleSet.has(t.tabId)),
    };
  }, [activeTabId, maxVisibleTabs, tabs]);

  return (
    <section className="w-full max-w-6xl mx-auto flex min-h-0 flex-1 flex-col px-6 pt-22 pb-5">
      <input
        ref={spriteFileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleUploadSprite(e)}
        className="hidden"
      />

      {/* Top Bar */}
      <div className="shrink-0">
        <Link
          to="/projects/pointerpro-animate-service"
          className="group inline-flex items-center gap-1.5 text-sm text-text-tertiary hover:text-text transition-colors duration-200"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
          Back to PointerPro Animate Service
        </Link>

        <div className="mt-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary border border-border">
              <TerminalIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-text">
                PointerPro Animate Service — Live Demo
              </h1>
              <p className="text-xs sm:text-sm text-text-secondary">
                C11 · POSIX Signals &amp; Named FIFOs · Thread Pool · FFmpeg MP4
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!sessionId || serverPid === null}
              onClick={() => {
                setMediaModalOpen(true);
                void refreshFiles();
              }}
              aria-label="Videos and Sprites"
              title="Videos & Sprites"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary hover:border-border-hover hover:bg-surface-hover hover:text-text disabled:opacity-45 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Film className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setServerModalOpen(true)}
              aria-label="Configure or Restart Server"
              title="Server Config / Restart"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary hover:border-border-hover hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="RPC Commands & Color Picker"
              title="RPC Commands & Help"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary hover:border-border-hover hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Tab Terminal Container */}
      <div className="mt-4 flex min-h-0 flex-1 flex-col rounded-2xl border border-border bg-zinc-950 overflow-hidden shadow-sm">
        {/* Responsive Tab Strip */}
        <div
          ref={tabStripRef}
          className="relative flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-zinc-900/80 px-3 py-2"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            {visibleTabs.map((tab) => {
              const active = tab.tabId === activeTabId;
              return (
                <div
                  key={tab.tabId}
                  className={`group flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTabId(tab.tabId);
                      setOverflowOpen(false);
                    }}
                    className="flex items-center gap-1.5 cursor-pointer"
                  >
                    {tab.kind === 'server' ? (
                      <Server className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Users className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate max-w-[74px]">{tab.title}</span>
                    {!tab.alive && (
                      <span className="rounded bg-white/10 px-1 py-0.5 text-[9px] uppercase text-zinc-400">
                        Exit
                      </span>
                    )}
                  </button>

                  {tab.kind === 'client' && (
                    <button
                      type="button"
                      onClick={() => handleCloseClientTab(tab.tabId)}
                      aria-label={`Close ${tab.title}`}
                      className="rounded p-0.5 text-zinc-500 hover:bg-white/10 hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}

            {hiddenTabs.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOverflowOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10 cursor-pointer"
                  title="More terminal tabs"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                  <span>{hiddenTabs.length}</span>
                </button>

                {overflowOpen && (
                  <div className="absolute top-full left-0 z-30 mt-1.5 min-w-[180px] rounded-xl border border-white/15 bg-zinc-900 p-1.5 shadow-xl">
                    {hiddenTabs.map((tab) => (
                      <div
                        key={tab.tabId}
                        className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-white/10"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTabId(tab.tabId);
                            setOverflowOpen(false);
                          }}
                          className="flex flex-1 items-center gap-2 text-left cursor-pointer"
                        >
                          {tab.kind === 'server' ? (
                            <Server className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Users className="h-3.5 w-3.5 text-zinc-400" />
                          )}
                          <span>{tab.title}</span>
                          {!tab.alive && (
                            <span className="text-[10px] text-zinc-500">(exited)</span>
                          )}
                        </button>
                        {tab.kind === 'client' && (
                          <button
                            type="button"
                            onClick={() => handleCloseClientTab(tab.tabId)}
                            className="rounded p-0.5 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={serverPid === null || startingServer}
            onClick={() => sendWsJson({ type: 'new_client' })}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="h-3.5 w-3.5" />
            New Client
          </button>
        </div>

        {/* Active PTY Panes */}
        {tabs.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-zinc-400">
            {startingServer ? (
              <>
                <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                <p className="text-sm">Starting isolated C animation server &amp; Client 1...</p>
              </>
            ) : (
              <>
                <Server className="h-7 w-7 text-zinc-500" />
                <p className="text-sm">Configure thread pool size &amp; users.txt to start the server.</p>
                <button
                  type="button"
                  onClick={() => setServerModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Start Server
                </button>
              </>
            )}
          </div>
        ) : (
          tabs.map((tab) => (
            <TerminalPane
              key={tab.tabId}
              tabId={tab.tabId}
              isActive={tab.tabId === activeTabId}
              isReadOnly={tab.kind === 'server' || !tab.alive}
              registerPane={registerPane}
              onInput={handleTerminalInput}
              onResize={handleTerminalResize}
            />
          ))
        )}

        {wsError && (
          <div className="shrink-0 border-t border-red-500/30 bg-red-950/80 px-4 py-2 text-xs text-red-200">
            {wsError}
          </div>
        )}
      </div>

      {/* Server Config / Startup Modal */}
      {serverModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => {
            if (tabs.length > 0) setServerModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-heading text-lg font-semibold text-text">
                  {serverPid !== null ? 'Restart Server Configuration' : 'Start PointerPro Server'}
                </h2>
                <p className="mt-1 text-xs text-text-secondary">
                  <code>animate_server</code> reads <code>users.txt</code> once at startup and spawns{' '}
                  <code>pool_size</code> worker threads. <strong>Client 1</strong> connects automatically.
                </p>
              </div>
              {tabs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setServerModalOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-surface-hover cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="mt-5 space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-text">
                  Worker Thread Pool Size (<code>pool_size</code>, 1–16)
                </span>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={poolSizeInput}
                  onChange={(e) => setPoolSizeInput(Number(e.target.value))}
                  className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text font-mono focus:border-primary focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-text">
                    <code>users.txt</code> (<code>username balance</code> per line)
                  </span>
                  <button
                    type="button"
                    onClick={() => setUsersTxtInput(DEFAULT_USERS_TXT)}
                    className="text-[11px] text-primary hover:underline cursor-pointer"
                  >
                    Reset Presets
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={usersTxtInput}
                  onChange={(e) => setUsersTxtInput(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs text-text font-mono focus:border-primary focus:outline-none"
                />
              </label>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              {tabs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setServerModalOpen(false)}
                  className="rounded-lg border border-border px-3.5 py-2 text-xs font-medium text-text-secondary hover:bg-surface-hover cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                disabled={!wsConnected || startingServer}
                onClick={handleStartServer}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                {startingServer ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {serverPid !== null ? 'Restart Server' : 'Start Server'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rendered Videos & Sprites Modal */}
      {mediaModalOpen && sessionId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setMediaModalOpen(false)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-2xl border border-border bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 className="font-heading text-lg font-semibold text-text">
                  Rendered Videos &amp; BMPv5 Sprites
                </h2>
                <p className="text-xs text-text-secondary">
                  Preview compressed <code>.mp4</code> animations from <code>generate</code> or upload
                  images converted to ARGB32 BMPv5 for <code>create_sprite</code>.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshFiles()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg px-3 py-1.5 text-xs font-medium text-text-secondary hover:text-text cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => setMediaModalOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-surface-hover cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 md:grid-cols-12">
              {/* Video Player & MP4 List */}
              <div className="space-y-3 md:col-span-7">
                <h3 className="font-heading text-sm font-semibold text-text">
                  Generated MP4 Animations ({mp4Files.length})
                </h3>

                {selectedVideo ? (
                  <div className="overflow-hidden rounded-xl border border-border bg-black">
                    <video
                      key={`${selectedVideo}-${videoBust}`}
                      src={`/api/comp2017/${sessionId}/videos/${encodeURIComponent(selectedVideo)}?v=${videoBust}`}
                      controls
                      playsInline
                      className="max-h-72 w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-border bg-bg/50 px-6 text-center text-xs text-text-tertiary">
                    <p className="leading-relaxed">
                      No <code className="font-mono text-text-secondary">.mp4</code> animations
                      rendered yet. Run{' '}
                      <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-text-secondary whitespace-nowrap">
                        generate &lt;cid&gt; demo 0 3 15
                      </code>{' '}
                      in a client tab, then click Refresh.
                    </p>
                  </div>
                )}

                {mp4Files.length > 0 && (
                  <div className="space-y-1.5">
                    {mp4Files.map((file) => (
                      <div
                        key={file.name}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                          selectedVideo === file.name
                            ? 'border-primary/50 bg-primary-soft/50 text-text'
                            : 'border-border bg-bg/60 text-text-secondary'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedVideo(file.name)}
                          className="flex flex-1 items-center gap-2 text-left font-mono cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5 text-primary" />
                          <span>{file.name}</span>
                          <span className="text-[11px] text-text-tertiary">
                            ({formatBytes(file.size)})
                          </span>
                        </button>
                        <a
                          href={`/api/comp2017/${sessionId}/videos/${encodeURIComponent(file.name)}?download=1`}
                          download={file.name}
                          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-text hover:bg-surface-hover"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* BMPv5 Sprites */}
              <div className="space-y-3 md:col-span-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-sm font-semibold text-text">
                    Workspace Sprites ({bmpFiles.length})
                  </h3>
                  <button
                    type="button"
                    disabled={uploadingSprite}
                    onClick={() => spriteFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {uploadingSprite ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Upload Sprite
                  </button>
                </div>

                <p className="text-[11px] text-text-tertiary">
                  Any uploaded PNG, JPEG, WebP, or BMP is automatically resized (&le;128px) and
                  converted to 32-bit ARGB BMPv5.
                </p>

                {mediaNotice && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                    {mediaNotice}
                  </div>
                )}
                {mediaError && (
                  <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {mediaError}
                  </div>
                )}

                <div className="space-y-1.5">
                  {bmpFiles.map((bmp) => (
                    <div
                      key={bmp.name}
                      className="flex items-center justify-between rounded-xl border border-border bg-bg/60 px-3 py-2 text-xs"
                    >
                      <span className="font-mono text-text">{bmp.name}</span>
                      <span className="text-[11px] text-text-tertiary">
                        {formatBytes(bmp.size)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 className="font-heading text-lg font-semibold text-text">
                  PointerPro Animate RPC Reference &amp; Color Tool
                </h2>
                <p className="text-xs text-text-secondary">
                  Colors in RPC commands use unsigned base-10 32-bit ARGB integers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-surface-hover cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-6 py-5 space-y-5">
              {/* Quickstart Sequence */}
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-xs space-y-1.5">
                <div className="font-semibold text-emerald-400">Quick-Start Session Example</div>
                <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-text-secondary">
{`Login alice
create_canvas 240 320 0
create_circle 20 4293870660 1
create_rectangle 40 24 4281917432 1
place_sprite 1 1 30 100
place_sprite 1 2 220 100
set_animation_params 1 60 0 0 0
set_animation_params 2 -40 10 0 0
generate 1 demo 0 3 15
Disconnect`}
                </pre>
              </div>

              {/* Base-10 ARGB Color Calculator */}
              <div className="rounded-xl border border-border bg-bg/60 p-3.5">
                <div className="text-xs font-semibold text-text">ARGB Base-10 Color Calculator</div>
                <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-2 text-text-secondary">
                    <span>RGB</span>
                    <input
                      type="color"
                      value={pickerHex}
                      onChange={(e) => setPickerHex(e.target.value)}
                      className="h-7 w-10 cursor-pointer rounded border border-border bg-transparent"
                    />
                  </label>
                  <label className="inline-flex items-center gap-2 text-text-secondary">
                    <span>
                      Alpha (
                      <span className="font-mono">
                        {String(pickerAlpha).padStart(3, '0')}
                      </span>
                      )
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={pickerAlpha}
                      onChange={(e) => setPickerAlpha(Number(e.target.value))}
                      className="w-24 accent-primary"
                    />
                  </label>
                  <div className="ml-auto flex items-center gap-2">
                    <span className="text-text-tertiary">color_t =</span>
                    <code className="rounded-md border border-border bg-surface px-2.5 py-1 font-mono font-semibold text-primary">
                      {colorUint32}
                    </code>
                  </div>
                </div>
              </div>
              
              <CommandGroupList groups={COMMAND_GROUPS} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
