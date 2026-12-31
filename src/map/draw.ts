// Draws the map: the ground, and over that everything that moves: the radar, the landmarks, the way travelled, the stops and the players.
import { SHAPES } from '../art/places';
import type { Line, Place } from '../art/places';
import type { MapLayer } from '../data/store';
import type { Atlas, Mark, Spot } from './atlas';
import { CLOSE_TILT, project, TILT, unproject } from './camera';
import type { Camera } from './camera';
import { MARK_COLORS, MARK_KINDS, MARK_SHAPES, STILL } from './marks';
import type { MarkKind } from './marks';
import { along, reached } from './trip';
import type { Trip } from './trip';

const TURN = Math.PI * 2;

/** The colors come from the page's own variables, so every mode has its own. */
export function inksOf(element: Element) {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    places: Object.fromEntries((Object.keys(SHAPES) as Place[]).map((place) => [place, read(`--place-${place}`)])) as Record<Place, string>,
    marks: Object.fromEntries(MARK_KINDS.map((kind) => [kind, read(MARK_COLORS[kind])])) as Record<MarkKind, string>,
    sea: read('--run'), land: read('--land'), grid: read('--grid'), scan: read('--scan'), glow: read('--glow'), paper: read('--paper'), hot: read('--route'),
    amber: read('--amber'), accent: read('--line-amber'), tube: read('--tube'), ink: read('--ink'), red: read('--beam-red'), blue: read('--beam-blue'), glows: read('color-scheme') !== 'light',
    tags: Array.from({ length: 10 }, (_, i) => read(`--player-${i + 1}-tag`)),
  };
}
export type Inks = ReturnType<typeof inksOf>;
export type Hidden = ReadonlySet<MapLayer>;

/** The canvas is larger than the part nothing else covers, which is what the camera looks at. */
export interface View {
  cam: Camera;
  /** The part that's free. */
  width: number;
  height: number;
  left: number;
  top: number;
  /** The whole canvas. */
  wide: number;
  tall: number;
}
type At = (x: number, high: number, y: number) => [number, number, number];

/** Where a point on the map is on the canvas. */
export function onCanvas({ cam, width, height, left, top }: View): At {
  const at = project(cam, width, height);
  return (x, high, y) => {
    const [sx, sy, size] = at(x, high, y);
    return [left + sx, top + sy, size];
  };
}

function stroke(pen: CanvasRenderingContext2D, path: Path2D, color: string, thick: number, clear = 1) {
  pen.strokeStyle = color;
  pen.lineWidth = thick;
  pen.globalAlpha = clear;
  pen.stroke(path);
}
function fill(pen: CanvasRenderingContext2D, path: Path2D, color: string, clear = 1) {
  pen.fillStyle = color;
  pen.globalAlpha = clear;
  pen.fill(path);
}
function follow(path: Path2D, at: At, points: readonly Spot[], closed = false, high = 0) {
  points.forEach(([x, y], i) => {
    const [sx, sy] = at(x, high, y);
    if (i) path.lineTo(sx, sy);
    else path.moveTo(sx, sy);
  });
  if (closed) path.closePath();
}
/** A circle on the map, lying flat or leaning. */
const circle = (x: number, y: number, r: number, steps = 48): Spot[] => Array.from({ length: steps }, (_, i) => [x + Math.cos((i / steps) * TURN) * r, y + Math.sin((i / steps) * TURN) * r]);
const oval = (x: number, y: number, k: number) => {
  const path = new Path2D();
  path.ellipse(x, y, k, k * 0.82, 0, 0, TURN);
  return path;
};

const zoomOf = (cam: Camera) => cam.scale / 80;
const roadWidth = (cam: Camera) => Math.max(5, Math.min(12, 7 * zoomOf(cam)));
const middleOf = ({ edge }: Atlas): Spot => [(edge.left + edge.right) / 2, (edge.top + edge.bottom) / 2];

// ---- The ground

