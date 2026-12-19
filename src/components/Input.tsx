import { Input as AntdInput } from 'antd';
import type { InputProps as AntdInputProps, InputRef } from 'antd';
import type { TextAreaProps as AntdTextAreaProps } from 'antd/es/input/TextArea';
import { forwardRef, useId } from 'react';
import { describedBy } from '../utils';
import { FieldWrapper, fieldIds } from './Field';
import type { FieldProps } from './Field';

export interface InputProps extends AntdInputProps, FieldProps {}

export const Input = forwardRef<InputRef, InputProps>(function Input({
  id,
  label,
  description,
  error,
  required,
  status,
  'aria-describedby': ariaDescribedBy,
  ...props
}, ref) {
  const generatedId = useId();
  const inputId = id ?? `dg-input-${generatedId}`;
  const ids = fieldIds(inputId, error, description);
  return (
    <FieldWrapper id={inputId} label={label} description={description} error={error} required={required}>
      <AntdInput
        {...props}
        ref={ref}
        id={inputId}
        required={required}
        status={status ?? (error ? 'error' : undefined)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(ariaDescribedBy, ids.descriptionId, ids.errorId)}
      />
    </FieldWrapper>
  );
});

export interface PasswordInputProps extends Omit<InputProps, 'type'> {}

export const PasswordInput = forwardRef<InputRef, PasswordInputProps>(function PasswordInput({
  id,
  label,
  description,
  error,
  required,
  status,
  'aria-describedby': ariaDescribedBy,
  ...props
}, ref) {
  const generatedId = useId();
  const inputId = id ?? `dg-password-${generatedId}`;
  const ids = fieldIds(inputId, error, description);
  return (
    <FieldWrapper id={inputId} label={label} description={description} error={error} required={required}>
      <AntdInput.Password
        {...props}
        ref={ref}
        id={inputId}
        required={required}
        status={status ?? (error ? 'error' : undefined)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(ariaDescribedBy, ids.descriptionId, ids.errorId)}
      />
    </FieldWrapper>
  );
});

export interface TextAreaProps extends AntdTextAreaProps, FieldProps {}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea({
  id,
  label,
  description,
  error,
  required,
  status,
  'aria-describedby': ariaDescribedBy,
  ...props
}, ref) {
  const generatedId = useId();
  const inputId = id ?? `dg-textarea-${generatedId}`;
  const ids = fieldIds(inputId, error, description);
  return (
    <FieldWrapper id={inputId} label={label} description={description} error={error} required={required}>
      <AntdInput.TextArea
        {...props}
        ref={ref}
        id={inputId}
        required={required}
        status={status ?? (error ? 'error' : undefined)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(ariaDescribedBy, ids.descriptionId, ids.errorId)}
      />
    </FieldWrapper>
  );
});
