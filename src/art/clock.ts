// One clock for everything that moves on its own. It only runs while something is on screen, and the browser
// stops it when the tab is hidden.
type Draw = (seconds: number) => void;
interface Turn {
  draw: Draw;
  always: boolean;
  /** Seconds since it was last drawn. */
  owed: number;
}

/** In order of who has waited longest. */
const drawing = new Set<Turn>();
/** A little under a 30th of a second, so a screen of any speed settles on about 30 pictures a second. */
const APART = 30;
/** More than this at once makes phones stutter, so the rest wait for the next beat. */
const AT_ONCE = 3;
/** How long after the last scroll it starts again, in milliseconds. */
const REST = 140;
let frame = 0;
let last = 0;
let scrolled = false;
let restUntil = 0;
let hushUntil = 0;
let beat = 0;
const onScroll = () => {
  scrolled = true;
};

function tick(now: number) {
  frame = requestAnimationFrame(tick);
  if (last && now - last < APART) return;
  // After a pause, carry on from where it was.
  const seconds = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
  last = now;
  // Scrolling smoothly matters more than turning, and nobody sees a small place stand still as it goes by.
  if (scrolled) restUntil = now + REST;
  scrolled = false;
  if (now < restUntil) return;
  let left = AT_ONCE;
  beat++;
  for (const turn of [...drawing]) {
    if (!drawing.has(turn)) continue;
    if (now < hushUntil && !(turn.always && beat % 2)) {
      if (turn.always) turn.owed += seconds;
      continue;
    }
    turn.owed += seconds;
    if (!turn.always && left-- <= 0) continue;
    drawing.delete(turn);
    drawing.add(turn);
    const { owed } = turn;
    turn.owed = 0;
    try {
      turn.draw(owed);
    } catch {
      // One picture that can't be drawn is only decoration, and the rest carry on.
    }
  }
}

/** Leaves the browser free for something that has to move smoothly: for this many milliseconds, what's `always` drawn is drawn half as often and the rest hold still. */
export const hush = (time: number): void => {
  hushUntil = performance.now() + time;
};

/** Calls `draw` with the seconds since it was last called. When there are many they take turns, except those that are `always` drawn. Returns how to stop. */
export function onTick(draw: Draw, always = false): () => void {
  const turn: Turn = { draw, always, owed: 0 };
  drawing.add(turn);
  if (!frame) {
    frame = requestAnimationFrame(tick);
    globalThis.addEventListener?.('scroll', onScroll, { passive: true, capture: true });
  }
  return () => {
    drawing.delete(turn);
    if (drawing.size > 0 || !frame) return;
    cancelAnimationFrame(frame);
    globalThis.removeEventListener?.('scroll', onScroll, { capture: true });
    frame = 0;
    last = restUntil = 0;
    scrolled = false;
  };
}
