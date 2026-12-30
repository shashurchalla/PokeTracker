import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import { LIMITS, plainText } from '../data/store';
import { Icon } from './icons';
import type { IconName } from './icons';
import './Field.css';

interface FieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'style' | 'id' | 'value' | 'onChange'> {
  label: string;
  value: string;
  onValue: (value: string) => void;
  hint?: string;
  error?: string;
  icon?: IconName;
  /** Read aloud, not shown. */
  hideLabel?: boolean;
}

export function Field({ label, value, onValue, hint, error, icon, hideLabel, ...rest }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={hideLabel ? 'field field-hidden-label' : 'field'}>
      <label htmlFor={id}>{label}</label>
      <div className={icon ? 'field-box field-box-icon' : 'field-box'}>
        {icon && <Icon name={icon} />}
        <input
          autoComplete="off"
          maxLength={LIMITS.search}
          {...rest}
          id={id}
          value={value}
          onChange={(event) => onValue(plainText(event.target.value))}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
        />
        {rest.type === 'search' && value !== '' && (
          <button type="button" className="field-clear" aria-label="Clear search" onClick={() => onValue('')}>
            <Icon name="close" size={18} />
          </button>
        )}
      </div>
      {note && (
        <p id={`${id}-note`} className={error ? 'field-note field-error' : 'field-note'} role={error ? 'alert' : undefined}>
          {error && <Icon name="alert" size={18} />}
          {note}
        </p>
      )}
    </div>
  );
}

interface AreaProps {
  label: string;
  value: string;
  onValue: (value: string) => void;
  placeholder?: string;
  maxLength: number;
}

/** Several lines of plain text. */
export function AreaField({ label, value, onValue, placeholder, maxLength }: AreaProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} value={value} placeholder={placeholder} maxLength={maxLength} spellCheck={false} onChange={(e) => onValue(e.target.value)} />
    </div>
  );
}

interface SelectProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onValue: (value: T) => void;
  hideLabel?: boolean;
}

export function SelectField<T extends string>({ label, value, options, onValue, hideLabel }: SelectProps<T>) {
  const id = useId();
  return (
    <div className={hideLabel ? 'field field-hidden-label' : 'field'}>
      <label htmlFor={id}>{label}</label>
      <div className="field-box field-select">
        <select id={id} value={value} onChange={(e) => onValue(e.target.value as T)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
