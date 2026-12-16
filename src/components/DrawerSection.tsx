import type { ReactNode } from 'react';

interface DrawerSectionProps {
  title: string;
  meta?: string;
  metaTone?: 'default' | 'win' | 'loss' | 'gold';
  defaultOpen?: boolean;
  children: ReactNode;
}

export function DrawerSection({
  title,
  meta,
  metaTone = 'default',
  defaultOpen = false,
  children,
}: DrawerSectionProps) {
  const pillClass =
    metaTone === 'win'
      ? 'pill pill-win'
      : metaTone === 'loss'
        ? 'pill pill-loss'
        : metaTone === 'gold'
          ? 'pill pill-gold'
          : 'pill';

  return (
    <details className="drawer-section" open={defaultOpen}>
      <summary className="drawer-summary">
        <span className="drawer-title">{title}</span>
        {meta && <span className={`${pillClass} drawer-meta`}>{meta}</span>}
      </summary>
      <div className="drawer-body">{children}</div>
    </details>
  );
}
