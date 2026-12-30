import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';
import { Link } from '../router';
import './Button.css';

type Kind = 'main' | 'outline' | 'quiet' | 'danger' | 'picked';

interface Look {
  /** `main` is for the one main action on a screen. */
  kind?: Kind;
  small?: boolean;
  wide?: boolean;
}

const classFor = ({ kind = 'main', small, wide }: Look) =>
  `button button-${kind}${small ? ' button-small' : ''}${wide ? ' button-wide' : ''}`;

export function Button({
  kind,
  small,
  wide,
  type = 'button',
  ...rest
}: Look & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'>) {
  return <button {...rest} type={type} className={classFor({ kind, small, wide })} />;
}

/** Looks like a button and goes to a page. */
export function ButtonLink({
  kind,
  small,
  wide,
  ...rest
}: Look & { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'style' | 'href'>) {
  return <Link {...rest} className={classFor({ kind, small, wide })} />;
}
