import type { ButtonHTMLAttributes } from 'react';
import './Button.css';

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'> {
  /** `main` is for the one main action on a screen. */
  kind?: 'main' | 'outline' | 'quiet';
}

export function Button({ kind = 'main', type = 'button', ...rest }: ButtonProps) {
  return <button {...rest} type={type} className={`button button-${kind}`} />;
}
