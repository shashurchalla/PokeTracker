// Smooth lines for coasts and hills, from a few points each.
import type { Spot } from './atlas';

const TURN = Math.PI * 2;

/** A closed line that curves through every point. */
export function smooth(points: readonly Spot[], steps = 6): Spot[] {
  const n = points.length;
  return points.flatMap((_, i) => {
    const [a, b, c, d] = [points[(i + n - 1) % n]!, points[i]!, points[(i + 1) % n]!, points[(i + 2) % n]!];
    return Array.from({ length: steps }, (_, k): Spot => {
      const t = k / steps;
      const at = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      return [at(0), at(1)];
    });
  });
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
