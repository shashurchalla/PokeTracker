// The drawn places: caves, towns and so on, each a list of lines in space. Flat on the ground, around the middle, y up.

/** From one end to the other, and 1 for a highlight. */
export type Line = [number, number, number, number, number, number, 0 | 1];
type Mark = 0 | 1;
const TURN = Math.PI * 2;

export function ring(out: Line[], r: number, y: number, n: number, cx = 0, cz = 0, mark: Mark = 0) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TURN;
    const b = ((i + 1) / n) * TURN;
    out.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, cx + Math.cos(b) * r, y, cz + Math.sin(b) * r, mark]);
  }
}
export function cone(out: Line[], cx: number, cz: number, r: number, h: number, n: number, tiers: number, from = 0) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TURN;
    out.push([cx + Math.cos(a) * r, from, cz + Math.sin(a) * r, cx, from + h, cz, 0]);
  }
  for (let k = 0; k < tiers; k++) ring(out, r * (1 - k / tiers), from + (h * k) / tiers, n, cx, cz);
}
export function box(out: Line[], cx: number, cz: number, w: number, d: number, y: number, h: number) {
  const corners = [[-w, -d], [w, -d], [w, d], [-w, d]] as const;
  corners.forEach(([x, z], i) => {
    const [u, v] = corners[(i + 1) % 4]!;
    out.push([cx + x, y, cz + z, cx + u, y, cz + v, 0], [cx + x, y + h, cz + z, cx + u, y + h, cz + v, 0], [cx + x, y, cz + z, cx + x, y + h, cz + z, 0]);
  });
}
/** Rings of the given sizes and heights, joined up. */
export function turned(out: Line[], levels: readonly (readonly [number, number])[], n: number, cx = 0, cz = 0) {
  levels.forEach(([r, y], k) => {
    ring(out, r, y, n, cx, cz);
    const below = levels[k - 1];
    if (!below) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TURN;
      out.push([cx + Math.cos(a) * below[0], below[1], cz + Math.sin(a) * below[0], cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, 0]);
    }
  });
}
export function curve(out: Line[], steps: number, at: (part: number) => [number, number, number]) {
  for (let i = 0; i < steps; i++) out.push([...at(i / steps), ...at((i + 1) / steps), 1]);
}

const DRAW = {
  cave(out) {
    cone(out, -0.05, -0.1, 1, 1.25, 11, 5);
    cone(out, 0.85, 0.1, 0.45, 0.6, 8, 3);
    for (const k of [1, 0.8, 0.6]) curve(out, 10, (t) => [Math.cos(Math.PI * t) * 0.36 * k, Math.sin(Math.PI * t) * 0.62 * k, 0.86 - (1 - k) * 1.1]);
  },
  volcano(out) {
    turned(out, [[1.18, 0], [0.86, 0.24], [0.6, 0.54], [0.42, 0.86], [0.3, 1.16]], 20);
    ring(out, 0.3, 1.16, 20, 0, 0, 1);
    ring(out, 0.16, 0.98, 12, 0, 0, 1);
  },
  dome(out) {
    turned(out, Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * (Math.PI / 2)) * 0.95, Math.sin((i / 6) * (Math.PI / 2)) * 1.05] as const), 16);
    out.push([0, 1, 0, 0, 1.5, 0, 1]);
    ring(out, 0.12, 1.32, 8, 0, 0, 1);
    ring(out, 1.12, 0, 20, 0, 0, 1);
    for (const [x, z] of [[-1.15, 0.6], [1.15, 0.55]] as const) turned(out, [[0.24, 0], [0.2, 0.14], [0.1, 0.24]], 8, x, z);
  },
  peak(out) {
    cone(out, -0.1, 0, 0.82, 1.3, 9, 5);
    cone(out, 0.72, 0.35, 0.5, 0.74, 8, 4);
    cone(out, -0.78, 0.42, 0.46, 0.62, 7, 3);
    ring(out, 0.164, 1.04, 9, -0.1, 0, 1);
  },
  town(out) {
    for (const [x, z, w] of [[-0.62, 0.1, 0.3], [0.45, -0.35, 0.34], [0.4, 0.62, 0.26]] as const) {
      const d = w * 0.8;
      const wall = w * 1.1;
      const top = w * 1.9;
      const door = w * 0.6;
      box(out, x, z, w, d, 0, wall);
      out.push([x - w, top, z, x + w, top, z, 1]);
      for (const [a, b] of [[-w, -d], [-w, d], [w, -d], [w, d]] as const) out.push([x + a, wall, z + b, x + a, top, z, 1]);
      out.push([x - 0.06, 0, z + d, x - 0.06, door, z + d, 0], [x + 0.06, 0, z + d, x + 0.06, door, z + d, 0], [x - 0.06, door, z + d, x + 0.06, door, z + d, 0]);
    }
  },
  forest(out) {
    const trees = [[-0.8, -0.4], [-0.3, -0.75], [0.3, -0.5], [0.85, -0.3], [-0.55, 0.2], [0, 0], [0.5, 0.25], [-0.9, 0.65], [-0.15, 0.65], [0.35, 0.85], [0.95, 0.55]] as const;
    trees.forEach(([x, z], i) => {
      out.push([x, 0, z, x, 0.16, z, 1]);
      cone(out, x, z, 0.23, 0.62 + ((i * 37) % 5) * 0.11, 6, 3, 0.16);
    });
  },
  tower(out) {
    for (let i = 0; i < 6; i++) {
      const w = 0.46 - i * 0.055;
      box(out, 0, 0, w, w, i * 0.22, 0.17);
      box(out, 0, 0, w + 0.09, w + 0.09, i * 0.22 + 0.17, 0.05);
    }
    out.push([0, 1.32, 0, 0, 1.68, 0, 1]);
  },
  city(out) {
    const blocks = [[-0.75, -0.5, 0.6], [-0.25, -0.6, 1.15], [0.3, -0.55, 0.8], [0.8, -0.4, 0.45], [-0.8, 0.15, 0.95], [-0.25, 0.05, 0.55], [0.3, 0.1, 1.35], [0.82, 0.3, 0.75], [-0.5, 0.72, 0.4], [0.15, 0.75, 0.62]] as const;
    blocks.forEach(([x, z, h], i) => {
      box(out, x, z, 0.17, 0.17, 0, h);
      for (let y = 0.2; y < h - 0.08; y += 0.2) out.push([x - 0.17, y, z + 0.17, x + 0.17, y, z + 0.17, 0], [x + 0.17, y, z - 0.17, x + 0.17, y, z + 0.17, 0]);
      if (i === 6 || i === 1) out.push([x, h, z, x, h + 0.24, z, 1]);
    });
  },
  harbour(out) {
    const hull = [[-1.05, 0], [-0.8, 0.26], [0.75, 0.26], [1.2, 0], [0.75, -0.26], [-0.8, -0.26]] as const;
    hull.forEach(([x, z], i) => {
      const [u, v] = hull[(i + 1) % hull.length]!;
      out.push([x, 0.42, z, u, 0.42, v, 0], [x * 0.82, 0.08, z * 0.6, u * 0.82, 0.08, v * 0.6, 0], [x, 0.42, z, x * 0.82, 0.08, z * 0.6, 0]);
    });
    box(out, -0.05, 0, 0.58, 0.18, 0.42, 0.24);
    box(out, -0.1, 0, 0.38, 0.14, 0.66, 0.18);
    for (const x of [-0.32, 0.1]) {
      ring(out, 0.09, 0.84, 10, x, 0, 1);
      ring(out, 0.09, 1.24, 10, x, 0, 1);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TURN;
        out.push([x + Math.cos(a) * 0.09, 0.84, Math.sin(a) * 0.09, x + Math.cos(a) * 0.09, 1.24, Math.sin(a) * 0.09, 1]);
      }
    }
  },
  trophy(out) {
    turned(out, [[0.46, 0], [0.46, 0.14], [0.12, 0.24], [0.1, 0.52], [0.36, 0.68], [0.56, 0.98], [0.62, 1.4]], 16);
    ring(out, 0.62, 1.4, 16, 0, 0, 1);
    for (const side of [1, -1]) curve(out, 8, (t) => [side * (0.54 + Math.sin(Math.PI * t) * 0.34), 1.05 - Math.cos(Math.PI * t) * 0.26, 0]);
  },
} satisfies Record<string, (out: Line[]) => void>;

