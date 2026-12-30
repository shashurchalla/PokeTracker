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

interface Point {
  x: number;
  y: number;
}

const EDGE = 90;
/** A mouse picks a card up once it has moved this far. Any less is a click, which opens the run. */
const NUDGE = 6;
/** A finger has to rest this long first, because a swipe scrolls the page. */
const HOLD_MS = 280;
const SLIP = 10;
/** However near the middle a card is held, it swings as fully as one held by its edge. */
const reach = (x: number) => (x < 0 ? Math.min(-0.85, x) : Math.max(0.85, x));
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
  /** Stops waiting to see whether a press turns into a drag. */
  const stopWaiting = useRef(() => {});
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
  useEffect(
    () => () => {
      stopWaiting.current();
      putDown();
    },
    [putDown],
  );
  // While a card is held, the finger moves it and not the page. Browsers only honor this when it was listening before the touch began.
  useEffect(() => {
    const ul = list.current;
    const still = (e: TouchEvent) => {
      if (held.current?.grip && e.cancelable) e.preventDefault();
    };
    ul?.addEventListener('touchmove', still, { passive: false });
    return () => ul?.removeEventListener('touchmove', still);
  }, []);

  /** Picks a card up by the spot that was pressed. `now` is where the pointer has got to since. */
  const pickUp = useCallback(
    (card: HTMLElement, id: string, pointerId: number, pressed: Point, now: Point) => {
      if (!list.current) return;
      putDown();
      const box = card.getBoundingClientRect();
      const hold = { x: pressed.x - box.left, y: pressed.y - box.top };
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
        if (!h || e.pointerId !== pointerId) return;
        h.pointer = { x: e.clientX, y: e.clientY };
        swap(h);
      };
      const stop = (e: PointerEvent) => {
        const h = held.current;
        if (!h || e.pointerId !== pointerId) return;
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
        grip: { x: reach((hold.x / box.width) * 2 - 1), y: (hold.y / box.height) * 2 - 1 },
        pointer: now,
        motion: still(),
        order: began,
        swapped: null,
        last: performance.now(),
        frame: requestAnimationFrame(tick),
        release,
      };
      swap(held.current);
    },
    [putDown],
  );

  /** For the handle, which picks its card up at once. */
  const start = useCallback(
    (event: ReactPointerEvent, id: string) => {
      const handle = event.currentTarget as HTMLElement;
      const card = handle.closest<HTMLElement>('[data-run]');
      if (event.button !== 0 || !event.isPrimary || !card) return;
      event.preventDefault();
      handle.focus();
      const at = { x: event.clientX, y: event.clientY };
      pickUp(card, id, event.pointerId, at, at);
    },
    [pickUp],
  );

  /** For the rest of the card, where a press could also be a click or the start of a scroll. */
  const press = useCallback(
    (event: ReactPointerEvent, id: string) => {
      const card = event.currentTarget as HTMLElement;
      if (event.button !== 0 || !event.isPrimary || (event.target as Element).closest('button')) return;
      stopWaiting.current();
      const { pointerId, pointerType } = event;
      const pressed = { x: event.clientX, y: event.clientY };
      const mouse = pointerType === 'mouse';
      let timer = 0;

      const wait = (e: PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        const now = { x: e.clientX, y: e.clientY };
        const far = Math.hypot(now.x - pressed.x, now.y - pressed.y);
        if (mouse && far >= NUDGE) take(now);
        else if (!mouse && far > SLIP) stopWaiting.current();
      };
      const end = (e: PointerEvent) => {
        if (e.pointerId === pointerId) stopWaiting.current();
      };
      const take = (now: Point) => {
        stopWaiting.current();
        // Letting go would otherwise count as a click on the card, and a long press as asking for its menu.
        const swallow = (e: Event) => {
          e.preventDefault();
          e.stopPropagation();
        };
        const done = (e: PointerEvent) => {
          if (e.pointerId !== pointerId) return;
          window.removeEventListener('pointerup', done);
          window.removeEventListener('pointercancel', done);
          const free = () => {
            clearTimeout(soon);
            window.removeEventListener('click', swallow, true);
            window.removeEventListener('contextmenu', swallow, true);
            window.removeEventListener('pointerdown', free, true);
          };
          const soon = setTimeout(free, 300);
          window.addEventListener('pointerdown', free, true);
        };
        window.addEventListener('click', swallow, true);
        window.addEventListener('contextmenu', swallow, true);
        window.addEventListener('pointerup', done);
        window.addEventListener('pointercancel', done);
        pickUp(card, id, pointerId, pressed, now);
      };
      stopWaiting.current = () => {
        clearTimeout(timer);
        window.removeEventListener('pointermove', wait);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        stopWaiting.current = () => {};
      };
      window.addEventListener('pointermove', wait);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
      if (!mouse) timer = window.setTimeout(() => take(pressed), HOLD_MS);
    },
    [pickUp],
  );

  return { list, start, press, isHeld: () => held.current?.grip != null };
}