let water: { of: string; canvas: HTMLCanvasElement } | null = null;
/** The water with faint lines across it, ready made. */
function waterOf(ink: Inks, width: number, height: number): HTMLCanvasElement {
  const of = [ink.sea, ink.scan, width, height].join();
  if (water?.of === of) return water.canvas;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const pen = canvas.getContext('2d', { alpha: false })!;
  pen.fillStyle = ink.sea;
  pen.fillRect(0, 0, width, height);
  pen.fillStyle = ink.scan;
  const thick = 2 * Math.max(1, Math.round(devicePixelRatio || 1));
  for (let y = thick; y < height; y += thick * 2) pen.fillRect(0, y, width, thick);
  water = { of, canvas };
  return canvas;
}

function drawCompass(pen: CanvasRenderingContext2D, [x, y]: readonly number[], size: number, turn: number, ink: Inks) {
  const ring = new Path2D();
  ring.ellipse(x!, y!, size * 0.72, size * 0.58, 0, 0, TURN);
  stroke(pen, ring, ink.paper, 2);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TURN + turn;
    const long = size * (i % 2 ? 0.62 : 1.15);
    for (const side of [1, -1]) {
      const half = new Path2D();
      half.moveTo(x!, y!);
      half.lineTo(x! + Math.sin(t) * long, y! - Math.cos(t) * long * 0.81);
      half.lineTo(x! + Math.sin(t + side * 0.5) * size * 0.27, y! - Math.cos(t + side * 0.5) * size * 0.27 * 0.81);
      half.closePath();
      fill(pen, half, side > 0 ? (i ? ink.paper : ink.hot) : ink.land);
      stroke(pen, half, ink.paper, 0.8);
    }
  }
}

/** The satellites go round the region, high above it. */
const ORBITS = [[1.05, 0.12, 0], [1.2, -0.16, 2.4]] as const;
function orbitOf(atlas: Atlas, i: 0 | 1, at: At) {
  const [x, y] = middleOf(atlas);
  const { left, right, top, bottom } = atlas.edge;
  const r = Math.min(right - left, (bottom - top) * 1.5) * 0.56 * ORBITS[i][0];
  return (a: number) => at(x + Math.cos(a) * r, 1.1 + Math.sin(a + i * 2.2) * 0.75, y + Math.sin(a) * r);
}

