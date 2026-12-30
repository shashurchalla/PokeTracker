import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

interface PointerProps {
  list: RefObject<HTMLUListElement | null>;
  /** The run whose bay it's round. */
  at: string | null;
  /** The bays in order, so it follows when they move. */
  order: string[];
}

/** The selector: one frame that glides from bay to bay. What it marks is said by the bay itself. */
export function Pointer({ list, at, order }: PointerProps) {
  const frame = useRef<HTMLSpanElement>(null);
  const places = order.join();
  useLayoutEffect(() => {
    const move = () => {
      const bay = at && list.current?.querySelector<HTMLElement>(`[data-run="${CSS.escape(at)}"]`);
      const { style } = frame.current!;
      frame.current!.hidden = !bay;
      if (!bay) return;
      style.translate = `${bay.offsetLeft}px ${bay.offsetTop}px`;
      style.width = `${bay.offsetWidth}px`;
      style.height = `${bay.offsetHeight}px`;
    };
    move();
    const watch = new ResizeObserver(move);
    if (list.current) watch.observe(list.current);
    return () => watch.disconnect();
  }, [list, at, places]);
  return <span ref={frame} className="home-pointer" aria-hidden="true" hidden />;
}
