// Draws the map: the ground and everything standing on it, and over that the way travelled, the stops and the players.
import { SHAPES } from '../art/places';
import type { Place } from '../art/places';
import type { Atlas, Spot } from './atlas';
import { project, TILT, unproject } from './camera';
import type { Camera } from './camera';
import { reached } from './trip';
import type { Part, Trip } from './trip';

const TURN = Math.PI * 2;

/** The colors come from the page's own variables, so every mode has its own. */
export function inksOf(element: Element) {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();
  const places = Object.fromEntries((Object.keys(SHAPES) as Place[]).map((place) => [place, read(`--place-${place}`)])) as Record<Place, string>;
  return {
    places, sea: read('--run'), land: read('--land'), grid: read('--grid'), scan: read('--scan'), glow: read('--glow'), paper: read('--paper'), hot: read('--route'),
    amber: read('--amber'), accent: read('--line-amber'), tube: read('--tube'), ink: read('--ink'), glows: read('color-scheme') !== 'light',
    tags: Array.from({ length: 10 }, (_, i) => read(`--player-${i + 1}-tag`)),
  };
}
export type Inks = ReturnType<typeof inksOf>;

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

/** Where a point on the map is on the canvas. */
export function onCanvas({ cam, width, height, left, top }: View) {
  const at = project(cam, width, height);
  return (x: number, high: number, y: number): [number, number, number] => {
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

const TURNS = 3;
/** Places larger than this are always drawn line by line. */
const LARGEST = 90;
const turnOf = (i: number) => 0.55 + (i % TURNS) * 0.2;
const thickOf = (zoom: number) => Math.min(1.5, 0.75 * Math.max(1, zoom));

const REACH = 1.5;
interface Sprite { canvas: HTMLCanvasElement; unit: number }
let sprites: { of: Inks | null; made: Map<string, Sprite[]> } = { of: null, made: new Map() };
/** A place as a small picture, for while the map moves. `unit` is how many pixels one unit of it is. One that's a little too large or small will do. */
function spriteOf(place: Place, turn: number, unit: number, zoom: number, ink: Inks): { sprite: Sprite; fresh: boolean } {
  if (sprites.of !== ink) sprites = { of: ink, made: new Map() };
  const key = `${place} ${turn % TURNS}`;
  const made = sprites.made.get(key) ?? [];
  const ready = made.find((s) => s.unit > unit * 0.75 && s.unit < unit * 3);
  if (ready) return { sprite: ready, fresh: false };
  const size = unit * 1.3;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.ceil(size * REACH * 2);
  const pen = canvas.getContext('2d')!;
  pen.lineCap = 'round';
  const middle = canvas.width / 2;
  const [cos, sin, flat, up] = [Math.cos(turnOf(turn)), Math.sin(turnOf(turn)), Math.sin(TILT), Math.cos(TILT)];
  const paths = [new Path2D(), new Path2D()] as const;
  for (const [a, b, c, d, e, f, accent] of SHAPES[place]()) {
    const path = paths[accent ? 1 : 0];
    path.moveTo(middle + (a * cos - c * sin) * size, middle + ((a * sin + c * cos) * flat - b * up) * size);
    path.lineTo(middle + (d * cos - f * sin) * size, middle + ((d * sin + f * cos) * flat - e * up) * size);
  }
  outlinePlace(pen, paths, place, thickOf(zoom) * 1.3, ink);
  const sprite = { canvas, unit: size };
  // A few sizes of each are plenty.
  sprites.made.set(key, [sprite, ...made].slice(0, 4));
  return { sprite, fresh: true };
}
/** Makes one of the small pictures the map will need as soon as it moves. False when there are none left to make. */
export function readyOne(atlas: Atlas, cam: Camera, sharp: number, ink: Inks): boolean {
  return atlas.stops.some(({ mark }, i) => {
    const unit = mark.size * cam.scale;
    return unit < LARGEST && spriteOf(mark.place, i, unit * sharp, cam.scale / 80, ink).fresh;
  });
}
function outlinePlace(pen: CanvasRenderingContext2D, [main, accent]: readonly [Path2D, Path2D], place: Place, thick: number, ink: Inks) {
  if (ink.glows) stroke(pen, main, ink.places[place], thick * 4, 0.12);
  stroke(pen, main, ink.places[place], thick);
  stroke(pen, accent, ink.accent, thick);
}

/** `picked` stands a little taller. `quick` is for while it moves. */
export function drawGround(pen: CanvasRenderingContext2D, atlas: Atlas, view: View, ink: Inks, picked: number, quick: boolean) {
  const { cam, wide, tall } = view;
  const at = onCanvas(view);
  const zoom = cam.scale / 80;
  const line = (path: Path2D, points: readonly Spot[], closed: boolean, high = 0) => {
    points.forEach(([x, y], i) => {
      const [sx, sy] = at(x, high, y);
      if (i) path.lineTo(sx, sy);
      else path.moveTo(sx, sy);
    });
    if (closed) path.closePath();
  };
  pen.lineCap = pen.lineJoin = 'round';
  pen.globalAlpha = 1;
  pen.drawImage(waterOf(ink, pen.canvas.width, pen.canvas.height), 0, 0, wide, tall);
  const sharp = pen.canvas.width / wide;

  // Only the squares that can be seen
  const corners = [[0, 0], [wide, 0], [wide, tall], [0, tall]].map(([x, y]) => unproject(cam, view.width, view.height, x! - view.left, y! - view.top));
  const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])];
  const [west, east, north, south] = [Math.floor(Math.max(Math.min(...xs), cam.x - 40)), Math.ceil(Math.min(Math.max(...xs), cam.x + 40)), Math.floor(Math.max(Math.min(...ys), cam.y - 30)), Math.ceil(Math.min(Math.max(...ys), cam.y + 30))];
  const grid = new Path2D();
  for (let x = west; x <= east; x++) line(grid, [[x, north], [x, south]], false);
  for (let y = north; y <= south; y++) line(grid, [[west, y], [east, y]], false);
  stroke(pen, grid, ink.grid, 1);

  const land = new Path2D();
  for (const coast of atlas.land) line(land, coast, true);
  const soft = Math.min(1.4, zoom);
  stroke(pen, land, ink.glow, 30 * soft, 0.09);
  stroke(pen, land, ink.glow, 16 * soft, 0.15);
  pen.globalAlpha = 1;
  pen.fillStyle = ink.land;
  pen.fill(land);
  stroke(pen, land, ink.glow, 2.2);

  const hills = new Path2D();
  atlas.hills.forEach((ring, i) => line(hills, ring, true, (i % 4) * 0.05));
  stroke(pen, hills, ink.glow, 1.1, 0.32);
  const waves = new Path2D();
  for (const [x, y] of atlas.waves) line(waves, Array.from({ length: 13 }, (_, k): Spot => [x + k * 0.04, y + Math.sin(k * 1.05) * 0.045]), false);
  stroke(pen, waves, ink.glow, 1.7, 0.6);

  // Two lines side by side over land, and dots over water
  const [roads, crossings] = [new Path2D(), new Path2D()];
  for (const { sea, points } of atlas.roads) line(sea ? crossings : roads, points, false);
  const road = roadWidth(cam);
  stroke(pen, roads, ink.paper, road, 0.62);
  stroke(pen, roads, ink.land, road * 0.55);
  pen.setLineDash([2, 9]);
  stroke(pen, crossings, ink.paper, 3, 0.85);
  pen.setLineDash([]);

  // The places. Those of one kind are drawn as one line, which is a lot quicker.
  const kinds = new Map<Place, [Path2D, Path2D]>();
  atlas.stops.forEach(({ mark }, i) => {
    const size = mark.size * (i === picked ? 1.3 : 1);
    const [x, y, near] = at(mark.at[0], 0, mark.at[1]);
    const reach = size * cam.scale * near * 1.4;
    if (reach < 9 || x < -reach || x > wide + reach || y < -reach || y > tall + reach * 1.4) return;
    const unit = size * cam.scale * near;
    if (quick && cam.tilt === TILT && unit < LARGEST) {
      const { sprite } = spriteOf(mark.place, i, unit * sharp, zoom, ink);
      const half = (sprite.canvas.width / 2) * (unit / sprite.unit);
      pen.globalAlpha = 1;
      pen.drawImage(sprite.canvas, x - half, y - half, half * 2, half * 2);
      return;
    }
    if (!kinds.has(mark.place)) kinds.set(mark.place, [new Path2D(), new Path2D()]);
    const paths = kinds.get(mark.place)!;
    const [cos, sin] = [Math.cos(turnOf(i)) * size, Math.sin(turnOf(i)) * size];
    for (const [a, b, c, d, e, f, accent] of SHAPES[mark.place]()) {
      const path = paths[accent ? 1 : 0];
      const from = at(mark.at[0] + a * cos - c * sin, b * size, mark.at[1] + a * sin + c * cos);
      const to = at(mark.at[0] + d * cos - f * sin, e * size, mark.at[1] + d * sin + f * cos);
      path.moveTo(from[0], from[1]);
      path.lineTo(to[0], to[1]);
    }
  });
  for (const [place, paths] of kinds) outlinePlace(pen, paths, place, thickOf(zoom), ink);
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

