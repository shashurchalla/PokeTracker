import { useEffect, useRef } from 'react';
import { hasMoved } from '../router';

/** A page's heading. Moving to a page puts the focus here, so a screen reader says where the player is. */
export function Title({ children }: { children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${children} - PokéTracker`;
  }, [children]);
  useEffect(() => {
    if (hasMoved() && !document.querySelector('dialog[open]')) heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={heading} tabIndex={-1}>
      {children}
    </h1>
  );
}
