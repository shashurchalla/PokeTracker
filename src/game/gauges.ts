// The sums behind the charts, bars and dials.

export interface Step {
  x: number;
  y: number;
  leader: string;
  cap: number;
  /** Whether its number fits without running into another. */
  named: boolean;
}

export interface Climb {
  steps: Step[];
  /** The line that goes through them, for an SVG path. */
  path: string;
  lines: { level: number; y: number }[];
  left: number;
  right: number;
  /** Where the highest level is, or null when there isn't one. */
  highestY: number | null;
  words: string;
}

/** Room for the numbers at the side, over the top step and under the bottom one. */
const [LEFT, RIGHT, TOP, BOTTOM] = [44, 14, 36, 28];
/** Closer than this, two numbers run into each other. */
const APART = 24;
const round = (n: number) => Math.round(n * 10) / 10;

/** The level caps of a game as steps going up. `next` is the gym that's up next, which always has its number. */
export function climb(gyms: readonly { leader: string; cap: number }[], highest: number | null, width: number, height: number, next = -1): Climb {
  const [first, last] = [gyms[0], gyms.at(-1)];
  const right = width - RIGHT;
  if (!first || !last) return { steps: [], path: '', lines: [], left: LEFT, right, highestY: null, words: '' };
  const levels = [...gyms.map((g) => g.cap), ...(highest === null ? [] : [highest])];
  let [low, high] = [Math.min(...levels), Math.max(...levels)];
  if (high - low < 10) [low, high] = [low - 5, high + 5];
  const y = (level: number) => round(height - BOTTOM - ((level - low) / (high - low)) * (height - BOTTOM - TOP));
  const wide = (right - LEFT) / gyms.length;

  const x = (i: number) => round(LEFT + wide * (i + 0.5));
  const named = new Set<number>();
  // The ones that matter most choose first.
  for (const i of [next, gyms.length - 1, ...gyms.keys()]) {
    if (i >= 0 && (i === next || [...named].every((n) => Math.abs(n - i) * wide >= APART))) named.add(i);
  }
  // The last one gives way to nothing but the next.
  const steps = gyms.map((g, i): Step => ({ x: x(i), y: y(g.cap), leader: g.leader, cap: g.cap, named: named.has(i) }));
  const path = `M${LEFT} ${steps[0]!.y}` + steps.map((s, i) => `${i ? `V${s.y}` : ''}H${round(LEFT + wide * (i + 1))}`).join('');

  const every = [5, 10, 20, 25, 50].find((n) => (high - low) / n <= 5) ?? 50;
  const lines = [];
  for (let level = Math.ceil(Math.max(low, 1) / every) * every; level <= high; level += every) lines.push({ level, y: y(level) });

  const said = gyms.length === 1 ? `The level cap at ${first.leader} is ${first.cap}.` : `Level caps go from ${first.cap} at ${first.leader} to ${last.cap} at ${last.leader}.`;
  return { steps, path, lines, left: LEFT, right, highestY: highest === null ? null : y(highest), words: highest === null ? said : `${said} The highest level is ${highest}.` };
}

/** The digits of a number on dials, always at least two. Zeros in front are dim. */
export function dial(value: number): { digit: string; dim: boolean }[] {
  const text = String(value).padStart(2, '0');
  const starts = text.search(/[1-9]|.$/);
  return Array.from(text, (digit, i) => ({ digit, dim: i < starts }));
}

/** Past this many, blocks are too thin to tell apart. */
export const MOST_BLOCKS = 12;
/** Whether every single thing gets a block of its own. */
export const oneEach = (most: number) => most <= MOST_BLOCKS;
