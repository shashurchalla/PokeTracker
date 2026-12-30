// Page addresses, without a library. Only paths written in the app are ever opened.
import { useSyncExternalStore } from 'react';
import type { AnchorHTMLAttributes, MouseEvent } from 'react';

const listeners = new Set<() => void>();
let moved = false;

function changed() {
  moved = true;
  for (const listener of listeners) listener();
}
window.addEventListener('popstate', changed);

/** True once the player has gone from one page to another. */
export const hasMoved = () => moved;

export function navigate(to: string, options: { replace?: boolean } = {}) {
  if (options.replace) history.replaceState(null, '', to);
  else history.pushState(null, '', to);
  window.scrollTo(0, 0);
  changed();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const address = () => location.pathname + location.search;

export function useAddress(): { parts: string[]; query: URLSearchParams } {
  const [path = '', search] = useSyncExternalStore(subscribe, address).split('?');
  return { parts: path.split('/').filter(Boolean), query: new URLSearchParams(search) };
}

export function Link({ to, onClick, ...rest }: { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const go = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  };
  return <a {...rest} href={to} onClick={go} />;
}
