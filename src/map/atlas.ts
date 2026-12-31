// Everything there is to draw for a game: its regions' coasts, roads and landmarks, a place for every stop, and the way between them.
import type { Place } from '../art/places';
import type { Game, Stop } from '../game/games';
import { landmarkOf } from '../game/landmarks';
import { isLeague } from '../game/progress';
import { islandFor } from './island';
import type { MarkKind } from './marks';
import { hill, inside, rounded, smooth } from './shapes';
import type { Part, Trip } from './trip';
import type { Sheet } from './world';

export type Spot = [number, number];
export interface Edge {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/** What a name belongs to, which decides which ones are shown first and can be hidden together. */
export type StopKind = 'gym' | 'town' | 'place' | 'route';
/** Somewhere with a name on the map. */
export interface Sight {
  name: string;
  /** What the map calls it: a route is only its number. */
  short: string;
  kind: StopKind;
  at: Spot;
  /** Towns and gyms, whose names are shown first. */
  main: boolean;
}
export interface MapStop extends Sight {
  id: string;
  /** Which of the game's stops it is. */
  index: number;
  /** The drawing the handheld shows for it. */
  mark: { place: Place; at: Spot; size: number };
}
export interface Mark {
  kind: MarkKind;
  at: Spot;
  size: number;
  /** Which way it's turned, when that matters. */
  turn?: number;
}
export interface Atlas {
  name: string;
  /** False for the automatic island. */
  drawn: boolean;
  edge: Edge;
  /** Coasts, each a closed line. */
  land: Spot[][];
  lakes: Spot[][];
  /** Land inside a lake. */
  isles: Spot[][];
  rivers: Spot[][];
  hills: Spot[][];
  waves: Spot[];
  marks: Mark[];
  compass: Spot | null;
  roads: Part[];
  stops: MapStop[];
  /** Places on the map where the game has no stop. */
  sights: Sight[];
  /** The way through this map's stops, in the game's order. */
  trip: Trip;
  /** Stops the map doesn't know, which are put next to the stop before them. */
  lost: string[];
}

const CLOSEST = 0.34;

export const gap = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The nearest free spot around another. */
function beside(at: Spot, taken: readonly Spot[]): Spot {
  for (let ring = 1; ; ring++) {
    for (let i = 0; i < 8 * ring; i++) {
      const angle = (i / (8 * ring)) * Math.PI * 2 + 0.6;
      const spot: Spot = [at[0] + Math.cos(angle) * ring * 0.45, at[1] + Math.sin(angle) * ring * 0.45];
      if (taken.every((t) => gap(t, spot) > CLOSEST)) return spot;
    }
  }
}

// ---- Which place a stop is

/** A name without anything that's spelled in more than one way. */
const plain = (name: string) =>
  name.normalize('NFD').replace(/[\u0300-\u036f'\u2019]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '').replace(/\bno(\d)/, 'no $1');

/** Other names for the same place. The first word may say which version it's for. */
const SAME = new Map<string, string>([
  ['tin tower', 'bell tower'], ['cave of origins', 'cave of origin'], ['magma hideout', 'team magma hideout'], ['team aqua hideout', 'team hideout'], ['oras team magma hideout', 'team hideout'],
  ['foretree city', 'fortree city'], ['iccirus city', 'icirrus city'], ['mount hokulani', 'mt hokulani'], ['hokulani observatory', 'mt hokulani'], ['thrifty megamart', 'thrifty megamart site'],
  ['lake of the moone', 'lake of the sunne and moone'], ['lake of the sunne', 'lake of the sunne and moone'], ['altar of the moone', 'altar of the sunne and moone'], ['altar of the sunne', 'altar of the sunne and moone'],
  ['ilimas trial', 'verdant cavern'], ['lanas trial', 'brooklet hill'], ['kiawes trial', 'wela volcano park'], ['mallows trial', 'lush jungle'], ['sophocles trial', 'mt hokulani'],
  ['acerolas trial', 'thrifty megamart site'], ['kommo os trial', 'vast poni canyon'], ['minas trial', 'seafolk village'], ['halas grand trial', 'iki town'],
  ['spikemouth', 'spikemuth'], ['hammerlock', 'hammerlocke'], ['turfield', 'turffield'], ['foretree', 'fortree'], ['iccirus', 'icirrus'],
]);

interface Known {
  id: string;
  name: string;
  /** The first letter of its kind. */
  kind: string;
  at: Spot;
  /** What a smaller place is reached from. */
  near?: string;
  how?: string;
}

const shownIn = (tags: string | undefined, sheet: Sheet) => !tags || tags.split(' ').some((t) => sheet.tags.includes(t));

const known = new WeakMap<Sheet, Map<string, Known>>();
/** Everywhere on a region's map in this version, by name. */
function placesOf(sheet: Sheet): Map<string, Known> {
  let places = known.get(sheet);
  if (!places) {
    places = new Map();
    for (const [id, name, kind, x, y, tags] of sheet.drawn.places) if (shownIn(tags, sheet)) places.set(plain(kind === 'r' ? `route ${name}` : name), { id, name: kind === 'r' ? `Route ${name}` : name, kind, at: [x, y] });
    for (const [id, name, x, y, near, how] of sheet.drawn.more) if (!places.has(plain(name))) places.set(plain(name), { id, name, kind: 'm', at: [x, y], near, how });
    known.set(sheet, places);
  }
  return places;
}

/** The place on a region's map where a stop is. */
export function placeOf(stop: Stop, sheet: Sheet): Known | undefined {
  const places = placesOf(sheet);
  const called = (name: string) => {
    const key = plain(name);
    const same = sheet.tags.map((t) => SAME.get(`${t} ${key}`)).find(Boolean) ?? SAME.get(key);
    return places.get(key) ?? (same === undefined ? undefined : places.get(same));
  };
  const exact = called(stop.name);
  if (exact) return exact;
  const after = stop.name.split(', ')[1];
  const there = after && called(after);
  if (there) return there;
  if (stop.kind !== 'gym') return undefined;
  if (isLeague(stop)) return [...places.values()].find((p) => p.kind === 'l');
  const town = plain(stop.town ?? stop.name.replace(/( Kantonian)? Gym$/, ''));
  if (!town || town === 'gym') return undefined;
  const name = SAME.get(town) ?? town;
  return places.get(name) ?? [...places].find(([key, p]) => (p.kind === 'c' || p.kind === 't') && key.startsWith(`${name} `))?.[1];
}

// ---- Roads

interface Way {
  to: string;
  sea: boolean;
  length: number;
  /** From one end to the other, bends included. */
  points: Spot[];
}
interface Net {
  spots: Map<string, Spot>;
  joined: Map<string, Way[]>;
}

const lengthOf = (points: readonly Spot[]) => points.reduce((sum, p, i) => (i ? sum + gap(p, points[i - 1]!) : 0), 0);

function join({ joined }: Net, a: string, b: string, sea: boolean, points: Spot[]) {
  const length = lengthOf(points);
  for (const [from, to, way] of [[a, b, points], [b, a, [...points].reverse()]] as const) {
    if (!joined.has(from)) joined.set(from, []);
    joined.get(from)!.push({ to, sea, length, points: way });
  }
}

/** The shortest way from one place to another along the roads. */
function wayBetween({ spots, joined }: Net, from: string, to: string): { at: Spot; sea: boolean }[] {
  const best = new Map([[from, 0]]);
  const back = new Map<string, { from: string; way: Way }>();
  const open = new Set([from]);
  while (open.size > 0) {
    let here = '';
    for (const id of open) if (!here || best.get(id)! < best.get(here)!) here = id;
    open.delete(here);
    if (here === to) break;
    for (const way of joined.get(here) ?? []) {
      const length = best.get(here)! + way.length;
      if (length >= (best.get(way.to) ?? Infinity)) continue;
      best.set(way.to, length);
      back.set(way.to, { from: here, way });
      open.add(way.to);
    }
  }
  if (!back.has(to)) return [{ at: spots.get(to)!, sea: true }]; // no road, so straight over
  const steps: { at: Spot; sea: boolean }[] = [];
  for (let id = to; id !== from; id = back.get(id)!.from) {
    const { way } = back.get(id)!;
    steps.unshift(...way.points.slice(1).map((at) => ({ at, sea: way.sea })));
  }
  return steps;
}

export function tripOf(first: Spot | undefined, legs: { at: Spot; sea: boolean }[][]): Trip {
  const trip: Trip = { points: first ? [first] : [], lengths: first ? [0] : [], sea: first ? [false] : [], stops: first ? [0] : [], length: 0 };
  for (const leg of legs) {
    for (const { at, sea } of leg) {
      trip.length += gap(trip.points.at(-1)!, at);
      trip.points.push(at);
      trip.lengths.push(trip.length);
      trip.sea.push(sea);
    }
    trip.stops.push(trip.length);
  }
  return trip;
}

// ---- A drawn region

const spots = (line: string): Spot[] =>
  line.split(' ').map((p) => {
    const [x, y] = p.split(',');
    return [Number(x), Number(y)];
  });

const KIND: Record<string, StopKind> = { t: 'town', c: 'town', l: 'town', r: 'route' };
const shortOf = (name: string) => /^Route (\d+)$/.exec(name)?.[1] ?? name;

/** Waves wherever there's open water, always in the same spots. */
function wavesFor(edge: Edge, land: Spot[][], busy: readonly Spot[]): Spot[] {
  const waves: Spot[] = [];
  const step = Math.max(1.4, (edge.right - edge.left) / 11);
  let k = 0;
  for (let y = edge.top - step; y < edge.bottom + step; y += step * 0.62) {
    for (let x = edge.left - step; x < edge.right + step; x += step) {
      k++;
      const at: Spot = [x + Math.sin(k * 12.9) * step * 0.3, y + Math.sin(k * 7.7) * step * 0.2];
      const clear = ([dx, dy]: readonly [number, number]) => !land.some((shape) => inside([at[0] + dx, at[1] + dy], shape));
      if (k % 2 && ([[0, 0], [0.86, 0], [0.4, 0.34], [0.4, -0.34], [-0.34, 0], [1.2, 0]] as const).every(clear) && busy.every((b) => gap(b, [at[0] + 0.34, at[1]]) > 0.6)) waves.push(at);
    }
  }
  return waves;
}

/** Whichever of a game's stops are on this map. `inOrder` says which place each is, or null when it's put beside the one before. */
function drawnMap(game: Game, sheet: Sheet, inOrder: { index: number; place: Known | null }[]): Atlas {
  const { drawn } = sheet;
  const region = drawn.name;
  const places = [...placesOf(sheet).values()];
  const edge: Edge = { left: 0, top: 0, right: Math.max(drawn.wide, ...places.map((p) => p.at[0] + 1.5)), bottom: Math.max(drawn.tall, ...places.map((p) => p.at[1] + 1)) };
  const net: Net = { spots: new Map(), joined: new Map() };
  const roads: Part[] = [];
  const road = (a: string, b: string, sea: boolean, between: Spot[] = [], shown = true) => {
    const points = rounded([net.spots.get(a)!, ...between, net.spots.get(b)!]);
    join(net, a, b, sea, points);
    if (shown) roads.push({ sea, points });
  };
  for (const p of places) if (p.kind !== 'm') net.spots.set(p.id, p.at);
  const everywhere = new Map(drawn.places.map(([id, , , x, y]) => [id, [x, y] as Spot]));
  for (const [sea, line, tags] of drawn.roads) {
    if (!shownIn(tags, sheet)) continue;
    let from = '';
    let bends: Spot[] = [];
    for (const step of line.split(' ')) {
      // A place this version leaves out is only a point the road goes through.
      const bend = step.startsWith('>') ? spots(step.slice(1))[0] : net.spots.has(step) ? undefined : everywhere.get(step);
      if (bend) {
        if (from) bends.push(bend);
        continue;
      }
      if (from) road(from, step, sea, bends);
      [from, bends] = [step, []];
    }
  }

  // Stops with a place of their own come first, so a gym only stands in the middle of a town that isn't a stop itself.
  const keys = new Map<number, string>();
  const used = new Set<string>();
  const wanted = new Map(inOrder.flatMap(({ place }) => (place?.kind === 'm' ? [[place.id, place] as const] : [])));
  const addSmall = (place: Known) => {
    if (net.spots.has(place.id)) return;
    const near = places.find((p) => p.id === place.near)!;
    if (near.kind === 'm') addSmall(near);
    const taken = [...net.spots.values()];
    net.spots.set(place.id, taken.every((t) => gap(t, place.at) > CLOSEST) ? place.at : beside(place.at, taken));
    road(near.id, place.id, place.how === '~', [], place.how !== '-');
  };
  for (const place of wanted.values()) addSmall(place);
  for (const gyms of [false, true]) {
    for (const { index, place } of inOrder) {
      if ((game.stops[index]!.kind === 'gym') !== gyms || !place || used.has(place.id)) continue;
      used.add(place.id);
      keys.set(index, place.id);
    }
  }
  const lost: string[] = [];
  let before = sheet.start;
  for (const { index, place } of inOrder) {
    const own = keys.get(index);
    if (own === undefined) {
      const near = place?.id ?? before;
      const key = `stop ${index}`;
      net.spots.set(key, beside(net.spots.get(near)!, [...net.spots.values()]));
      road(near, key, false);
      keys.set(index, key);
      if (!place && game.stops[index]!.id !== 'starter') lost.push(game.stops[index]!.id);
    }
    before = keys.get(index)!;
  }

  const stops = inOrder.map(({ index, place }): MapStop => {
    const stop = game.stops[index]!;
    const at = net.spots.get(keys.get(index)!)!;
    const kind = stop.kind === 'gym' ? 'gym' : (KIND[place?.kind ?? ''] ?? 'place');
    return { index, id: stop.id, name: stop.name, short: shortOf(stop.name), kind, at, main: kind === 'gym' || kind === 'town', mark: { place: landmarkOf(stop, false, region), at: [at[0], at[1] - 0.15], size: 0.5 } };
  });
  const sights = places.filter((p) => p.kind !== 'm' && !used.has(p.id)).map((p): Sight => ({ name: p.name, short: shortOf(p.name), kind: KIND[p.kind] ?? 'place', at: p.at, main: KIND[p.kind] === 'town' }));
  const trip = tripOf(stops[0]?.at, inOrder.slice(1).map(({ index }, i) => wayBetween(net, keys.get(inOrder[i]!.index)!, keys.get(index)!)));
  const land = drawn.land.map((l) => smooth(spots(l)));
  const busy = [...net.spots.values(), ...roads.flatMap((r) => (r.sea ? r.points : []))];
  return {
    name: region, drawn: true, edge, land, lakes: drawn.lakes.map((l) => smooth(spots(l))), isles: drawn.isles.map((l) => smooth(spots(l))), rivers: drawn.rivers.map((l) => smooth(spots(l), 5, false)),
    hills: drawn.hills.flatMap(([x, y, wide, tall], i) => hill(x, y, wide, tall, i)), waves: wavesFor(edge, land, busy), compass: spots(drawn.compass)[0]!,
    marks: drawn.marks.map(([kind, x, y, size, turn]) => ({ kind, at: [x, y], size, turn })), roads, stops, sights, trip, lost,
  };
}

// ---- The automatic island

const AROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)] as const);
/** Puts each stop's drawing on the side with the most room. */
function islandStops(game: Game, at: Spot[], roads: Part[]): MapStop[] {
  const busy: Spot[] = [...at];
  for (const { points } of roads) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const steps = Math.ceil(gap(a, b) / 0.25);
      for (let k = 1; k < steps; k++) busy.push([a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]);
    }
  }
  return game.stops.map((stop, index) => {
    const place = landmarkOf(stop);
    const kind: StopKind = stop.kind === 'gym' ? 'gym' : place === 'town' || place === 'city' ? 'town' : /^Route \d+$/.test(stop.name) ? 'route' : 'place';
    const main = kind === 'gym' || kind === 'town';
    const size = main ? 0.36 : 0.27;
    let best = at[index]!;
    let room = -1;
    for (const [x, y] of AROUND) {
      const spot: Spot = [at[index]![0] + x * (size + 0.24), at[index]![1] + y * (size + 0.24)];
      const free = Math.min(...busy.map((b) => gap(b, spot)));
      if (free > room + 0.01) [best, room] = [spot, free];
    }
    busy.push(best);
    return { index, id: stop.id, name: stop.name, short: shortOf(stop.name), kind, at: at[index]!, main, mark: { place, at: best, size: Math.max(0.14, Math.min(size, room)) } };
  });
}

