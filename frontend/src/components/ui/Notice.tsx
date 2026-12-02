import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type NoticeTone = 'success' | 'error' | 'warning';

const TONES: Record<NoticeTone, string> = {
  success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  error: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  warning: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300',
};

/** Success / error / warning banner for panels and modals. */
export function Notice({ tone, children }: { tone: NoticeTone; children: ReactNode }) {
  return (
    <p className={cn('rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm', TONES[tone])}>{children}</p>
  );
}
