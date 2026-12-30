import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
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
}

export function Field({ label, value, onValue, hint, error, icon, ...rest }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={icon ? 'field-box field-box-icon' : 'field-box'}>
        {icon && <Icon name={icon} />}
        <input
          autoComplete="off"
          {...rest}
          id={id}
          value={value}
          onChange={(event) => onValue(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
        />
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
