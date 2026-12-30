// How a cartridge moves between its bay and the handheld: one curve all the way, so it never stops on the way there.

/** Where a cartridge is on the page: the middle of its top edge, how far it leans, and how big it is. */
export interface Pose {
  x: number;
  y: number;
  /** In degrees. */
  turn: number;
  size: number;
}
export type Goal = 'slot' | 'bay';

/** When it hits the bottom of the slot, as a part of the flight. */
export const TOUCH = 0.93;
/** How long the screen shows a run's place before it opens, in milliseconds. */
export const WAIT = 1150;
const FRAMES = 56;
/** How far over the slot it goes before it drops, and how much too deep it goes. */
const HANG = 46;
const DEEP = 6;
const LEAN = 7;

const number = (n: number, instead = 0) => (Number.isFinite(n) ? n : instead);
const clean = (p: Pose): Pose => ({ x: number(p.x), y: number(p.y), turn: number(p.turn), size: number(p.size, 1) });
const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** Starts and ends at rest, with no sudden change in between. */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const between = (a: number, b: number, t: number) => a + (b - a) * t;

/** Longer flights take longer, but not by much. */
export const lasts = (from: Pose, to: Pose): number => Math.round(Math.min(820, 560 + number(Math.hypot(from.x - to.x, from.y - to.y)) * 0.2));

function height(t: number, goal: Goal): number {
  if (goal === 'bay') return -HANG * ease(part(t, 0, 0.26)) * (1 - ease(part(t, 0.24, 0.9)));
  const fall = part(t, 0.72, TOUCH);
  const sink = t <= TOUCH ? fall * fall * (HANG + DEEP) : HANG + DEEP * (1 - ease(part(t, TOUCH, 1)));
  return sink - HANG * ease(part(t, 0, 0.6));
}

/** Everywhere it is on the way, evenly spaced in time. */
export function path(start: Pose, end: Pose, goal: Goal): Pose[] {
  const [from, to] = [clean(start), clean(end)];
  const way = Math.sign(to.x - from.x) * Math.min(1, Math.abs(to.x - from.x) / 200);
  return Array.from({ length: FRAMES + 1 }, (_, i) => {
    if (i === 0) return from;
    if (i === FRAMES) return to;
    const t = i / FRAMES;
    const [across, up] = goal === 'slot' ? [ease(part(t, 0, 0.82)), ease(part(t, 0, 0.74))] : [ease(part(t, 0.06, 1)), ease(part(t, 0.1, 1))];
    return {
      x: between(from.x, to.x, across),
      y: between(from.y, to.y, up) + height(t, goal),
      turn: between(from.turn, to.turn, across) + way * LEAN * Math.sin(Math.PI * across) ** 2,
      size: between(from.size, to.size, across),
    };
  });
}

/** `width` is how wide the cartridge is before it's made bigger or smaller. It turns around the middle of its top edge. */
export const asTransform = ({ x, y, turn, size }: Pose, width: number): string => `translate(${x - width / 2}px, ${y}px) rotate(${turn}deg) scale(${size})`;

/** Reads a pose back from what the browser says is on the page. */
export function poseOf(matrix: string, width: number): Pose | null {
  const [a, b, , , x, y, ...more] = (/^matrix\(([^)]*)\)$/.exec(matrix)?.[1] ?? '').split(',').map(Number);
  if (y === undefined || more.length > 0 || ![a, b, x, y].every(Number.isFinite)) return null;
  return { x: x! + width / 2, y, turn: (Math.atan2(b!, a!) * 180) / Math.PI, size: Math.hypot(a!, b!) };
}

export const squash = (): Keyframe[] => [
  { transform: 'none' },
  { transform: 'scale(1.022, .968)', offset: 0.22 },
  { transform: 'scale(.993, 1.01)', offset: 0.55 },
  { transform: 'none' },
];

/** A copy of a cartridge that only the eye can use. `drawn` is where its picture is copied from. */
export function copyOf(cartridge: HTMLElement, drawn = cartridge): HTMLElement {
  const copy = document.createElement('div');
  copy.className = 'flying';
  copy.append(cartridge.cloneNode(true));
  for (const one of copy.querySelectorAll('[id]')) one.removeAttribute('id');
  // A copied drawing starts empty.
  const drawings = drawn.querySelectorAll('canvas');
  copy.querySelectorAll('canvas').forEach((canvas, i) => {
    const drawing = drawings[i];
    if (!drawing?.width || !drawing.height) return;
    [canvas.width, canvas.height] = [drawing.width, drawing.height];
    canvas.getContext('2d')?.drawImage(drawing, 0, 0);
  });
  Object.assign(copy.style, { width: `${cartridge.offsetWidth}px`, height: `${cartridge.offsetHeight}px` });
  return copy;
}
