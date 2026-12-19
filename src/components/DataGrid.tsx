import { Empty, Result, Table } from 'antd';
import type { TableProps } from 'antd';
import { Button } from './Button';
import { cx } from '../utils';

export interface DataGridProps<RecordType> extends Omit<TableProps<RecordType>, 'rowKey'> {
  rowKey: NonNullable<TableProps<RecordType>['rowKey']>;
  error?: Error | string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  ariaLabel?: string;
}

export function DataGrid<RecordType extends object>({
  error,
  onRetry,
  emptyTitle = '暂无数据',
  emptyDescription = '当前条件下没有可展示的记录。',
  ariaLabel = '数据表格',
  className,
  locale,
  pagination,
  scroll,
  ...props
}: DataGridProps<RecordType>) {
  if (error) {
    return (
      <div className="dg-data-grid__error" role="alert">
        <Result
          status="error"
          title="数据加载失败"
          subTitle={error instanceof Error ? error.message : error}
          extra={onRetry ? <Button variant="solid" onClick={onRetry}>重新加载</Button> : undefined}
        />
      </div>
    );
  }

  const resolvedPagination = pagination === false ? false : {
    showSizeChanger: true,
    showTotal: (total: number) => `共 ${total} 条`,
    ...pagination,
  };

  return (
    <div className={cx('dg-data-grid', className)} role="region" aria-label={ariaLabel}>
      <Table<RecordType>
        {...props}
        scroll={{ x: 'max-content', ...scroll }}
        pagination={resolvedPagination}
        locale={{
          ...locale,
          emptyText: locale?.emptyText ?? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={
              <span><strong>{emptyTitle}</strong><br />{emptyDescription}</span>
            } />
          ),
        }}
      />
    </div>
  );
}
