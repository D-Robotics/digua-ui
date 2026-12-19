import type { ReactNode } from 'react';
import { cx } from '../utils';

export interface EmptyStateProps {
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function EmptyState({
  title = '暂无内容',
  description,
  action,
  icon,
  className,
}: EmptyStateProps) {
  return (
    <div className={cx('dg-empty', className)}>
      {icon ? <div aria-hidden="true">{icon}</div> : null}
      <h3 className="dg-empty__title">{title}</h3>
      {description ? <div className="dg-empty__description">{description}</div> : null}
      {action}
    </div>
  );
}
