import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { arrive, copyOf, drop, eject, squash, TIMES } from './flight';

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
  /** The run whose cartridge is in the air. */
  away: string | null;
}

/** The handheld's slot. `ids` are the player's runs, newest first. `open` goes into one. */
export function useSlot(ids: string[] | null, open: (id: string) => void) {
  const slot = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Now>({ picked: null, loaded: null, shown: null, away: null });
  /** Goes up with every pick, so an older flight knows to stop. */
  const turn = useRef(0);
  const tidy = useRef(() => {});
  const latest = useRef({ now, open });
  latest.current = { now, open };

  const put = useCallback((id: string | null) => {
    turn.current++;
    tidy.current();
    if (id) lastIn = id;
    setNow({ picked: id, loaded: id, shown: id, away: null });
  }, []);

  // Something is always in the slot, unless there are no runs.
  const { picked } = now;
  const missing = ids !== null && (picked === null || !ids.includes(picked));
  useLayoutEffect(() => {
    if (!missing || (ids!.length === 0 && picked === null)) return;
    put(ids!.find((id) => id === lastIn) ?? ids![0] ?? null);
  }, [missing, ids, picked, put]);

  useEffect(
    () => () => {
      turn.current++;
      tidy.current();
    },
    [],
  );

  const pick = useCallback(async (id: string, thenOpen: boolean) => {
    const { now: before, open: go } = latest.current;
    if (id === before.picked) {
      if (thenOpen) go(id);
      return;
    }
    const me = ++turn.current;
    tidy.current();
    lastIn = id;
    if (isCalm() || !slot.current) {
      setNow({ picked: id, loaded: id, shown: id, away: null });
      if (thenOpen) go(id);
      return;
    }
    const playing = new Set<Animation>();
    let copy: HTMLElement | null = null;
    let timer = 0;
    /** Doing anything else before it opens means they've changed their mind. */
    let stay = !thenOpen;
    const changeMind = () => {
      stay = true;
      clearTimeout(timer);
    };
    const stopListening = () => {
      window.removeEventListener('pointerdown', changeMind, true);
      window.removeEventListener('keydown', changeMind, true);
    };
    window.addEventListener('pointerdown', changeMind, true);
    window.addEventListener('keydown', changeMind, true);
    tidy.current = () => {
      copy?.remove();
      clearTimeout(timer);
      stopListening();
      playing.forEach((a) => a.cancel());
      tidy.current = () => {};
    };
    /** Plays one step. False when another pick has taken over. */
    const play = async (part: Element | null | undefined, steps: Keyframe[], duration: number, more: KeyframeAnimationOptions = {}) => {
      if (part) {
        const animation = part.animate(steps, { duration, easing: 'ease-out', ...more });
        playing.add(animation);
        await animation.finished.catch(() => {});
        playing.delete(animation);
      }
      return me === turn.current;
    };

    // The page is still as it was, so this is where the cartridge really stands.
    const cartridge = document.querySelector<HTMLElement>(`[data-run="${CSS.escape(id)}"] .cartridge`);
    const from = cartridge?.getBoundingClientRect();
    const place = slot.current.getBoundingClientRect();
    // On a phone the handheld can be above what's showing. The cartridge flies up as the page does.
    const lift = thenOpen && place.top < 0 ? window.scrollY : 0;
    const to = { left: place.left, top: place.top + lift, width: place.width, height: 0 };
    copy = cartridge && from ? copyOf(cartridge, to) : null;
    setNow((n) => ({ ...n, picked: id, away: copy ? id : null }));
    if (copy && from) {
      document.body.append(copy);
      to.height = copy.offsetHeight;
      copy.style.transform = String(arrive(from, to, place.height)[0]!.transform);
    }
    if (lift) window.scrollTo({ top: 0, behavior: 'smooth' });

    if (!(await play(slot.current.firstElementChild, eject(), TIMES.eject, { fill: 'forwards' }))) return;
    flushSync(() => setNow((n) => ({ ...n, loaded: null })));
    if (copy && from && !(await play(copy, arrive(from, to, place.height), TIMES.arrive, { easing: 'linear', fill: 'forwards' }))) return;
    flushSync(() => setNow((n) => ({ ...n, loaded: id, away: null })));
    copy?.remove();
    if (!(await play(slot.current?.firstElementChild, drop(), TIMES.drop))) return;
    void play(body.current, squash(), TIMES.squash);
    setNow((n) => ({ ...n, shown: id }));
    if (stay) return stopListening();
    // The player sees the place appear, then goes in.
    timer = window.setTimeout(() => {
      stopListening();
      if (me === turn.current && !stay) latest.current.open(id);
    }, TIMES.wait);
  }, []);

  return { slot, body, ...now, pick };
}
