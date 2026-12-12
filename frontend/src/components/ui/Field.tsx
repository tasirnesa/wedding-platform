import { cloneElement, isValidElement, type ReactNode } from 'react';
import './Field.css';

interface FieldProps {
  /** The id of the form control, which the label points at. */
  id: string;
  label: string;
  /** Why the control's value is not acceptable. */
  error?: string;
  children: ReactNode;
}

/** A labelled form control, with its validation message wired up for screen readers. */
export function Field({ id, label, error, children }: FieldProps) {
  const control = isValidElement<Record<string, unknown>>(children)
    ? cloneElement(children, {
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? `${id}-error` : undefined,
      })
    : children;

  return (
    <div className={error ? 'field field--invalid' : 'field'}>
      <label htmlFor={id}>{label}</label>
      {control}
      {error && (
        <p className="field__error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
