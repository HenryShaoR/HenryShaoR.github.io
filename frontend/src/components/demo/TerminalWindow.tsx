import type { ReactNode } from 'react';

interface TerminalWindowProps {
  /** Title bar label (left). Ignored when `header` is supplied. */
  title?: string;
  /** Hint text on the right of the title bar. */
  hint?: string;
  /** Replace the title bar entirely (e.g. with a tab strip). */
  header?: ReactNode;
  /** Optional footer (e.g. error banner). */
  footer?: ReactNode;
  children: ReactNode;
}

/** Shared terminal chrome: rounded dark panel, title/tab bar, body, footer. */
export function TerminalWindow({ title, hint, header, footer, children }: TerminalWindowProps) {
  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-xl">
      {header ?? (
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-zinc-900/80 px-4 py-2 text-xs text-zinc-400">
          <span className="font-mono">{title}</span>
          {hint && <span>{hint}</span>}
        </div>
      )}
      {children}
      {footer}
    </div>
  );
}

/** Dark empty/loading state for a terminal body. */
export function TerminalEmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-zinc-400">
      {children}
    </div>
  );
}

export function TerminalErrorBar({ children }: { children: ReactNode }) {
  return (
    <div className="shrink-0 border-t border-red-500/30 bg-red-950/80 px-4 py-2 text-xs text-red-200">
      {children}
    </div>
  );
}
