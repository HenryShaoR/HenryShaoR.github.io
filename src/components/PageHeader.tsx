import type { ReactNode } from 'react';

/** Consistent page heading block used by top-level pages. */
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between mb-12 opacity-0 animate-fade-in-up">
      <div>
        <h1 className="font-heading text-4xl sm:text-5xl font-semibold text-text tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-3 text-text-secondary max-w-xl">{description}</p>
        )}
      </div>
      {children}
    </div>
  );
}