export type Place = keyof typeof DRAW;
export const PLACE_NAMES = Object.keys(DRAW) as Place[];

const made = new Map<Place, readonly Line[]>();
function linesOf(place: Place): readonly Line[] {
  let lines = made.get(place);
  if (!lines) {
    const out: Line[] = [];
    DRAW[place](out);
    made.set(place, (lines = out));
  }
  return lines;
}
export const SHAPES = Object.fromEntries(PLACE_NAMES.map((name) => [name, () => linesOf(name)])) as Record<Place, () => readonly Line[]>;

/** The widest and tallest it gets however it turns, so it can always be made to fit. */
const reach = new Map<Place, { wide: number; tall: number }>();
function reachOf(place: Place) {
  let size = reach.get(place);
  if (!size) {
    size = { wide: 0, tall: 0 };
    for (const [a, b, c, d, e, f] of linesOf(place)) {
      size.wide = Math.max(size.wide, Math.hypot(a, c), Math.hypot(d, f));
      size.tall = Math.max(size.tall, b, e);
    }
    reach.set(place, size);
  }
  return size;
}

const TILT = 0.45;
const UP = Math.cos(TILT);
const BACK = Math.sin(TILT);

/** The place seen from a little above, turned by `angle`, as x, y, x, y for each line. Always inside the frame. */
export function outline(place: Place, angle: number, width: number, height: number): { main: Float32Array; accent: Float32Array } {
  if (!(width > 0 && height > 0)) return { main: new Float32Array(), accent: new Float32Array() };
  const { wide, tall } = reachOf(place);
  const scale = Math.min((width * 0.94) / (wide * 2), (height * 0.94) / (tall * UP + wide * 2 * BACK));
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const middle = width / 2;
  // Halfway between the top of the tallest part and the near edge of the ground.
  const ground = height / 2 + (tall * UP * scale) / 2;
  const main: number[] = [];
  const accent: number[] = [];
  for (const [a, b, c, d, e, f, mark] of linesOf(place)) {
    (mark ? accent : main).push(
      middle + (a * cos - c * sin) * scale, ground - (b * UP - (a * sin + c * cos) * BACK) * scale,
      middle + (d * cos - f * sin) * scale, ground - (e * UP - (d * sin + f * cos) * BACK) * scale,
    );
  }
  return { main: Float32Array.from(main), accent: Float32Array.from(accent) };
}
