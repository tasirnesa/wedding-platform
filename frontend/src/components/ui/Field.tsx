import { cloneElement, isValidElement, type ReactNode } from 'react';
import './Field.css';

interface FieldProps {
  /** The id of the form control, which the label points at. */
  id: string;
  label: string;
  /** A hint under the control, such as which kinds of file it takes. */
  help?: string;
  /** Why the control's value is not acceptable. */
  error?: string;
  children: ReactNode;
}

/**
 * A labelled form control, with its hint and validation message wired up for screen readers.
 */
export function Field({ id, label, help, error, children }: FieldProps) {
  const notes = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ');
  const control = isValidElement<Record<string, unknown>>(children)
    ? cloneElement(children, {
        'aria-invalid': error ? true : undefined,
        'aria-describedby': notes || undefined,
      })
    : children;

  return (
    <div className={error ? 'field field--invalid' : 'field'}>
      <label htmlFor={id}>{label}</label>
      {control}
      {help && (
        <p className="field__help" id={`${id}-help`}>
          {help}
        </p>
      )}
      {error && (
        <p className="field__error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
