import { useEffect, useMemo, useRef, useState } from 'react';
import { MoreHorizontal, Plus, Server, Users, X } from 'lucide-react';
import type { TerminalTab } from './sessionReducer';
import { splitVisibleTabs } from './tabLayout';

const TAB_SLOT_PX = 128;
/** Space reserved for "+ New Client", the "..." overflow button, and gaps. */
const RESERVED_PX = 165;

/** How many tab slots fit in the element's current width. */
function useTabCapacity() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [capacity, setCapacity] = useState<number>(6);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const available = Math.max(220, el.clientWidth - RESERVED_PX);
      setCapacity(Math.max(2, Math.floor(available / TAB_SLOT_PX)));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, capacity };
}

function TabIcon({ kind, className }: { kind: TerminalTab['kind']; className: string }) {
  return kind === 'server' ? <Server className={className} /> : <Users className={className} />;
}

interface TabStripProps {
  tabs: TerminalTab[];
  activeTabId: string;
  canAddClient: boolean;
  onSelect: (tabId: string) => void;
  onClose: (tabId: string) => void;
  onAddClient: () => void;
}

/** Terminal tab bar with overflow menu and a "New Client" button. */
export function TabStrip({ tabs, activeTabId, canAddClient, onSelect, onClose, onAddClient }: TabStripProps) {
  const { ref, capacity } = useTabCapacity();
  const [overflowOpen, setOverflowOpen] = useState(false);
  const { visibleTabs, hiddenTabs } = useMemo(
    () => splitVisibleTabs(tabs, activeTabId, capacity),
    [activeTabId, capacity, tabs],
  );

  const select = (tabId: string) => {
    onSelect(tabId);
    setOverflowOpen(false);
  };

  return (
    <div
      ref={ref}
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
                onClick={() => select(tab.tabId)}
                className="flex items-center gap-1.5 cursor-pointer"
              >
                <TabIcon kind={tab.kind} className="h-3.5 w-3.5 shrink-0" />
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
                  onClick={() => onClose(tab.tabId)}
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
                      onClick={() => select(tab.tabId)}
                      className="flex flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <TabIcon
                        kind={tab.kind}
                        className={tab.kind === 'server' ? 'h-3.5 w-3.5 text-emerald-400' : 'h-3.5 w-3.5 text-zinc-400'}
                      />
                      <span>{tab.title}</span>
                      {!tab.alive && <span className="text-[10px] text-zinc-500">(exited)</span>}
                    </button>
                    {tab.kind === 'client' && (
                      <button
                        type="button"
                        onClick={() => onClose(tab.tabId)}
                        aria-label={`Close ${tab.title}`}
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
        disabled={!canAddClient}
        onClick={onAddClient}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
      >
        <Plus className="h-3.5 w-3.5" />
        New Client
      </button>
    </div>
  );
}