export function drawGround(pen: CanvasRenderingContext2D, atlas: Atlas, view: View, ink: Inks, off: Hidden) {
  const { cam, wide, tall } = view;
  const at = onCanvas(view);
  const soft = Math.min(1.4, zoomOf(cam));
  const pathOf = (lines: readonly (readonly Spot[])[], closed: boolean) => {
    const path = new Path2D();
    for (const points of lines) follow(path, at, points, closed);
    return path;
  };
  /** The two outer beams of the tube are a little apart from the middle one. */
  const fringe = (path: Path2D, thick: number) => {
    for (const [color, x] of [[ink.red, -1.8], [ink.blue, 1.8]] as const) {
      pen.translate(x, 0);
      stroke(pen, path, color, thick, ink.glows ? 0.5 : 0.3);
      pen.translate(-x, 0);
    }
  };
  pen.lineCap = pen.lineJoin = 'round';
  pen.globalAlpha = 1;
  pen.drawImage(waterOf(ink, pen.canvas.width, pen.canvas.height), 0, 0, wide, tall);

  if (!off.has('terrain')) {
    // Only the squares that can be seen
    const corners = [[0, 0], [wide, 0], [wide, tall], [0, tall]].map(([x, y]) => unproject(cam, view.width, view.height, x! - view.left, y! - view.top));
    const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])];
    const [west, east, north, south] = [Math.floor(Math.max(Math.min(...xs), cam.x - 40)), Math.ceil(Math.min(Math.max(...xs), cam.x + 40)), Math.floor(Math.max(Math.min(...ys), cam.y - 40)), Math.ceil(Math.min(Math.max(...ys), cam.y + 40))];
    const grid = new Path2D();
    for (let x = west; x <= east; x++) follow(grid, at, [[x, north], [x, south]]);
    for (let y = north; y <= south; y++) follow(grid, at, [[west, y], [east, y]]);
    stroke(pen, grid, ink.grid, 1);
  }

  const land = pathOf(atlas.land, true);
  stroke(pen, land, ink.glow, 30 * soft, 0.09);
  stroke(pen, land, ink.glow, 16 * soft, 0.15);
  // It's a slab, and its lower edge shows below the coast.
  pen.translate(0, 9 * soft);
  fill(pen, land, ink.sea);
  stroke(pen, land, ink.glow, 1.2, 0.45);
  pen.translate(0, -9 * soft);
  fill(pen, land, ink.land);
  if (ink.glows) fill(pen, land, ink.glow, 0.06);
  fringe(land, 2.4);
  stroke(pen, land, ink.glow, 2.4);
  if (atlas.lakes.length > 0) {
    const lakes = pathOf(atlas.lakes, true);
    fill(pen, lakes, ink.sea);
    stroke(pen, lakes, ink.glow, 1.7);
    const isles = pathOf(atlas.isles, true);
    fill(pen, isles, ink.land);
    stroke(pen, isles, ink.glow, 1.4);
  }
  if (atlas.rivers.length > 0) {
    const rivers = pathOf(atlas.rivers, false);
    stroke(pen, rivers, ink.glow, Math.max(3, 5.4 * zoomOf(cam)), 0.34);
    stroke(pen, rivers, ink.sea, Math.max(1.8, 3.8 * zoomOf(cam)));
  }
  if (!off.has('terrain')) {
    const hills = new Path2D();
    atlas.hills.forEach((ring, i) => follow(hills, at, ring, true, (i % 4) * 0.05));
    stroke(pen, hills, ink.glow, 1.1, 0.32);
  }

  // Two lines side by side over land, and dots over water
  const road = roadWidth(cam);
  const roads = pathOf(atlas.roads.filter((r) => !r.sea).map((r) => r.points), false);
  stroke(pen, roads, ink.paper, road, 0.62);
  stroke(pen, roads, ink.land, road * 0.55);
  pen.setLineDash([2, 9]);
  stroke(pen, pathOf(atlas.roads.filter((r) => r.sea).map((r) => r.points), false), ink.paper, 3, 0.85);

  if (!off.has('radar') && atlas.drawn) {
    pen.setLineDash([2, 7]);
    for (const i of [0, 1] as const) {
      const orbit = orbitOf(atlas, i, at);
      const path = new Path2D();
      for (let k = 0; k <= 72; k++) {
        const [x, y] = orbit((k / 72) * TURN);
        if (k) path.lineTo(x, y);
        else path.moveTo(x, y);
      }
      stroke(pen, path, ink.glow, 1.3, 0.42);
    }
  }
  pen.setLineDash([]);
  if (atlas.compass) drawCompass(pen, at(atlas.compass[0], 0, atlas.compass[1]), 30 * Math.min(1.2, zoomOf(cam)), cam.turn, ink);
  pen.globalAlpha = 1;
}

/** Turns the bottom into plain water. */
export function fadeOut(pen: CanvasRenderingContext2D, { wide, tall }: View, ink: Inks, high: number) {
  const fade = pen.createLinearGradient(0, tall - high, 0, tall);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(1, ink.sea);
  pen.fillStyle = fade;
  pen.fillRect(0, tall - high, wide, high);
}

// ---- The landmarks

