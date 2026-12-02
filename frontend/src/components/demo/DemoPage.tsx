import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { BackLink } from '../ui/links';

interface DemoPageProps {
  backTo: string;
  backLabel: string;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  /** Header controls (use IconButton / Button). */
  actions?: ReactNode;
  /** Page body; it sits in a flex column that fills the viewport height. */
  children: ReactNode;
}

/**
 * Shared full-height page shell for interactive project demos:
 * back link, icon + title + subtitle header, right-aligned actions, flexible body.
 */
export function DemoPage({
  backTo,
  backLabel,
  icon: Icon,
  title,
  subtitle,
  actions,
  children,
}: DemoPageProps) {
  return (
    <section className="w-full max-w-6xl mx-auto flex min-h-0 flex-1 flex-col px-6 pt-22 pb-5">
      <header className="shrink-0">
        <BackLink to={backTo}>{backLabel}</BackLink>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-primary-soft text-primary">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-text">
                {title}
              </h1>
              <p className="text-xs sm:text-sm text-text-secondary">{subtitle}</p>
            </div>
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      </header>

      {children}
    </section>
  );
}