function islandMap(game: Game): Atlas {
  const { spots: at, edge, land, hills, waves } = islandFor(game);
  const roads: Part[] = at.length > 1 ? [{ sea: false, points: at }] : [];
  const stops = islandStops(game, at, roads);
  const trip = tripOf(at[0], at.slice(1).map((spot) => [{ at: spot, sea: false }]));
  return { name: game.name, drawn: false, edge, land, lakes: [], isles: [], rivers: [], hills, waves, marks: stops.map(({ mark }) => ({ kind: mark.place, at: mark.at, size: mark.size })), compass: null, roads, stops, sights: [], trip, lost: [] };
}

/** The maps of a game, the one it starts on first. A custom game, or one whose region has no map, gets an island made from its stops. */
export function atlasesFor(game: Game, sheets: readonly Sheet[]): Atlas[] {
  if (sheets.length === 0) return [islandMap(game)];
  const on = sheets.map((): { index: number; place: Known | null }[] => []);
  let last = 0;
  game.stops.forEach((stop, index) => {
    // Where two maps have a place of that name, it's the one the player is on already.
    let place: Known | undefined;
    for (const i of [last, ...sheets.keys()]) {
      place = placeOf(stop, sheets[i]!);
      if (!place) continue;
      last = i;
      break;
    }
    on[last]!.push({ index, place: place ?? null });
  });
  return sheets.map((sheet, i) => drawnMap(game, sheet, on[i]!));
}