/** Lines on the near side, on the far side, and the same two of its brighter parts. */
type Sides = [Path2D, Path2D, Path2D, Path2D];
/** `rot` is how far it's turned as seen from here. */
function sidesOf(lines: readonly Line[], rot: number, to: (a: number, high: number, c: number) => readonly number[], spin = 0): Sides {
  const paths: Sides = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const [cos, sin, around, over] = [Math.cos(rot), Math.sin(rot), Math.cos(spin), Math.sin(spin)];
  const place = (a: number, b: number, c: number): [readonly number[], number] => {
    if (spin && Math.hypot(a, b - 0.95) < 0.85) [a, b] = [a * around - (b - 0.95) * over, 0.95 + a * over + (b - 0.95) * around];
    const deep = a * sin + c * cos;
    return [to(a * cos - c * sin, b, deep), deep];
  };
  for (const [a, b, c, d, e, f, bright] of lines) {
    const [from, near] = place(a, b, c);
    const [end, far] = place(d, e, f);
    const path = paths[((bright ? 2 : 0) + (near + far < -0.02 ? 1 : 0)) as 0 | 1 | 2 | 3];
    path.moveTo(from[0]!, from[1]!);
    path.lineTo(end[0]!, end[1]!);
  }
  return paths;
}
function outline(pen: CanvasRenderingContext2D, [near, far, bright, dim]: Sides, color: string, accent: string, thick: number, clear: number, glows: boolean) {
  if (glows) stroke(pen, near, color, thick * 4, 0.12 * clear);
  stroke(pen, far, color, thick, 0.42 * clear);
  stroke(pen, near, color, thick, 0.95 * clear);
  stroke(pen, dim, accent, thick, 0.5 * clear);
  stroke(pen, bright, accent, thick, clear);
}
const accentOf = (kind: MarkKind, ink: Inks) => (kind === 'snowpeak' || kind === 'crater' ? ink.paper : ink.accent);

/** Places larger than this are drawn straight onto the map. */
const LARGEST = 110;
/** How far a landmark can reach from where it stands, sideways and up, in its own units. */
const [SIDE, UP, DOWN] = [1.6, 2, 1.25];
/** A landmark as a small picture, so it only has to be drawn again now and then. */
interface Sprite {
  canvas: HTMLCanvasElement;
  /** How many pixels one unit of it is. */
  unit: number;
  ink: Inks;
  turn: number;
  time: number;
}
const sprites = new WeakMap<Mark, Sprite>();

/** How a landmark stands at a moment: turning, rocking, or not moving at all. */
function poseOf({ kind, turn }: Mark, i: number, time: number, drawn: boolean): { rot: number; bob: number; spin: number } {
  if (!drawn) return { rot: 0.55 + (i % 3) * 0.2, bob: 0, spin: 0 };
  const boat = kind === 'harbour';
  const rot = turn ?? (kind === 'crater' ? 0 : STILL.has(kind) ? 0.55 : boat ? 0.55 + Math.sin(time * 0.7 + i) * 0.14 : kind === 'wheel' ? 0.3 + Math.sin(time * 0.3) * 0.2 : 0.55 + time * (i % 2 ? 0.3 : -0.3) + i);
  return { rot, bob: boat ? Math.sin(time * 1.4 + i) * 0.05 : 0, spin: kind === 'wheel' ? time * 0.5 : 0 };
}

export interface Growth {
  /** Seconds, for what turns. */
  time: number;
  /** How far a landmark has risen, from 0 to 1. */
  risen: (at: Spot) => number;
  /** How many may be drawn again now. */
  most: number;
  clear: number;
}

