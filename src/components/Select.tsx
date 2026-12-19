import { Select as AntdSelect } from 'antd';
import type { SelectProps as AntdSelectProps } from 'antd';
import type { BaseOptionType, DefaultOptionType } from 'antd/es/select';
import { useId } from 'react';
import { describedBy } from '../utils';
import { FieldWrapper, fieldIds } from './Field';
import type { FieldProps } from './Field';

export interface SelectProps<
  ValueType = any,
  OptionType extends BaseOptionType | DefaultOptionType = DefaultOptionType,
> extends AntdSelectProps<ValueType, OptionType>, FieldProps {}

export function Select<
  ValueType = any,
  OptionType extends BaseOptionType | DefaultOptionType = DefaultOptionType,
>({
  id,
  label,
  description,
  error,
  required,
  status,
  'aria-describedby': ariaDescribedBy,
  ...props
}: SelectProps<ValueType, OptionType>) {
  const generatedId = useId();
  const selectId = id ?? `dg-select-${generatedId}`;
  const ids = fieldIds(selectId, error, description);
  return (
    <FieldWrapper id={selectId} label={label} description={description} error={error} required={required}>
      <AntdSelect<ValueType, OptionType>
        {...props}
        id={selectId}
        status={status ?? (error ? 'error' : undefined)}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(ariaDescribedBy, ids.descriptionId, ids.errorId)}
      />
    </FieldWrapper>
  );
}
