// Looks down at a map at an angle. On the ground, x goes east and y goes south; one unit is about a town across.
import type { Edge, MapStop, Spot } from './atlas';
import type { Landing } from './glass';

export type Point = readonly [number, number];

export interface Camera {
  /** What it looks at. */
  x: number;
  y: number;
  /** How many pixels one unit is. */
  scale: number;
  /** 0 is level with the ground. */
  tilt: number;
  /** How far the map is turned. At 0 north is at the top. */
  turn: number;
}

const TURN = Math.PI * 2;
export const TILT = 0.95;
/** The same angle as the place on the handheld's screen. */
export const CLOSE_TILT = 0.45;
/** How far away it is, in units. Smaller makes near things bigger. */
const AWAY = 36;
const CLOSEST = 320;
const FURTHEST = 7;

/** Returns where a point is on the screen, and how much bigger it looks for being near. */
export function project({ x, y, scale, tilt, turn }: Camera, width: number, height: number) {
  const [flat, up, cos, sin] = [Math.sin(tilt), Math.cos(tilt), Math.cos(turn), Math.sin(turn)];
  return (px: number, high: number, py: number): [number, number, number] => {
    const [across, down] = [(px - x) * cos - (py - y) * sin, (px - x) * sin + (py - y) * cos];
    const near = Math.min(AWAY * 0.8, down * up + high * flat);
    const size = AWAY / (AWAY - near);
    return [width / 2 + across * scale * size, height / 2 + (down * flat - high * up) * scale * size, size];
  };
}

/** The point on the ground under a point on the screen. */
export function unproject({ x, y, scale, tilt, turn }: Camera, width: number, height: number, sx: number, sy: number): Spot {
  const [flat, up] = [Math.sin(tilt), Math.cos(tilt)];
  const v = (sy - height / 2) / scale;
  const down = (v * AWAY) / Math.max(0.1, flat * AWAY + v * up);
  const size = AWAY / (AWAY - Math.min(AWAY * 0.8, down * up));
  const across = (sx - width / 2) / scale / size;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return [x + across * cos + down * sin, y - across * sin + down * cos];
}

const within = (n: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, Number.isFinite(n) ? n : (low + high) / 2)));

/** Keeps the map in view, and the zoom between all of it and one place. */
export function clampTo(edge: Edge, width: number, height: number, cam: Camera): Camera {
  const turn = Number.isFinite(cam.turn) ? cam.turn : 0;
  const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const [wide, tall] = [edge.right - edge.left, edge.bottom - edge.top];
  // The near half looks larger than the far one, so that's the one that has to fit.
  const deep = wide * sin + tall * cos;
  const near = AWAY / (AWAY - Math.min(AWAY * 0.6, (deep / 2) * Math.cos(TILT)));
  const all = Math.max(FURTHEST, Math.min(width / (wide * cos + tall * sin), height / (deep * Math.sin(TILT) * near), CLOSEST / 3));
  const scale = Number.isFinite(cam.scale) ? Math.min(CLOSEST, Math.max(all, cam.scale)) : all;
  const [halfWide, halfTall] = [(width / scale / 2) * 0.8, (height / scale / 2) * 0.8];
  const [across, down] = [halfWide * cos + halfTall * sin, halfWide * sin + halfTall * cos];
  return { ...cam, turn, scale, x: within(cam.x, edge.left + across, edge.right - across), y: within(cam.y, edge.top + down, edge.bottom - down) };
}

/** The usual view: a good part of the region, around the player. */
export const overview = (edge: Edge, width: number, height: number, [x, y]: Spot): Camera =>
  clampTo(edge, width, height, { x, y, scale: width < 600 ? width / 7 : Math.min(96, width / 11), tilt: TILT, turn: 0 });

/** So close that a stop's landmark stands where the handheld's glass showed it. `landing` is measured from the corner of the view. */
export function landedAt({ mark }: Pick<MapStop, 'mark'>, width: number, height: number, landing: Landing): Camera {
  let camera: Camera = { x: 0, y: 0, scale: landing.unit / mark.size, tilt: CLOSE_TILT, turn: 0 };
  // Things nearer the bottom look larger, which changes how far down it has to be, so this closes in on it.
  for (let i = 0; i < 6; i++) {
    const [x, y] = unproject({ ...camera, x: 0, y: 0 }, width, height, landing.x, landing.y);
    const size = project({ ...camera, x: 0, y: 0 }, width, height)(x, 0, y)[2];
    camera = { ...camera, x: mark.at[0] - x, y: mark.at[1] - y, scale: landing.unit / mark.size / size };
  }
  return camera;
}
export const closeTo = (stop: Pick<MapStop, 'mark'>, width: number, height: number): Camera =>
  landedAt(stop, width, height, { x: width / 2, y: height * 0.7, unit: Math.min(width / 5.1, height / 3.3) });

/** After a finger went from one point on the screen to another, taking the ground with it. */
export function dragged(cam: Camera, width: number, height: number, from: Point, to: Point): Camera {
  if (from[0] === to[0] && from[1] === to[1]) return cam;
  const [a, b] = [unproject(cam, width, height, ...from), unproject(cam, width, height, ...to)];
  return { ...cam, x: cam.x + a[0] - b[0], y: cam.y + a[1] - b[1] };
}

/** Zoomed by `k`, with the ground under one point of the screen staying there. */
export function zoomedAt(edge: Edge, cam: Camera, width: number, height: number, k: number, [sx, sy]: Point): Camera {
  if (!(k > 0) || !Number.isFinite(k + sx + sy)) return cam;
  const { scale } = clampTo(edge, width, height, { ...cam, scale: cam.scale * k });
  if (scale === cam.scale) return cam;
  const [a, b] = [unproject(cam, width, height, sx, sy), unproject({ ...cam, scale }, width, height, sx, sy)];
  return { ...cam, scale, x: cam.x + a[0] - b[0], y: cam.y + a[1] - b[1] };
}

/** Turned by this much, with the ground under one point of the screen staying there. */
export function turnedAt(cam: Camera, width: number, height: number, by: number, [sx, sy]: Point): Camera {
  if (!Number.isFinite(by + sx + sy)) return cam;
  const turn = cam.turn + by;
  const [a, b] = [unproject(cam, width, height, sx, sy), unproject({ ...cam, turn }, width, height, sx, sy)];
  return { ...cam, turn, x: cam.x + a[0] - b[0], y: cam.y + a[1] - b[1] };
}

/** Between two views. Past 1 it goes on a little further, for a zoom that settles back. */
export function mix(from: Camera, to: Camera, t: number): Camera {
  if (t <= 0) return from;
  if (t === 1) return to;
  const scale = from.scale * (to.scale / from.scale) ** t;
  // Zooming in, it moves across early, while things are small. Zooming out, late.
  const zooms = Math.abs(Math.log(to.scale / from.scale)) > 0.05;
  // The short way round
  const turn = ((((to.turn - from.turn + Math.PI) % TURN) + TURN) % TURN) - Math.PI;
  const across = zooms ? (1 / scale - 1 / from.scale) / (1 / to.scale - 1 / from.scale) : t;
  return { x: from.x + (to.x - from.x) * across, y: from.y + (to.y - from.y) * across, scale, tilt: from.tilt + (to.tilt - from.tilt) * t, turn: from.turn + turn * t };
}
