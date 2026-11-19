import { type ReactNode, useEffect, useId } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  /** When false the X button, Esc and backdrop click are disabled. */
  dismissible?: boolean;
  size?: 'md' | 'lg' | 'xl';
  /** Extra header controls rendered left of the close button. */
  headerActions?: ReactNode;
  children: ReactNode;
}

const SIZES = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' } as const;

/** Shared modal dialog with consistent backdrop, header and scroll behaviour. */
export function Modal({
  title,
  description,
  onClose,
  dismissible = true,
  size = 'md',
  headerActions,
  children,
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!dismissible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissible, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={dismissible ? onClose : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex max-h-[85vh] w-full ${SIZES[size]} flex-col rounded-2xl border border-border bg-surface shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div>
            <h2 id={titleId} className="font-heading text-xl font-semibold text-text">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-text-secondary">{description}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerActions}
            {dismissible && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-full p-1.5 text-text-tertiary hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
