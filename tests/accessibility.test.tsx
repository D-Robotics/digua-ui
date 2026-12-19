import axe from 'axe-core';
import { render } from '@testing-library/react';
import { Button, DataGrid, DiguaProvider, Input, MetricCard, PageHeader, StatusBadge } from '../src';

async function expectNoSeriousViolations(container: HTMLElement) {
  const result = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
      region: { enabled: false },
    },
  });
  const serious = result.violations.filter((item) => item.impact === 'critical' || item.impact === 'serious');
  expect(serious).toEqual([]);
}

describe('可访问性审计', () => {
  it('核心工作台没有 serious/critical axe 违规', async () => {
    const { container } = render(
      <DiguaProvider>
        <main>
          <PageHeader title="集群概览" actions={<Button variant="solid">创建集群</Button>} />
          <MetricCard title="在线节点" value={12} unit="台" />
          <Input label="搜索集群" description="按名称搜索" />
          <StatusBadge tone="success" label="运行正常" />
          <DataGrid
            rowKey="id"
            ariaLabel="节点列表"
            dataSource={[{ id: '1', name: 'node-01', status: '在线' }]}
            columns={[{ title: '节点', dataIndex: 'name' }, { title: '状态', dataIndex: 'status' }]}
          />
        </main>
      </DiguaProvider>,
    );
    await expectNoSeriousViolations(container);
  });
});
