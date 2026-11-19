import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, type LucideIcon } from 'lucide-react';

interface DemoPageProps {
  backTo: string;
  backLabel: string;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  /** Header controls (use DemoIconButton / DemoButton). */
  actions?: ReactNode;
  /** Content that should sit outside the flex column (hidden inputs, video, etc). */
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
        <Link
          to={backTo}
          className="group inline-flex items-center gap-1.5 text-sm text-text-tertiary hover:text-text transition-colors duration-200"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
          {backLabel}
        </Link>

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

interface DemoIconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
}

/** Round icon-only header button. */
export function DemoIconButton({ label, children, className = '', ...rest }: DemoIconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full! card card-hover text-text-secondary hover:text-text cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

interface DemoButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
}

const VARIANTS = {
  primary:
    'bg-primary text-white shadow-sm shadow-primary/25 hover:bg-primary-dark border border-transparent',
  secondary:
    'border border-border bg-surface text-text-secondary hover:border-border-hover hover:bg-surface-hover hover:text-text',
  ghost: 'text-primary hover:underline',
} as const;

const SIZES = {
  sm: 'px-2.5 py-1 text-xs gap-1.5 rounded-lg',
  md: 'px-4 py-2 text-sm gap-2 rounded-xl',
} as const;

/** Text button used in headers, modals and empty states. */
export function DemoButton({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: DemoButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${variant === 'ghost' ? '' : SIZES[size]} ${className}`}
      {...rest}
    />
  );
}

/** Success / error banner for demo panels and modals. */
export function Notice({
  tone,
  children,
}: {
  tone: 'success' | 'error' | 'warning';
  children: ReactNode;
}) {
  const tones = {
    success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    error: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    warning: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  } as const;
  return (
    <p className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${tones[tone]}`}>{children}</p>
  );
}