function drawMarks(pen: CanvasRenderingContext2D, atlas: Atlas, view: View, at: At, ink: Inks, { time, risen, most, clear }: Growth) {
  const { cam, wide, tall } = view;
  const sharp = pen.canvas.width / wide;
  const zoom = zoomOf(cam);
  const thick = Math.max(0.75, Math.min(1.7, 0.95 * zoom));
  // Small ones get dimmer lines, or they'd be a blot.
  const bright = clear * (ink.glows ? Math.min(1, 0.5 + zoom * 0.6) : 1);
  const shown = atlas.marks.flatMap((mark, i) => {
    const [x, y, near] = at(mark.at[0], 0, mark.at[1]);
    const unit = mark.size * cam.scale * near;
    return x < -unit * SIDE || x > wide + unit * SIDE || y < -unit * DOWN || y > tall + unit * UP ? [] : [{ mark, i, x, y, unit }];
  });
  // Whichever is furthest from how it should look goes first.
  const late = shown
    .filter((s) => s.unit < LARGEST)
    .map(({ mark, i, unit }) => {
      const made = sprites.get(mark);
      const { rot } = poseOf(mark, i, time, atlas.drawn);
      const wrong = !made || made.ink !== ink ? 1e6 : (made.unit < unit * sharp * 0.72 || made.unit > unit * sharp * 1.9 ? 1e3 : 0) + Math.min(9, Math.abs(rot + cam.turn - made.turn)) * 10 + (atlas.drawn && !STILL.has(mark.kind) ? time - made.time : 0);
      return { mark, i, unit, wrong };
    })
    .filter((s) => s.wrong > 0.02)
    .sort((a, b) => b.wrong - a.wrong)
    .slice(0, most);
  for (const { mark, i, unit } of late) {
    const size = Math.max(4, unit * sharp);
    const canvas = sprites.get(mark)?.canvas ?? document.createElement('canvas');
    const [w, h] = [Math.ceil(size * SIDE * 2), Math.ceil(size * (UP + DOWN))];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const own = canvas.getContext('2d')!;
    own.clearRect(0, 0, w, h);
    own.lineCap = 'round';
    const { rot, bob, spin } = poseOf(mark, i, time, atlas.drawn);
    const [flat, up] = [Math.sin(TILT), Math.cos(TILT)];
    const paths = sidesOf(MARK_SHAPES[mark.kind](), rot + cam.turn, (a, high, deep) => [w / 2 + a * size, size * UP + (deep * flat - (high + bob) * up) * size], spin);
    outline(own, paths, ink.marks[mark.kind], accentOf(mark.kind, ink), thick * sharp, 1, ink.glows);
    sprites.set(mark, { canvas, unit: size, ink, turn: rot + cam.turn, time });
  }
  shown.sort((a, b) => a.y - b.y);
  for (const { mark, i, x, y, unit } of shown) {
    const grown = risen(mark.at);
    if (grown < 0.02 || clear < 0.02) continue;
    const { size } = mark;
    if (unit >= LARGEST) {
      const { rot, bob, spin } = poseOf(mark, i, time, atlas.drawn);
      const [cos, sin] = [Math.cos(-cam.turn), Math.sin(-cam.turn)];
      const paths = sidesOf(MARK_SHAPES[mark.kind](), rot + cam.turn, (a, high, deep) => at(mark.at[0] + (a * cos - deep * sin) * size, (high + bob) * size * grown, mark.at[1] + (a * sin + deep * cos) * size), spin);
      outline(pen, paths, ink.marks[mark.kind], accentOf(mark.kind, ink), thick, bright, ink.glows);
    } else {
      const made = sprites.get(mark);
      if (!made) continue;
      const k = unit / made.unit;
      pen.globalAlpha = bright;
      pen.drawImage(made.canvas, x - unit * SIDE, y - unit * UP * grown, made.canvas.width * k, made.canvas.height * k * grown);
    }
    if (!atlas.drawn) continue;
    if (mark.kind === 'volcano') {
      for (let j = 0; j < 4; j++) {
        const f = (time * 0.2 + j / 4) % 1;
        const [sx, sy] = at(mark.at[0] + Math.sin(j * 2 + f * 4) * 0.06 * f, (1.2 + f * 0.8) * size * grown, mark.at[1]);
        stroke(pen, oval(sx, sy, unit * (0.05 + f * 0.16)), ink.accent, thick, Math.sin(f * Math.PI) * 0.75 * clear);
      }
    } else if (mark.kind === 'dome' || mark.kind === 'spire') {
      const ring = new Path2D();
      follow(ring, at, circle(mark.at[0], mark.at[1], 1.35 * size, 32), true, 0.55 * size);
      stroke(pen, ring, ink.accent, 1.2, 0.6 * grown * clear);
      const a = time * 0.9 + i;
      const [sx, sy] = at(mark.at[0] + Math.cos(a) * 1.35 * size, 0.55 * size, mark.at[1] + Math.sin(a) * 1.35 * size);
      fill(pen, oval(sx, sy, 3.4), ink.accent, grown * clear);
    }
  }
}

// ---- Everything that moves

export interface Craft {
  at: Spot;
  /** Which player's color it has. */
  tag: number;
  /** Beside others at the same stop. */
  aside: number;
  /** From 0, standing still, to 1. */
  speed: number;
  /** Just after it lands, from 1 to 0. */
  squash: number;
}

