import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, CopyButton } from '../src';

describe('Button', () => {
  it.each(['solid', 'outline', 'ghost', 'link', 'danger'] as const)('支持 %s 变体', (variant) => {
    render(<Button variant={variant}>执行</Button>);
    expect(screen.getByRole('button', { name: '执行' })).toBeInTheDocument();
  });

  it('展示加载和全宽状态', () => {
    render(<Button variant="solid" loading fullWidth>保存</Button>);
    const button = screen.getByRole('button', { name: /保存/ });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveClass('dg-button--full');
    expect(button).toBeDisabled();
  });

  it('控制双字按钮空格且不向 DOM 转发配置属性', () => {
    const { rerender } = render(<Button>部署</Button>);
    const button = screen.getByRole('button', { name: '部署' });
    expect(button).not.toHaveAttribute('autoInsertSpace');
    expect(button).not.toHaveAttribute('autoinsertspace');

    rerender(<Button autoInsertSpace>部署</Button>);
    expect(screen.getByRole('button', { name: '部 署' })).toBeInTheDocument();
  });

  it('触发点击事件', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>部署</Button>);
    await user.click(screen.getByRole('button', { name: '部署' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('CopyButton', () => {
  it('复制成功后反馈并触发回调', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const onCopy = vi.fn();
    render(<CopyButton value="pnpm add digua-ui" onCopy={onCopy} />);
    await user.click(screen.getByRole('button', { name: '复制: pnpm add digua-ui' }));
    expect(writeText).toHaveBeenCalledWith('pnpm add digua-ui');
    expect(await screen.findByRole('button', { name: '已复制' })).toBeInTheDocument();
    expect(onCopy).toHaveBeenCalledWith('pnpm add digua-ui');
  });

  it('复制失败时暴露错误，不伪装成功', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    const onError = vi.fn();
    render(<CopyButton value="secret" onError={onError} />);
    await user.click(screen.getByRole('button', { name: '复制: secret' }));
    expect(await screen.findByRole('button', { name: '复制失败' })).toBeInTheDocument();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'denied' }));
  });
});
