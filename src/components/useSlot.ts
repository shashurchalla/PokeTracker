import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { hush } from '../art/clock';
import { comingFrom } from '../map/dive';
import { asTransform, copyOf, lasts, path, poseOf, squash, TOUCH, WAIT } from './flight';
import type { Goal, Pose } from './flight';

const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Kept while the app is open, so coming back home finds the same run in the slot. */
let lastIn: string | null = null;

interface Now {
  /** The run that was picked. */
  picked: string | null;
  /** The run whose cartridge is in the slot. Nothing while they change over. */
  loaded: string | null;
  /** The run on the screen. */
  shown: string | null;
  /** The runs whose cartridges are in the air. */
  flying: string[];
}

interface Flight {
  copy: HTMLElement;
  width: number;
  goal: Goal;
  playing: Animation | null;
}

/** The handheld's slot. `ids` are the player's runs, newest first. `open` goes into one. */
export function useSlot(ids: string[] | null, open: (id: string) => void) {
  const slot = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  /** What the cartridges fly in: over the shelf and behind the handheld. */
  const air = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Now>({ picked: null, loaded: null, shown: null, flying: [] });
  const flights = useRef(new Map<string, Flight>());
  const stopWaiting = useRef(() => {});
  /** Called once a cartridge is in. */
  const waitThenOpen = useRef(() => {});
  const latest = useRef({ now, open });
  latest.current = { now, open };

  const clear = useCallback(() => {
    stopWaiting.current();
    for (const { copy, playing } of flights.current.values()) {
      playing?.cancel();
      copy.remove();
    }
    flights.current.clear();
  }, []);
  const put = useCallback(
    (id: string | null) => {
      clear();
      if (id) lastIn = id;
      setNow({ picked: id, loaded: id, shown: id, flying: [] });
    },
    [clear],
  );

  // Something is always in the slot, unless there are no runs.
  const { picked } = now;
  const order = ids?.join();
  const missing = ids !== null && (picked === null || !ids.includes(picked));
  useLayoutEffect(() => {
    if (!missing || (ids!.length === 0 && picked === null)) return;
    lastIn = comingFrom() ?? lastIn;
    put(ids!.find((id) => id === lastIn) ?? ids![0] ?? null);
  }, [missing, ids, picked, put]);
  useEffect(() => clear, [clear]);

  // The one in the slot is laid out like its bay and made to fit, so its words break in the same places in both.
  useLayoutEffect(() => {
    const measure = () => {
      const bay = document.querySelector<HTMLElement>('[data-run] .cartridge')?.offsetWidth;
      if (!bay || !slot.current) return;
      slot.current.style.setProperty('--bay', `${bay}px`);
      slot.current.style.setProperty('--fit', String(slot.current.clientWidth / bay));
    };
    measure();
    const watch = new ResizeObserver(measure);
    if (air.current) watch.observe(air.current);
    if (slot.current) watch.observe(slot.current);
    return () => watch.disconnect();
  }, [order, now.loaded]);

  const pick = useCallback(
    (id: string, thenOpen: boolean) => {
      const { now: before, open: go } = latest.current;
      if (id === before.picked) {
        if (thenOpen) go(id);
        return;
      }
      const sky = air.current;
      if (isCalm() || !slot.current || !sky) {
        put(id);
        if (thenOpen) go(id);
        return;
      }
      stopWaiting.current();
      lastIn = id;
      waitThenOpen.current = () => {};
      if (thenOpen) {
        // Doing anything else before it opens means they've changed their mind.
        let timer = 0;
        let stay = false;
        const stop = () => {
          stay = true;
          clearTimeout(timer);
          window.removeEventListener('pointerdown', stop, true);
          window.removeEventListener('keydown', stop, true);
          stopWaiting.current = () => {};
        };
        window.addEventListener('pointerdown', stop, true);
        window.addEventListener('keydown', stop, true);
        stopWaiting.current = stop;
        waitThenOpen.current = () => {
          if (stay) return;
          // The player sees the place appear, then goes in.
          timer = window.setTimeout(() => {
            stop();
            latest.current.open(id);
          }, WAIT);
        };
      }

      const origin = sky.getBoundingClientRect();
      const poseAt = (box: DOMRect, width: number): Pose => ({ x: box.left - origin.left + box.width / 2, y: box.top - origin.top, turn: 0, size: width ? box.width / width : 1 });
      const bayOf = (run: string) => document.querySelector<HTMLElement>(`[data-run="${CSS.escape(run)}"] .cartridge`);
      const place = slot.current.getBoundingClientRect();

      const send = (run: string, goal: Goal, from: Pose, flight: Flight) => {
        const { copy, width } = flight;
        const bay = bayOf(run);
        const home = bay?.getBoundingClientRect();
        // One whose bay isn't on show has nowhere to go, so it lifts off and fades.
        const to = goal === 'slot' ? poseAt(place, width) : home ? poseAt(home, width) : { ...from, y: from.y - 260 };
        const time = lasts(from, to);
        const steps: Keyframe[] = path(from, to, goal).map((pose) => ({ transform: asTransform(pose, width) }));
        if (goal === 'bay' && !home) steps.forEach((step, i) => (step.opacity = 1 - i / (steps.length - 1)));
        copy.style.transform = asTransform(from, width);
        const playing = copy.animate(steps, { duration: time, easing: 'linear', fill: 'forwards' });
        flight.playing?.cancel();
        Object.assign(flight, { goal, playing });
        flights.current.set(run, flight);
        hush(time + 60);
        if (goal === 'slot') body.current?.animate(squash(), { duration: 400, delay: time * TOUCH, easing: 'ease-out', id: 'squash' });
        playing.onfinish = () => {
          flights.current.delete(run);
          const flying = [...flights.current.keys()];
          flushSync(() => setNow((n) => (goal === 'slot' ? { ...n, loaded: run, shown: run, flying } : { ...n, flying })));
          // The real one has been drawn by now, in the very same place.
          requestAnimationFrame(() => requestAnimationFrame(() => copy.remove()));
          if (goal === 'slot') waitThenOpen.current();
        };
      };
      const lift = (run: string, cartridge: HTMLElement, box: DOMRect, goal: Goal, drawn = cartridge) => {
        const width = cartridge.offsetWidth;
        const copy = copyOf(cartridge, drawn);
        sky.append(copy);
        send(run, goal, poseAt(box, width), { copy, width, goal, playing: null });
      };
      const turnRound = (run: string, flight: Flight, goal: Goal) => {
        const from = poseOf(getComputedStyle(flight.copy).transform, flight.width);
        send(run, goal, from ?? poseAt(flight.copy.getBoundingClientRect(), flight.width), flight);
      };

      body.current?.getAnimations().forEach((a) => a.id === 'squash' && a.cancel());
      for (const [run, flight] of [...flights.current]) if (flight.goal === 'slot' && run !== id) turnRound(run, flight, 'bay');
      // The page is still as it was, so these are where the cartridges really stand.
      const inside = before.loaded && slot.current.querySelector<HTMLElement>('.cartridge');
      if (before.loaded && inside) lift(before.loaded, bayOf(before.loaded) ?? inside, inside.getBoundingClientRect(), 'bay', inside);
      const flight = flights.current.get(id);
      const waiting = bayOf(id);
      if (flight) turnRound(id, flight, 'slot');
      else if (waiting) lift(id, waiting, waiting.getBoundingClientRect(), 'slot');
      flushSync(() => setNow((n) => ({ picked: id, loaded: flights.current.has(id) ? null : id, shown: flights.current.has(id) ? n.shown : id, flying: [...flights.current.keys()] })));
      // On a phone the handheld can be above what's showing.
      if (thenOpen && place.top < 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [put],
  );

  return { slot, body, air, ...now, pick };
}