const roadWidth = (cam: Camera) => Math.max(6, Math.min(14, 7 * (cam.scale / 80)));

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
  crafts: Craft[];
  /** Seconds, for what bobs and spreads. Null when it should stand still. */
  time: number | null;
}

export function drawLive(pen: CanvasRenderingContext2D, atlas: Atlas, view: View, ink: Inks, live: Live) {
  const { cam, wide, tall } = view;
  const at = onCanvas(view);
  pen.clearRect(0, 0, wide, tall);
  pen.lineCap = pen.lineJoin = 'round';
  const road = roadWidth(cam);

  const [dry, wet] = [new Path2D(), new Path2D()];
  for (const { sea, points } of reached(live.trip, live.gone ?? 0) as Part[]) {
    points.forEach(([x, y], i) => {
      const [sx, sy] = at(x, 0, y);
      if (i) (sea ? wet : dry).lineTo(sx, sy);
      else (sea ? wet : dry).moveTo(sx, sy);
    });
  }
  if (ink.glows) stroke(pen, dry, ink.hot, road * 2.2, 0.18);
  stroke(pen, dry, ink.hot, road * 0.8);
  pen.setLineDash([road * 0.1, road * 1.35]);
  stroke(pen, wet, ink.hot, road * 0.7);
  pen.setLineDash([]);

  // Rings spread out from where the player is.
  const spot = atlas.stops[live.here];
  const zoom = cam.scale / 80;
  const r = Math.max(5, Math.min(9, 6 * zoom));
  const oval = (x: number, y: number, k: number) => {
    const path = new Path2D();
    path.ellipse(x, y, k, k * 0.82, 0, 0, TURN);
    return path;
  };
  if (spot) {
    const [x, y] = at(spot.at[0], 0, spot.at[1]);
    for (const late of [0, 0.5]) {
      const part = live.time === null ? late + 0.25 : (live.time / 2.4 + late) % 1;
      stroke(pen, oval(x, y, r * (1.2 + part * 2.6)), ink.accent, 2, (1 - part) * 0.8);
    }
  }
  atlas.stops.forEach((stop, i) => {
    const [x, y] = at(stop.at[0], 0, stop.at[1]);
    if (x < -30 || x > wide + 30 || y < -30 || y > tall + 30) return;
    const full = live.gone !== null && live.trip.stops[i]! <= live.gone + 0.001;
    const k = stop.main ? r : r * 0.82;
    if (i === live.picked) stroke(pen, oval(x, y, k * 2.2), ink.paper, 3);
    const dot = oval(x, y, k);
    pen.globalAlpha = 1;
    pen.fillStyle = i === live.here ? ink.amber : full ? ink.hot : ink.tube;
    pen.fill(dot);
    stroke(pen, dot, full ? ink.paper : ink.glow, 2.6);
  });

  // The players
  const size = Math.max(0.8, Math.min(1.05, zoom * 0.85));
  for (const { at: [mx, my], tag, aside, speed, squash } of [...live.crafts].reverse()) {
    const [gx, gy] = at(mx, 0, my);
    const x = gx + aside * 30 * size;
    if (x < -50 || x > wide + 50 || gy < -20 || gy > tall + 70) continue;
    const y = gy - (24 + speed * 8 - squash * 10) * size + (live.time === null ? 0 : Math.sin(live.time * 2.2 + tag) * 1.8);
    const color = ink.tags[tag % ink.tags.length]!;
    const light = new Path2D();
    light.moveTo(x - 6 * size, y);
    light.lineTo(x + 6 * size, y);
    light.lineTo(x + 14 * size, gy);
    light.lineTo(x - 14 * size, gy);
    light.closePath();
    pen.globalAlpha = 0.3;
    pen.fillStyle = color;
    pen.fill(light);
    pen.save();
    pen.translate(x, y);
    pen.scale(size * (1 + squash * 0.25 + speed * 0.12), size * (1 - squash * 0.3 - speed * 0.08));
    const top = new Path2D();
    top.arc(0, -3, 9.5, Math.PI, TURN);
    const rim = new Path2D();
    rim.ellipse(0, 0, 22, 7.5, 0, 0, TURN);
    for (const part of [top, rim]) {
      pen.globalAlpha = 1;
      pen.fillStyle = color;
      pen.fill(part);
      stroke(pen, part, ink.ink, 2);
    }
    stroke(pen, new Path2D('M-11 1.5h.01M0 3h.01M11 1.5h.01'), ink.ink, 3);
    pen.restore();
  }
  pen.globalAlpha = 1;
}
