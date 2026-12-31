// Smooth lines for coasts and hills, from a few points each.
import type { Spot } from './atlas';

const TURN = Math.PI * 2;

/** A corner much further away than the stretch being drawn is pulled in, so a long straight edge doesn't make the curve swing out. */
function near(a: Spot, b: Spot, length: number): Spot {
  const k = Math.min(1, (1.6 * length) / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1));
  return [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k];
}

/** A line that curves through every point, closed or with two ends. */
export function smooth(points: readonly Spot[], steps = 4, closed = true): Spot[] {
  const n = points.length;
  const at = (i: number) => points[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]!;
  const line = Array.from({ length: closed ? n : n - 1 }, (_, i) => {
    const [b, c] = [at(i), at(i + 1)];
    const length = Math.hypot(b[0] - c[0], b[1] - c[1]);
    const [a, d] = [near(at(i - 1), b, length), near(at(i + 2), c, length)];
    return Array.from({ length: steps }, (_, k): Spot => {
      const t = k / steps;
      const on = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      return [on(0), on(1)];
    });
  }).flat();
  return closed || n === 0 ? line : [...line, points[n - 1]!];
}

/** A line whose corners are rounded off, by at most this much. */
export function rounded(points: readonly Spot[], most = 0.26): Spot[] {
  return points.flatMap((b, i): Spot[] => {
    const [a, c] = [points[i - 1], points[i + 1]];
    if (!a || !c) return [b];
    const [before, after] = [Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, Math.hypot(c[0] - b[0], c[1] - b[1]) || 1];
    const r = Math.min(most, before / 2, after / 2);
    const from: Spot = [b[0] + ((a[0] - b[0]) * r) / before, b[1] + ((a[1] - b[1]) * r) / before];
    const to: Spot = [b[0] + ((c[0] - b[0]) * r) / after, b[1] + ((c[1] - b[1]) * r) / after];
    return Array.from({ length: 6 }, (_, k): Spot => {
      const t = k / 5;
      const on = (q: 0 | 1) => (1 - t) ** 2 * from[q] + 2 * t * (1 - t) * b[q] + t * t * to[q];
      return [on(0), on(1)];
    });
  });
}

/** Whether a point is inside a closed line. */
export function inside([x, y]: Spot, shape: readonly Spot[]): boolean {
  let within = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [[a, b], [c, d]] = [shape[i]!, shape[j]!];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) within = !within;
  }
  return within;
}

/** A round shape with an uneven edge. `odd` makes each one its own. */
export function blob(x: number, y: number, wide: number, tall: number, odd: number, steps = 28): Spot[] {
  return Array.from({ length: steps }, (_, i): Spot => {
    const a = (i / steps) * TURN;
    const m = 1 + 0.1 * Math.sin(a * 3 + odd) + 0.06 * Math.sin(a * 5 + odd * 2);
    return [x + Math.cos(a) * wide * m, y + Math.sin(a) * tall * m];
  });
}

/** The rings a map draws a hill with. */
export const hill = (x: number, y: number, wide: number, tall: number, odd: number): Spot[][] => [1, 0.72, 0.46, 0.22].map((k) => blob(x, y, wide * k, tall * k, odd));
