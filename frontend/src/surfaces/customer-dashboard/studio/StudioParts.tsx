import { Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * A titled group of the form, such as "Our story" or "Events & schedule". Its id lets the list
 * of sections at the top of the form link to it.
 */
export function StudioFieldset({
  id,
  title,
  help,
  children,
}: {
  id: string;
  title: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="create__group" id={id} tabIndex={-1}>
      <legend>{title}</legend>
      {help && <p className="create__group-help">{help}</p>}
      {children}
    </fieldset>
  );
}

/** One entry of a list the couple can add to, with its own way of being taken out again. */
export function StudioRow({
  number,
  onRemove,
  removeLabel,
  children,
}: {
  /** Which entry this is, counted from one, for the button that takes it out. */
  number: number;
  onRemove: () => void;
  removeLabel: string;
  children: ReactNode;
}) {
  return (
    <li className="studio-row">
      <div className="studio-row__fields">{children}</div>
      <button
        type="button"
        className="studio-row__remove"
        onClick={onRemove}
        aria-label={`${removeLabel} ${number}`}
      >
        <X size={14} aria-hidden="true" />
        {removeLabel}
      </button>
    </li>
  );
}

/** Adds one more entry to a list, until the list is full. */
export function StudioAddButton({
  onAdd,
  label,
  disabled = false,
}: {
  onAdd: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="studio-add" onClick={onAdd} disabled={disabled}>
      <Plus size={15} aria-hidden="true" />
      {label}
    </button>
  );
}

/** An on-or-off choice written as a sentence, such as "Show a cover page". */
export function StudioToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="studio-toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

/** A photo that was added, small, with the button that takes it out again. */
export function StudioPhoto({
  src,
  onRemove,
  removeLabel,
}: {
  src: string;
  onRemove: () => void;
  removeLabel: string;
}) {
  return (
    <div className="studio-photo">
      <img src={src} alt="" />
      <button
        type="button"
        className="studio-photo__remove"
        onClick={onRemove}
        aria-label={removeLabel}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
