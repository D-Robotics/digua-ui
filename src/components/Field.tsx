import type { ReactNode } from 'react';
import { cx } from '../utils';

export interface FieldProps {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  required?: boolean;
}

interface FieldWrapperProps extends FieldProps {
  id: string;
  className?: string;
  children: ReactNode;
}

export function FieldWrapper({ id, label, description, error, required, className, children }: FieldWrapperProps) {
  return (
    <div className={cx('dg-field', className)}>
      {label ? (
        <label className="dg-field__label" htmlFor={id}>
          {label}{required ? <span className="dg-field__required" aria-hidden="true">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <div className="dg-field__error" id={`${id}-error`} role="alert">{error}</div> : null}
      {!error && description ? <div className="dg-field__description" id={`${id}-description`}>{description}</div> : null}
    </div>
  );
}

export function fieldIds(id: string, error?: ReactNode, description?: ReactNode) {
  return {
    descriptionId: !error && description ? `${id}-description` : undefined,
    errorId: error ? `${id}-error` : undefined,
  };
}
