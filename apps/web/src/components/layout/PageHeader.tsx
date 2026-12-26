import type { ReactNode } from 'react';

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 md:mb-8 md:flex-row md:items-center md:justify-between">
      <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
      {children}
    </div>
  );
}
