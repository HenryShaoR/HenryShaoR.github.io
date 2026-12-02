import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

/** Small mono tech tag. */
export function Tag({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[11px] leading-5 border whitespace-nowrap',
        muted
          ? 'text-text-tertiary border-border bg-transparent'
          : 'text-text-secondary border-border bg-surface/80',
      )}
    >
      {children}
    </span>
  );
}
