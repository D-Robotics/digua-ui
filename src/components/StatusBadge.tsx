import type { HTMLAttributes } from 'react';
import { cx } from '../utils';

export interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'success' | 'warning' | 'error' | 'info';
  label: string;
}

export function StatusBadge({ tone = 'neutral', label, className, ...props }: StatusBadgeProps) {
  return (
    <span {...props} className={cx('dg-status', `dg-status--${tone}`, className)}>
      <span className="dg-status__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