export interface Live {
  trip: Trip;
  /** How far the player has come, or null when nobody has started. */
  gone: number | null;
  /** The stop where the player is, once they're there. */
  here: number;
  picked: number;
  /** The stop with the next gym, or -1. */
  next: number;
  /** The stop the glass showed, whose landmark is seen close up on the way in and out. */
  door: number;
  /** The one the radar turns around, if they're on this map. */
  lead: Spot | null;
  crafts: Craft[];
  /** Seconds, for what bobs and spreads. Null when it should stand still. */
  time: number | null;
  growth: Growth;
  off: Hidden;
}

function drawRadar(pen: CanvasRenderingContext2D, atlas: Atlas, at: At, ink: Inks, [x, y]: Spot, time: number) {
  const { left, right, top, bottom } = atlas.edge;
  const r = Math.min(9, Math.max(right - left, bottom - top) * 0.36);
  const a = time * 0.55;
  const on = (angle: number, k = 1) => at(x + Math.cos(angle) * r * k, 0, y + Math.sin(angle) * r * k);
  const inner = new Path2D();
  for (const k of [0.33, 0.66]) follow(inner, at, circle(x, y, r * k, 40), true);
  stroke(pen, inner, ink.glow, 1, 0.22);
  const rim = new Path2D();
  follow(rim, at, circle(x, y, r, 64), true);
  for (let i = 0; i < 36; i++) {
    const [from, to] = [on((i / 36) * TURN, i % 9 ? 0.965 : 0.9), on((i / 36) * TURN)];
    rim.moveTo(from[0], from[1]);
    rim.lineTo(to[0], to[1]);
  }
  stroke(pen, rim, ink.glow, 1.4, ink.glows ? 0.36 : 0.26);
  const c = at(x, 0, y);
  for (let i = 0; i < 12; i++) {
    const [p, q] = [on(a - i * 0.07), on(a - (i + 1) * 0.07)];
    const slice = new Path2D();
    slice.moveTo(c[0], c[1]);
    slice.lineTo(p[0], p[1]);
    slice.lineTo(q[0], q[1]);
    fill(pen, slice, ink.glow, (ink.glows ? 0.18 : 0.14) * (1 - i / 12));
    if (i > 0) continue;
    const beam = new Path2D();
    beam.moveTo(c[0], c[1]);
    beam.lineTo(p[0], p[1]);
    stroke(pen, beam, ink.glow, 1.8, 0.6);
  }
  // A stop lights up as the beam passes over it.
  for (const stop of [...atlas.stops, ...atlas.sights]) {
    const [dx, dy] = [stop.at[0] - x, stop.at[1] - y];
    const far = Math.hypot(dx, dy);
    if (far > r || far < 0.05) continue;
    const late = ((((a - Math.atan2(dy, dx)) % TURN) + TURN) % TURN) / 1.3;
    if (late >= 1) continue;
    const [sx, sy] = at(stop.at[0], 0, stop.at[1]);
    stroke(pen, oval(sx, sy, 6 + late * 13), ink.glow, 1.6, (1 - late) * 0.8);
  }
}

function drawWaves(pen: CanvasRenderingContext2D, atlas: Atlas, { wide, tall }: View, at: At, ink: Inks, time: number) {
  const path = new Path2D();
  atlas.waves.forEach(([x, y], j) => {
    const [sx, sy] = at(x, 0, y);
    if (sx < -60 || sx > wide + 60 || sy < -20 || sy > tall + 20) return;
    const aside = Math.sin(time * 0.5 + j) * 0.075;
    follow(path, at, Array.from({ length: 13 }, (_, k): Spot => [x + aside + k * 0.055, y + Math.sin(k * 1.05 + time * 1.8 + j) * 0.065]));
  });
  stroke(pen, path, ink.glow, 1.6, 0.5);
}

