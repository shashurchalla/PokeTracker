import { useId, useState } from 'react';
import { ACCOUNT_LIMITS, passwordNeeds } from '../data/accountRules';
import { Icon } from './icons';
import './Field.css';

interface PasswordFieldProps {
  label: string;
  value: string;
  onValue: (value: string) => void;
  /** Lists what a new password has to have. */
  isNew?: boolean;
  placeholder?: string;
}

/** A password is only ever sent to the server, never shown anywhere else or saved, so any character is fine. */
export function PasswordField({ label, value, onValue, isNew, placeholder }: PasswordFieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box field-password">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={ACCOUNT_LIMITS.passwordMost}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onValue(event.target.value)}
          aria-describedby={isNew ? `${id}-needs` : undefined}
        />
        <button type="button" aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} onClick={() => setShown(!shown)}>
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
      {isNew && (
        <ul id={`${id}-needs`} className="field-needs">
          {passwordNeeds(value).map(({ need, met }) => (
            <li key={need} className={met ? 'field-met' : undefined}>
              <Icon name={met ? 'check' : 'close'} size={16} /> {need}
              <span className="hidden-text">{met ? ' (done)' : ' (still needed)'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
