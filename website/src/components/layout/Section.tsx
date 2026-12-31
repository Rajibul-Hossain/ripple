import type { ReactNode } from 'react';

interface SectionProps {
  id?: string;
  surface?: 'light' | 'secondary' | 'dark';
  compact?: boolean;
  className?: string;
  children: ReactNode;
}

export function Section({
  id,
  surface = 'light',
  compact = false,
  className = '',
  children,
}: SectionProps) {
  const bg_cls =
    surface === 'secondary'
      ? 'bg-[var(--bg-secondary)]'
      : 'bg-[var(--bg-primary)]';

  const pad_cls = compact ? 'py-16 md:py-24' : 'py-24 md:py-36';

  return (
    <section
      id={id}
      data-surface={surface === 'dark' ? 'dark' : undefined}
      className={`${bg_cls} text-[var(--text-primary)] ${pad_cls} ${className}`}
    >
      {children}
    </section>
  );
}
