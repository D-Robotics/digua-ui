import { Button as AntdButton, ConfigProvider, version as antdVersion } from 'antd';
import type { ButtonProps as AntdButtonProps } from 'antd';
import { forwardRef } from 'react';
import { cx } from '../utils';

export interface ButtonProps extends Omit<AntdButtonProps, 'type' | 'danger' | 'variant' | 'autoInsertSpace'> {
  variant?: 'solid' | 'outline' | 'ghost' | 'link' | 'danger';
  fullWidth?: boolean;
  autoInsertSpace?: boolean;
}

const [antdMajor = 0, antdMinor = 0] = antdVersion.split('.').map(Number);
const supportsAutoInsertSpace = antdMajor > 5 || (antdMajor === 5 && antdMinor >= 17);

export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(function Button({
  variant = 'outline',
  fullWidth = false,
  className,
  loading,
  autoInsertSpace = false,
  ...props
}, ref) {
  const type = variant === 'solid' || variant === 'danger' ? 'primary' : variant === 'link' ? 'link' : variant === 'ghost' ? 'text' : 'default';
  const button = (
    <AntdButton
      {...props}
      ref={ref}
      type={type}
      danger={variant === 'danger'}
      {...(supportsAutoInsertSpace ? { autoInsertSpace } : {})}
      loading={loading}
      disabled={props.disabled || Boolean(loading)}
      aria-busy={loading ? true : undefined}
      className={cx('dg-ui', fullWidth && 'dg-button--full', className)}
    />
  );

  return supportsAutoInsertSpace ? button : (
    <ConfigProvider autoInsertSpaceInButton={autoInsertSpace}>
      {button}
    </ConfigProvider>
  );
});
