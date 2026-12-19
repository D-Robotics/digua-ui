import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../utils';

export interface PageHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, breadcrumb, actions, className, ...props }: PageHeaderProps) {
  return (
    <header {...props} className={cx('dg-page-header', className)}>
      <div>
        {breadcrumb}
        <h1 className="dg-page-header__title">{title}</h1>
        {description ? <p className="dg-page-header__description">{description}</p> : null}
      </div>
      {actions ? <div className="dg-page-header__actions">{actions}</div> : null}
    </header>
  );
}
