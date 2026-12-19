import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Sidebar } from '../src';

describe('Sidebar', () => {
  const menu = {
    items: [
      { key: 'overview', label: '概览' },
      { key: 'jobs', label: '训练任务' },
    ],
  };

  it('渲染品牌区、菜单与底部信息', async () => {
    render(<Sidebar logo="Digua" footer="v1.0.0" menu={menu} />);
    expect(screen.getByText('Digua')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitem', { name: '概览' })).toBeInTheDocument());
    expect(screen.getByText('v1.0.0')).toBeInTheDocument();
  });

  it('支持收起与菜单选择', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onCollapse = vi.fn();
    render(<Sidebar menu={{ ...menu, onSelect }} onCollapse={onCollapse} />);
    await user.click(screen.getByRole('menuitem', { name: '训练任务' }));
    expect(onSelect).toHaveBeenCalled();
    const trigger = document.querySelector('.ant-layout-sider-trigger');
    expect(trigger).not.toBeNull();
    await user.click(trigger as HTMLElement);
    expect(onCollapse).toHaveBeenCalledWith(true, 'clickTrigger');
  });
});