function drawTravelled(pen: CanvasRenderingContext2D, { trip, gone, time }: Live, view: View, at: At, ink: Inks) {
  if (gone === null || gone <= 0) return;
  const road = roadWidth(view.cam);
  const [dry, wet] = [new Path2D(), new Path2D()];
  for (const { sea, points } of reached(trip, gone)) follow(sea ? wet : dry, at, points);
  if (ink.glows) stroke(pen, dry, ink.hot, road * 2.2, 0.2);
  stroke(pen, dry, ink.hot, road * 0.8);
  pen.setLineDash([road * 0.1, road * 1.35]);
  pen.lineDashOffset = -(time ?? 0) * 14;
  stroke(pen, wet, ink.hot, road * 0.7);
  pen.setLineDash([]);
  if (time === null) return;
  // Signals run along it.
  for (let j = 0; j < 4; j++) {
    const path = new Path2D();
    const r = Math.max(1.3, road * (0.3 - j * 0.05));
    for (let l = ((time * 0.9) % 6) - j * 0.11; l < gone; l += 6) {
      if (l < 0) continue;
      const spot = along(trip, l);
      const [x, y] = at(spot[0], 0, spot[1]);
      if (x < 0 || x > view.wide || y < 0 || y > view.tall) continue;
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TURN);
    }
    fill(pen, path, ink.glows ? ink.paper : ink.tube, 1 - j * 0.24);
  }
}

function drawSaucer(pen: CanvasRenderingContext2D, x: number, ground: number, y: number, size: number, color: string, ink: Inks, { speed, squash }: Craft) {
  const light = new Path2D();
  light.moveTo(x - 6 * size, y);
  light.lineTo(x + 6 * size, y);
  light.lineTo(x + 14 * size, ground);
  light.lineTo(x - 14 * size, ground);
  light.closePath();
  fill(pen, light, color, 0.3);
  pen.save();
  pen.translate(x, y);
  pen.scale(size * (1 + squash * 0.25 + speed * 0.12), size * (1 - squash * 0.3 - speed * 0.08));
  const top = new Path2D();
  top.arc(0, -3, 9.5, Math.PI, TURN);
  const rim = new Path2D();
  rim.ellipse(0, 0, 22, 7.5, 0, 0, TURN);
  for (const part of [top, rim]) {
    fill(pen, part, color);
    stroke(pen, part, ink.ink, 2);
  }
  stroke(pen, new Path2D('M-11 1.5h.01M0 3h.01M11 1.5h.01'), ink.ink, 3);
  pen.restore();
}

function drawSatellites(pen: CanvasRenderingContext2D, atlas: Atlas, at: At, ink: Inks, time: number) {
  for (const i of [0, 1] as const) {
    const [, pace, start] = ORBITS[i];
    const orbit = orbitOf(atlas, i, at);
    const a = time * pace * 2 + start;
    const tail = new Path2D();
    for (let k = 0; k < 16; k++) {
      const [x, y] = orbit(a - k * 0.02 * Math.sign(pace));
      if (k) tail.lineTo(x, y);
      else tail.moveTo(x, y);
    }
    stroke(pen, tail, ink.accent, 2, 0.8);
    const [x, y] = orbit(a);
    const body = new Path2D();
    body.arc(x, y, 4.5, 0, TURN);
    fill(pen, body, ink.sea);
    for (const side of [-1, 1]) body.rect(x + side * 11 - 4, y - 3, 8, 6);
    stroke(pen, body, ink.accent, 1.8);
  }
}

/** A signal trace in the corner, where there's room for it. */
function drawTrace(pen: CanvasRenderingContext2D, { left, top, height }: View, ink: Inks, time: number) {
  const [x, y, long] = [left + 8, top + height - 50, 154];
  const trace = new Path2D();
  for (let i = 0; i <= 90; i++) {
    const f = i / 90;
    const beat = Math.exp(-260 * (((((f * 3 - time * 0.5) % 1) + 1) % 1) - 0.5) ** 2);
    const high = y + Math.sin(f * Math.PI) * (Math.sin(f * 34 - time * 6) * 3 - beat * 20);
    if (i) trace.lineTo(x + long * f, high);
    else trace.moveTo(x, high);
  }
  stroke(pen, trace, ink.glow, 1.8, 0.9);
  const marks = new Path2D();
  for (let i = 0; i <= 12; i++) {
    marks.moveTo(x + (long * i) / 12, y + 27);
    marks.lineTo(x + (long * i) / 12, y + (i % 3 ? 23 : 19));
  }
  stroke(pen, marks, ink.glow, 1.4, 0.5);
}

