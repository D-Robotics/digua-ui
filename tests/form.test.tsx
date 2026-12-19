import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Input, PasswordInput, Select, Switch, TextArea } from '../src';

describe('表单组件', () => {
  it('Input 关联标签、描述与输入值', async () => {
    const user = userEvent.setup();
    render(<Input label="集群名称" description="用于控制台展示" placeholder="例如 RDK-S100" />);
    const input = screen.getByRole('textbox', { name: '集群名称' });
    expect(input).toHaveAttribute('aria-describedby', expect.stringContaining('-description'));
    await user.type(input, '训练集群');
    expect(input).toHaveValue('训练集群');
  });

  it('错误信息覆盖描述并设置无效语义', () => {
    render(<Input label="节点 IP" description="内网地址" error="IP 格式不正确" />);
    const input = screen.getByRole('textbox', { name: '节点 IP' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', expect.stringContaining('-error'));
    expect(screen.getByRole('alert')).toHaveTextContent('IP 格式不正确');
    expect(screen.queryByText('内网地址')).not.toBeInTheDocument();
  });

  it('PasswordInput 和 TextArea 保留各自语义', () => {
    render(<><PasswordInput label="访问密钥" /><TextArea label="备注" /></>);
    expect(screen.getByLabelText('访问密钥')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('textbox', { name: '备注' })).toBeInstanceOf(HTMLTextAreaElement);
  });

  it('Select 支持选择选项和错误状态', async () => {
    const user = userEvent.setup();
    render(<Select label="区域" error="请选择区域" options={[{ value: 'cn', label: '中国区' }]} />);
    const combobox = screen.getByRole('combobox', { name: '区域' });
    expect(combobox).toHaveAttribute('aria-invalid', 'true');
    await user.click(combobox);
    await user.click(await screen.findByText('中国区'));
    expect(document.querySelector('.ant-select-selection-item')).toHaveTextContent('中国区');
  });

  it('Switch 可通过关联标签切换', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch label="自动刷新" description="每 30 秒刷新一次" onChange={onChange} />);
    const control = screen.getByRole('switch', { name: '自动刷新' });
    await user.click(control);
    expect(control).toHaveAttribute('aria-checked', 'true');
    expect(onChange).toHaveBeenCalledWith(true, expect.anything());
  });
});
