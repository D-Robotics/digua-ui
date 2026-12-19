import { Button as AntdButton } from 'antd';
import type { ButtonProps as AntdButtonProps } from 'antd';
import { forwardRef } from 'react';
import { cx } from '../utils';

export interface ButtonProps extends Omit<AntdButtonProps, 'type' | 'danger' | 'variant'> {
  variant?: 'solid' | 'outline' | 'ghost' | 'link' | 'danger';
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(function Button({
  variant = 'outline',
  fullWidth = false,
  className,
  loading,
  autoInsertSpace = false,
  ...props
}, ref) {
  const type = variant === 'solid' || variant === 'danger' ? 'primary' : variant === 'link' ? 'link' : variant === 'ghost' ? 'text' : 'default';
  return (
    <AntdButton
      {...props}
      ref={ref}
      type={type}
      danger={variant === 'danger'}
      autoInsertSpace={autoInsertSpace}
      loading={loading}
      disabled={props.disabled || Boolean(loading)}
      aria-busy={loading ? true : undefined}
      className={cx('dg-ui', fullWidth && 'dg-button--full', className)}
    />
  );
});
