// The landmarks a region has: the places, and more that only maps need. Each is a list of lines in space.
import { box, cone, curve, PLACE_NAMES, ring, SHAPES, turned } from '../art/places';
import type { Line, Place } from '../art/places';

const TURN = Math.PI * 2;
type Point = [number, number, number];
const from = (out: Line[], a: Point, b: Point, mark: 0 | 1 = 0) => out.push([...a, ...b, mark]);

const DRAW = {
  snowpeak(out) {
    for (const [x, z, r, h, n, tiers] of [[-0.1, 0, 0.82, 1.45, 9, 5], [0.72, 0.35, 0.5, 0.84, 8, 4], [-0.78, 0.42, 0.46, 0.7, 7, 3]] as const) {
      cone(out, x, z, r, h, n, tiers);
      // The edge of the snow
      curve(out, n * 2, (t) => {
        const k = Math.round(t * n * 2) % 2 ? 0.52 : 0.7;
        return [x + Math.cos(t * TURN) * r * (1 - k), h * k, z + Math.sin(t * TURN) * r * (1 - k)];
      });
    }
  },
  snowtown(out) {
    out.push(...SHAPES.town());
  },
  crater(out) {
    const rim = (i: number) => 0.3 + 0.1 * Math.sin(i * 2.3) + 0.06 * Math.sin(i * 5.1);
    const at = (t: number, k: number, y: number): Point => [Math.cos(t) * 1.02 * k, y, Math.sin(t) * 0.74 * k];
    for (let i = 0; i < 40; i++) {
      const [a, b] = [(i / 40) * TURN, ((i + 1) / 40) * TURN];
      from(out, at(a, 1.1, 0), at(b, 1.1, 0));
      from(out, at(a, 1, rim(i)), at(b, 1, rim((i + 1) % 40)), 1);
      from(out, at(a, 1.1, 0), at(a, 1, rim(i)));
      from(out, at(a, 1, rim(i)), at(a, 0.84, 0.02));
      from(out, at(a, 0.84, 0.02), at(b, 0.84, 0.02));
    }
    for (let i = 0; i < 80; i++) from(out, at((i / 80) * TURN * 3, (0.76 * i) / 80, 0), at(((i + 1) / 80) * TURN * 3, (0.76 * (i + 1)) / 80, 0));
  },
  stadium(out) {
    turned(out, [[1, 0], [1.05, 0.32]], 20);
    turned(out, [[0.62, 0.1], [1.05, 0.32]], 20);
    ring(out, 1.05, 0.4, 20, 0, 0, 1);
    ring(out, 0.5, 0.08, 16, 0, 0, 1);
  },
  stones(out) {
    for (let i = 0; i < 8; i++) box(out, Math.cos((i / 8) * TURN) * 0.85, Math.sin((i / 8) * TURN) * 0.85, 0.11, 0.09, 0, 0.42 + ((i * 5) % 3) * 0.16);
    const middle: Line[] = [];
    box(middle, 0, 0, 0.2, 0.14, 0, 0.8);
    out.push(...middle.map((l): Line => [l[0], l[1], l[2], l[3], l[4], l[5], 1]));
  },
  dunes(out) {
    for (const [x, z, w, h] of [[-0.7, -0.4, 0.8, 0.34], [0.35, -0.55, 0.9, 0.42], [-0.25, 0.3, 1, 0.46], [0.8, 0.4, 0.7, 0.32]] as const) {
      const at = (t: number): Point => [x + (t - 0.5) * 2 * w * 0.7, Math.max(0, Math.sin(t * Math.PI)) ** 1.4 * h, z + Math.sin(t * Math.PI) * 0.22];
      curve(out, 14, at);
      for (let i = 2; i < 14; i += 2) {
        const top = at(i / 14);
        from(out, top, [top[0] - 0.1, 0, z + 0.5]);
      }
    }
  },
  fort(out) {
    box(out, 0, 0, 1, 0.7, 0, 0.5);
    box(out, 0, 0, 0.86, 0.56, 0, 0.5);
    const towers: Line[] = [];
    for (const [x, z] of [[-1, -0.7], [1, -0.7], [1, 0.7], [-1, 0.7]] as const) box(towers, x, z, 0.13, 0.13, 0, 0.72);
    out.push(...towers.map((l): Line => [l[0], l[1], l[2], l[3], l[4], l[5], 1]));
    for (const [x, z] of [[-0.4, -0.15], [0.35, 0.1], [-0.1, 0.3]] as const) box(out, x, z, 0.15, 0.11, 0, 0.24);
  },
  station(out) {
    turned(out, [[1.05, 0], [0.95, 0.22]], 8);
    turned(out, [[0.62, 0.22], [0.55, 0.6], [0.3, 0.82]], 12);
    ring(out, 0.3, 0.82, 12, 0, 0, 1);
    from(out, [0, 0.82, 0], [0, 1.3, 0], 1);
  },
  mesa(out) {
    turned(out, [[1, 0], [0.92, 0.42], [0.74, 0.46], [0.66, 0.84]], 14);
    ring(out, 0.66, 0.84, 14, 0, 0, 1);
    ring(out, 0.92, 0.42, 14, 0, 0, 1);
    ring(out, 0.36, 0.84, 10);
  },
  bridge(out) {
    for (const z of [-0.14, 0.14]) {
      from(out, [-1.4, 0.3, z], [1.4, 0.3, z]);
      for (const x of [-0.7, 0.7]) from(out, [x, 0, z], [x, 1, z], 1);
      const cable = (x: number) => (Math.abs(x) < 0.7 ? 0.38 + 0.62 * (x / 0.7) ** 2 : 1 - Math.abs(x) + 0.7);
      curve(out, 24, (t) => [-1.4 + t * 2.8, cable(-1.4 + t * 2.8), z]);
      for (let i = 0; i <= 24; i++) from(out, [-1.4 + (i / 24) * 2.8, 0.3, z], [-1.4 + (i / 24) * 2.8, cable(-1.4 + (i / 24) * 2.8), z]);
    }
    for (let i = 0; i <= 14; i++) from(out, [-1.4 + i * 0.2, 0.3, -0.14], [-1.4 + i * 0.2, 0.3, 0.14]);
  },
  spire(out) {
    const levels = [[0.62, 0], [0.34, 0.35], [0.2, 0.8], [0.1, 1.4], [0.05, 2]] as const;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    levels.forEach(([r, y], k) => {
      const below = levels[k - 1];
      corners.forEach(([a, b], i) => {
        const [c, d] = corners[(i + 1) % 4]!;
        from(out, [a * r, y, b * r], [c * r, y, d * r], k % 2 ? 1 : 0);
        if (!below) return;
        from(out, [a * below[0], below[1], b * below[0]], [a * r, y, b * r]);
        from(out, [a * below[0], below[1], b * below[0]], [c * r, y, d * r]);
      });
    });
    from(out, [0, 2, 0], [0, 2.4, 0], 1);
  },
  wheel(out) {
    const y = 0.95;
    for (const z of [-0.1, 0.1]) {
      for (let i = 0; i < 18; i++) {
        const [a, b] = [(i / 18) * TURN, ((i + 1) / 18) * TURN];
        const edge: Point = [Math.cos(a) * 0.8, y + Math.sin(a) * 0.8, z];
        from(out, edge, [Math.cos(b) * 0.8, y + Math.sin(b) * 0.8, z]);
        if (i % 3 === 0) from(out, [0, y, z], edge, 1);
      }
      from(out, [0, y, z], [-0.5, 0, z * 3]);
      from(out, [0, y, z], [0.5, 0, z * 3]);
    }
  },
} satisfies Record<string, (out: Line[]) => void>;

