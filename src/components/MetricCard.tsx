import { Skeleton } from 'antd';
import type { ReactNode } from 'react';
import { cx } from '../utils';

export interface MetricCardProps {
  title: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  trendValue?: ReactNode;
  trendLabel?: ReactNode;
  trendTone?: 'success' | 'danger' | 'neutral';
  loading?: boolean;
  className?: string;
}

export function MetricCard({
  title,
  value,
  unit,
  trendValue,
  trendLabel,
  trendTone = 'neutral',
  loading = false,
  className,
}: MetricCardProps) {
  return (
    <article className={cx('dg-metric', className)} aria-busy={loading || undefined}>
      <div className="dg-metric__title">{title}</div>
      {loading ? <Skeleton active paragraph={false} title={{ width: '60%' }} /> : (
        <>
          <div className="dg-metric__line">
            <span className="dg-metric__value">{value}</span>
            {unit ? <span className="dg-metric__unit">{unit}</span> : null}
          </div>
          {trendValue !== undefined || trendLabel ? (
            <div className={cx('dg-metric__trend', `dg-metric__trend--${trendTone}`)}>
              {trendValue !== undefined ? <strong>{trendValue}</strong> : null} {trendLabel}
            </div>
          ) : null}
        </>
      )}
    </article>
  );
}
