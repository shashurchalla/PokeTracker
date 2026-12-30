import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { carry, isSettled, still } from './swing';
import type { Carried, Grip } from './swing';

interface Held {
  id: string;
  card: HTMLElement;
  /** Where in the card it's held, in pixels from its corner. */
  hold: { x: number; y: number };
  /** Null once it's been let go. */
  grip: Grip | null;
  pointer: { x: number; y: number };
  motion: Carried;
  order: string[];
  /** The last card it swapped with, until the pointer leaves it. Stops cards of different heights swapping back and forth. */
  swapped: string | null;
  last: number;
  frame: number;
  release: () => void;
}

const EDGE = 90;
const moved = ({ x, y, angle }: Carried) => `translate(${x.at}px, ${y.at}px) rotate(${angle.at}deg)`;
const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Lets cards in a list be picked up and put in a new order. The card follows the pointer and the others slide aside.
 * Each card needs `data-run`. `onOrder` runs while it moves, and `onDrop` once it's let go in a new place.
 */
export function useCarry(ids: string[], onOrder: (ids: string[]) => void, onDrop: (ids: string[]) => void) {
  const list = useRef<HTMLUListElement>(null);
  const held = useRef<Held | null>(null);
  const places = useRef(new Map<string, { x: number; y: number }>());
  const latest = useRef({ ids, onOrder, onDrop });
  latest.current = { ids, onOrder, onDrop };

  const cards = () => [...(list.current?.querySelectorAll<HTMLElement>(':scope > [data-run]') ?? [])];

  // When the order changes, every card but the held one slides from where it was.
  useLayoutEffect(() => {
    const now = new Map(cards().map((card) => [card.dataset.run!, { x: card.offsetLeft, y: card.offsetTop }]));
    const before = places.current;
    places.current = now;
    const h = held.current;
    const [was, is] = [h && before.get(h.id), h && now.get(h.id)];
    if (h && was && is) {
      // Its place in the list changed, but it stays where the eye last saw it.
      h.motion.x.at += was.x - is.x;
      h.motion.y.at += was.y - is.y;
      h.card.style.transform = moved(h.motion);
    }
    if (before.size === 0 || isCalm()) return;
    for (const card of cards()) {
      const from = before.get(card.dataset.run!);
      const to = now.get(card.dataset.run!)!;
      if (!from || held.current?.card === card || (from.x === to.x && from.y === to.y)) continue;
      card.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, 1.2, .4, 1)', composite: 'add' });
    }
  }, [ids.join(' ')]);

  // A resize moves cards without anyone reordering them, so there's nothing to slide.
  useEffect(() => {
    const measure = () => (places.current = new Map(cards().map((card) => [card.dataset.run!, { x: card.offsetLeft, y: card.offsetTop }])));
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const putDown = useCallback(() => {
    const h = held.current;
    if (!h) return;
    cancelAnimationFrame(h.frame);
    h.release();
    h.card.classList.remove('carried', 'carried-held');
    h.card.style.transform = h.card.style.transformOrigin = '';
    held.current = null;
  }, []);
  useEffect(() => putDown, [putDown]);

  const start = useCallback(
    (event: ReactPointerEvent, id: string) => {
      if (event.button !== 0 || !event.isPrimary) return;
      const card = (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-run]');
      if (!card || !list.current) return;
      event.preventDefault();
      putDown();
      (event.currentTarget as HTMLElement).focus();
      const box = card.getBoundingClientRect();
      const hold = { x: event.clientX - box.left, y: event.clientY - box.top };
      const began = latest.current.ids;

      /** Where the card would have to be moved to for the held spot to sit under the pointer. */
      const target = (h: Held) => {
        if (!h.grip) return { x: 0, y: 0 };
        const corner = list.current!.getBoundingClientRect();
        return { x: h.pointer.x - h.hold.x - corner.left - h.card.offsetLeft, y: h.pointer.y - h.hold.y - corner.top - h.card.offsetTop };
      };
      const swap = (h: Held) => {
        const corner = list.current!.getBoundingClientRect();
        const [x, y] = [h.pointer.x - corner.left, h.pointer.y - corner.top];
        const over = cards().find((c) => x >= c.offsetLeft && x <= c.offsetLeft + c.offsetWidth && y >= c.offsetTop && y <= c.offsetTop + c.offsetHeight);
        const other = over?.dataset.run;
        if (!other || other === h.id) return void (h.swapped = null);
        if (other === h.swapped) return;
        h.swapped = other;
        const next = h.order.filter((x) => x !== h.id);
        next.splice(h.order.indexOf(other), 0, h.id);
        h.order = next;
        latest.current.onOrder(next);
      };
      const tick = (now: number) => {
        const h = held.current;
        if (!h) return;
        const seconds = Math.max(0, (now - h.last) / 1000);
        h.last = now;
        if (h.grip) {
          const near = h.pointer.y < EDGE ? h.pointer.y - EDGE : Math.max(0, h.pointer.y - (innerHeight - EDGE));
          if (near !== 0 && h.order.length > 1) window.scrollBy(0, near * 8 * Math.min(seconds, 0.05));
          if (near !== 0) swap(h);
        }
        const to = target(h);
        if (isCalm()) h.motion = still(to.x, to.y);
        else carry(h.motion, to, h.grip, seconds);
        if (!h.grip && isSettled(h.motion, to)) return putDown();
        h.card.style.transform = moved(h.motion);
        h.frame = requestAnimationFrame(tick);
      };

      const move = (e: PointerEvent) => {
        const h = held.current;
        if (!h || e.pointerId !== event.pointerId) return;
        h.pointer = { x: e.clientX, y: e.clientY };
        swap(h);
      };
      const stop = (e: PointerEvent) => {
        const h = held.current;
        if (!h || e.pointerId !== event.pointerId) return;
        h.release();
        h.grip = null;
        h.card.classList.remove('carried-held');
        if (h.order.join(' ') !== began.join(' ')) latest.current.onDrop(h.order);
      };
      const release = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', stop);
        window.removeEventListener('pointercancel', stop);
        document.documentElement.classList.remove('carrying');
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      document.documentElement.classList.add('carrying');
      card.classList.add('carried', 'carried-held');
      card.style.transformOrigin = `${hold.x}px ${hold.y}px`;
      held.current = {
        id,
        card,
        hold,
        // It turns around the handle, but swings as fully as a card held by its edge.
        grip: { x: Math.max(0.85, (hold.x / box.width) * 2 - 1), y: (hold.y / box.height) * 2 - 1 },
        pointer: { x: event.clientX, y: event.clientY },
        motion: still(),
        order: began,
        swapped: null,
        last: performance.now(),
        frame: requestAnimationFrame(tick),
        release,
      };
    },
    [putDown],
  );

  return { list, start, isHeld: () => held.current?.grip != null };
}