export type MarkKind = Place | keyof typeof DRAW;
const made = new Map<string, readonly Line[]>();
const linesOf = (kind: keyof typeof DRAW): readonly Line[] => {
  if (!made.has(kind)) {
    const out: Line[] = [];
    DRAW[kind](out);
    made.set(kind, out);
  }
  return made.get(kind)!;
};
export const MARK_KINDS = [...PLACE_NAMES, ...Object.keys(DRAW)] as MarkKind[];
export const MARK_SHAPES = { ...SHAPES, ...Object.fromEntries((Object.keys(DRAW) as (keyof typeof DRAW)[]).map((kind) => [kind, () => linesOf(kind)])) } as Record<MarkKind, () => readonly Line[]>;

/** Which of the page's colors each has. */
export const MARK_COLORS: Record<MarkKind, string> = {
  volcano: '--mark-fire', mesa: '--mark-fire', peak: '--mark-rock', cave: '--mark-rock', stones: '--mark-rock', forest: '--mark-green', city: '--glow', trophy: '--glow',
  harbour: '--mark-boat', stadium: '--mark-boat', wheel: '--mark-boat', town: '--mark-home', dunes: '--mark-home', tower: '--mark-tower', dome: '--mark-tower', crater: '--mark-tower', spire: '--mark-tower',
  snowpeak: '--mark-snow', snowtown: '--mark-snow', station: '--mark-snow', fort: '--mark-fort', bridge: '--paper',
};
/** Everything else turns on the spot. */
export const STILL: ReadonlySet<MarkKind> = new Set<MarkKind>(['bridge', 'dunes', 'crater']);
