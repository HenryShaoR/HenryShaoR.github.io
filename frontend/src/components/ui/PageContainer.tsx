import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/**
 * Centered content column shared by top-level pages.
 * `className` sets the vertical spacing/layout (defaults to the standard page padding).
 */
export function PageContainer({
  className = 'pt-32 pb-28',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn('max-w-3xl lg:max-w-5xl mx-auto px-6', className)}>{children}</div>;
}
