import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DiguaProvider, ThemeToggle, useDiguaTheme } from '../src';
import { createDiguaTheme } from '../src/theme';

function ThemeState() {
  const { mode, resolvedMode } = useDiguaTheme();
  return <span>{mode}:{resolvedMode}</span>;
}

describe('DiguaProvider', () => {
  it('同步浅色主题并恢复根节点', () => {
    document.documentElement.setAttribute('data-theme', 'custom');
    const { unmount } = render(<DiguaProvider><ThemeState /></DiguaProvider>);
    expect(screen.getByText('light:light')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    unmount();
    expect(document.documentElement).toHaveAttribute('data-theme', 'custom');
  });

  it('支持非受控暗色切换', async () => {
    const user = userEvent.setup();
    render(<DiguaProvider defaultMode="light"><ThemeToggle /><ThemeState /></DiguaProvider>);
    await user.click(screen.getByRole('button', { name: '切换为暗色' }));
    expect(screen.getByText('dark:dark')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '切换为浅色' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('受控模式只触发回调，不擅自改写外部状态', async () => {
    const user = userEvent.setup();
    const onModeChange = vi.fn();
    render(<DiguaProvider mode="dark" onModeChange={onModeChange}><ThemeToggle /><ThemeState /></DiguaProvider>);
    await user.click(screen.getByRole('button', { name: '切换为浅色' }));
    expect(onModeChange).toHaveBeenCalledWith('light');
    expect(screen.getByText('dark:dark')).toBeInTheDocument();
  });

  it('不接管根节点时可关闭 syncRoot', () => {
    render(<DiguaProvider mode="dark" syncRoot={false}><ThemeState /></DiguaProvider>);
    expect(document.documentElement).not.toHaveAttribute('data-theme');
  });

  it('上下文越界使用给出明确错误', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ThemeState />)).toThrow('useDiguaTheme 必须在 DiguaProvider 内使用');
    consoleError.mockRestore();
  });
});

describe('createDiguaTheme', () => {
  it('合并组件覆盖而不丢失基础组件令牌', () => {
    const theme = createDiguaTheme('light', false, {
      token: { fontSize: 16 },
      components: { Button: { fontWeight: 600 } },
    });
    expect(theme.token?.fontSize).toBe(16);
    expect(theme.components?.Button?.fontWeight).toBe(600);
    expect(theme.components?.Button?.defaultBorderColor).toBe('#EAE3DD');
    expect(theme.components?.Table?.headerBg).toBe('#F4F0EC');
  });

  it('组合暗色与紧凑算法', () => {
    const theme = createDiguaTheme('dark', true);
    expect(Array.isArray(theme.algorithm)).toBe(true);
    expect(theme.algorithm).toHaveLength(2);
    expect(theme.token?.colorBgBase).toBe('#141110');
  });
});
