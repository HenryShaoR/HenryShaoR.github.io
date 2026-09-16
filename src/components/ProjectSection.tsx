import type { ReactNode } from 'react';

export function ProjectSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="p-6 sm:p-8 rounded-3xl bg-surface/[0.5] border border-border">
      {title && (
        <h2 className="text-xs font-semibold text-text-tertiary uppercase tracking-widest mb-4">
          {title}
        </h2>
      )}
      <div className="flex flex-col gap-4 text-text-secondary leading-relaxed">
        {children}
      </div>
    </div>
  );
}