export function drawLive(pen: CanvasRenderingContext2D, atlas: Atlas, view: View, ink: Inks, live: Live) {
  const { cam, wide, tall } = view;
  const { off } = live;
  const time = live.time ?? 1;
  const at = onCanvas(view);
  const zoom = zoomOf(cam);
  pen.clearRect(0, 0, wide, tall);
  pen.lineCap = pen.lineJoin = 'round';
  // From the glass only the one place is seen. The rest comes as the map is drawn back.
  const open = Math.max(0, Math.min(1, (cam.tilt - CLOSE_TILT) / (TILT - CLOSE_TILT)));
  if (!off.has('terrain')) drawWaves(pen, atlas, view, at, ink, time);
  if (!off.has('radar') && live.lead && open === 1) drawRadar(pen, atlas, at, ink, live.lead, time);
  if (!off.has('landmarks') && open > 0.6) drawMarks(pen, atlas, view, at, ink, { ...live.growth, clear: (open - 0.6) / 0.4 });
  if (!off.has('travelled')) drawTravelled(pen, live, view, at, ink);

  const next = atlas.stops[live.next];
  if (next && !off.has('player') && open === 1) {
    const [x, y] = at(next.at[0], 0, next.at[1]);
    for (let i = 0; i < 3; i++) {
      const f = (time * 0.45 + i / 3) % 1;
      stroke(pen, oval(x, y, 8 + f * 26), ink.accent, 2.4, (1 - f) * 0.95);
    }
  }
  const dot = ({ at: [px, py], main }: { at: Spot; main: boolean }, full: boolean, here: boolean, picked: boolean) => {
    const [x, y] = at(px, 0, py);
    if (x < -30 || x > wide + 30 || y < -30 || y > tall + 30) return;
    const r = main ? Math.max(5, Math.min(9, 6 * zoom)) : Math.max(3.4, Math.min(6.5, 4.4 * zoom));
    if (picked) stroke(pen, oval(x, y, r + 8), ink.paper, 3);
    if (off.has('stops') && !picked) return;
    const path = oval(x, y, r);
    fill(pen, path, here ? ink.amber : full ? ink.hot : ink.tube);
    stroke(pen, path, full || here ? ink.paper : ink.glow, main ? 2.6 : 2);
  };
  for (const sight of atlas.sights) dot(sight, false, false, false);
  atlas.stops.forEach((stop, i) => dot(stop, !off.has('travelled') && live.gone !== null && live.trip.stops[i]! <= live.gone + 0.001, i === live.here && !off.has('player'), i === live.picked));

  const door = atlas.stops[live.door]?.mark;
  if (door && open < 1) {
    const paths = sidesOf(SHAPES[door.place](), 0.55, (a, high, deep) => at(door.at[0] + a * door.size, high * door.size, door.at[1] + deep * door.size));
    outline(pen, paths, ink.places[door.place], ink.accent, Math.min(1.5, 0.75 * Math.max(1, zoom)), 1 - open, ink.glows);
  }

  if (!off.has('player')) {
    const size = Math.max(0.8, Math.min(1.05, zoom * 0.85));
    for (const craft of [...live.crafts].reverse()) {
      const [gx, gy] = at(craft.at[0], 0, craft.at[1]);
      const x = gx + craft.aside * 30 * size;
      if (x < -50 || x > wide + 50 || gy < -20 || gy > tall + 70) continue;
      const y = gy - (24 + craft.speed * 8 - craft.squash * 10) * size + (live.time === null ? 0 : Math.sin(live.time * 2.2 + craft.tag) * 1.8);
      drawSaucer(pen, x, gy, y, size, ink.tags[craft.tag % ink.tags.length]!, ink, craft);
    }
  }
  if (!off.has('radar') && open === 1) {
    if (atlas.drawn) drawSatellites(pen, atlas, at, ink, time);
    if (view.width > 640) drawTrace(pen, view, ink, time);
  }
  pen.globalAlpha = 1;
}
