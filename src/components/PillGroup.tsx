import { useId } from 'react';
import './PillGroup.css';

interface PillGroupProps<T extends string> {
  /** Says what is being chosen. Read aloud, not shown. */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onValue: (value: T) => void;
}

/** Pick one of a few. Arrow keys move between the pills, as in any radio group. */
export function PillGroup<T extends string>({ label, options, value, onValue }: PillGroupProps<T>) {
  const name = useId();
  return (
    <div className="pills" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label key={option.value} className="pill">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onValue(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
