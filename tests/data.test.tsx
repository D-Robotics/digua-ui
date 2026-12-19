import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataGrid, EmptyState, MetricCard, PageHeader, Sparkline, StatusBadge } from '../src';

interface Row extends Record<string, unknown> { id: string; name: string; usage: number }
const rows: Row[] = [
  { id: '1', name: '集群 A', usage: 82 },
  { id: '2', name: '集群 B', usage: 64 },
];
const columns = [
  { title: '名称', dataIndex: 'name', key: 'name' },
  { title: '利用率', dataIndex: 'usage', key: 'usage', render: (value: number) => `${value}%` },
];

describe('DataGrid', () => {
  it('渲染数据、总数与区域语义', () => {
    render(<DataGrid<Row> rowKey="id" ariaLabel="集群列表" columns={columns} dataSource={rows} />);
    expect(screen.getByRole('region', { name: '集群列表' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '集群 A' })).toBeInTheDocument();
    expect(screen.getByText('82%')).toBeInTheDocument();
    expect(screen.getByText('共 2 条')).toBeInTheDocument();
  });

  it('空数据展示明确空态', () => {
    render(<DataGrid<Row> rowKey="id" columns={columns} dataSource={[]} emptyTitle="没有集群" emptyDescription="请先创建集群" />);
    expect(screen.getByText('没有集群')).toBeInTheDocument();
    expect(screen.getByText('请先创建集群')).toBeInTheDocument();
  });

  it('错误态支持重试', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<DataGrid<Row> rowKey="id" columns={columns} dataSource={rows} error="连接超时" onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('连接超时');
    await user.click(screen.getByRole('button', { name: '重新加载' }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('数据展示', () => {
  it('MetricCard 展示指标和趋势', () => {
    render(<MetricCard title="平均利用率" value={82.4} unit="%" trendValue="+4.2%" trendLabel="较昨日" trendTone="success" />);
    expect(screen.getByText('82.4')).toBeInTheDocument();
    expect(screen.getByText('+4.2%')).toBeInTheDocument();
  });

  it('MetricCard 加载时不泄露旧值', () => {
    render(<MetricCard title="平均利用率" value={82.4} loading />);
    expect(screen.queryByText('82.4')).not.toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveAttribute('aria-busy', 'true');
  });

  it('Sparkline 提供数据摘要', () => {
    const { rerender } = render(<Sparkline data={[1, 3, 2, 5]} label="利用率趋势" showArea />);
    expect(screen.getByRole('img', { name: /最小值 1，最大值 5/ })).toBeInTheDocument();
    rerender(<Sparkline data={[]} label="利用率趋势" />);
    expect(screen.getByRole('img', { name: '利用率趋势：暂无数据' })).toBeInTheDocument();
  });

  it('EmptyState 和 StatusBadge 不仅依赖颜色传达信息', () => {
    render(<><EmptyState title="暂无任务" description="创建任务后会显示在这里" action={<button>创建</button>} /><StatusBadge tone="error" label="异常" /></>);
    expect(screen.getByRole('heading', { name: '暂无任务' })).toBeInTheDocument();
    expect(screen.getByText('异常')).toBeInTheDocument();
  });

  it('PageHeader 保持唯一主标题和操作区', () => {
    render(<PageHeader title="训练任务" description="管理全部任务" breadcrumb={<nav>首页</nav>} actions={<button>新建任务</button>} />);
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('heading', { level: 1, name: '训练任务' })).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: '新建任务' })).toBeInTheDocument();
  });
});
