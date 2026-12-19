import { Switch as AntdSwitch } from 'antd';
import type { SwitchProps as AntdSwitchProps } from 'antd';
import { useId } from 'react';
import { describedBy, cx } from '../utils';

export type SwitchProps = AntdSwitchProps & {
  label?: string;
  description?: string;
  'aria-describedby'?: string;
};

export function Switch({ id, label, description, className, 'aria-describedby': ariaDescribedBy, ...props }: SwitchProps) {
  const generatedId = useId();
  const switchId = id ?? `dg-switch-${generatedId}`;
  const descriptionId = description ? `${switchId}-description` : undefined;
  return (
    <div className={cx('dg-field', className)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--dg-space-3)' }}>
        <AntdSwitch {...props} id={switchId} aria-describedby={describedBy(ariaDescribedBy, descriptionId)} />
        {label ? <label htmlFor={switchId}>{label}</label> : null}
      </div>
      {description ? <div className="dg-field__description" id={descriptionId}>{description}</div> : null}
    </div>
  );
}
