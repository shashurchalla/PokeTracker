// Everything there is to draw for a game: its region's coast and roads, a place for every stop, and the way between them.
import type { Place } from '../art/places';
import type { Game } from '../game/games';
import { landmarkOf } from '../game/landmarks';
import { HOENN } from './hoenn';
import { islandFor } from './island';
import type { Part, Trip } from './trip';

export type Spot = [number, number];
export interface Edge {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface MapStop {
  id: string;
  at: Spot;
  /** The drawing beside it. */
  mark: { place: Place; at: Spot; size: number };
  /** Towns and gyms, whose names are shown first. */
  main: boolean;
}
export interface Atlas {
  /** False for the automatic island. */
  drawn: boolean;
  edge: Edge;
  /** Coasts, each a closed line. */
  land: Spot[][];
  hills: Spot[][];
  waves: Spot[];
  roads: Part[];
  stops: MapStop[];
  trip: Trip;
  /** Stops the region's map doesn't know, which are put next to the stop before them. */
  lost: string[];
}

/** A region as it's drawn by hand. */
export interface Region {
  edge: Edge;
  land: Spot[][];
  hills: Spot[][];
  waves: Spot[];
  /** Every place, by the id its stops have. */
  places: ReadonlyMap<string, Spot>;
  /** Other ids for the same place. */
  same: ReadonlyMap<string, string>;
  /** Which places are joined. The third is true over water. */
  ways: readonly (readonly [string, string, boolean])[];
}

const REGIONS = new Map<string, Region>([['Hoenn', HOENN]]);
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

interface Net {
  spots: Map<string, Spot>;
  joined: Map<string, { to: string; sea: boolean; length: number }[]>;
}

function join({ spots, joined }: Net, a: string, b: string, sea: boolean) {
  const [from, to] = [spots.get(a), spots.get(b)];
  if (!from || !to) throw new Error(`Nothing is drawn for ${a} or ${b}`);
  const length = gap(from, to);
  for (const [one, other] of [[a, b], [b, a]] as const) {
    if (!joined.has(one)) joined.set(one, []);
    joined.get(one)!.push({ to: other, sea, length });
  }
}

/** The shortest way from one place to another along the roads. */
function wayBetween({ spots, joined }: Net, from: string, to: string): { at: Spot; sea: boolean }[] {
  const best = new Map([[from, 0]]);
  const back = new Map<string, { from: string; sea: boolean }>();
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
      back.set(way.to, { from: here, sea: way.sea });
      open.add(way.to);
    }
  }
  if (!back.has(to)) return [{ at: spots.get(to)!, sea: true }]; // no road, so straight over
  const steps: { at: Spot; sea: boolean }[] = [];
  for (let id = to; id !== from; id = back.get(id)!.from) steps.unshift({ at: spots.get(id)!, sea: back.get(id)!.sea });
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

const AROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)] as const);
/** Puts each stop's drawing on the side with the most room. */
function marksFor(game: Game, region: string, spots: Spot[], roads: Part[]): MapStop[] {
  const busy: Spot[] = [...spots];
  for (const { points } of roads) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const steps = Math.ceil(gap(a, b) / 0.25);
      for (let k = 1; k < steps; k++) busy.push([a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]);
    }
  }
  return game.stops.map((stop, i) => {
    const place = landmarkOf(stop, false, region);
    const main = stop.kind === 'gym' || place === 'town' || place === 'city';
    const size = main ? 0.36 : 0.27;
    const at = spots[i]!;
    let best: Spot = at;
    let room = -1;
    for (const [x, y] of AROUND) {
      const spot: Spot = [at[0] + x * (size + 0.24), at[1] + y * (size + 0.24)];
      const free = Math.min(...busy.map((b) => gap(b, spot)));
      if (free > room + 0.01) [best, room] = [spot, free];
    }
    busy.push(best);
    return { id: stop.id, at, main, mark: { place, at: best, size: Math.max(0.14, Math.min(size, room)) } };
  });
}

function drawnMap(game: Game, name: string, region: Region): Atlas {
  const net: Net = { spots: new Map(region.places), joined: new Map() };
  for (const [a, b, sea] of region.ways) join(net, a, b, sea);
  const lost: string[] = [];
  const used = new Set<string>();
  const keys = game.stops.map((stop, i) => {
    const known = region.places.has(stop.id) ? stop.id : region.same.get(stop.id);
    if (known && !used.has(known)) {
      used.add(known);
      return known;
    }
    lost.push(stop.id);
    return `lost ${i}`;
  });
  keys.forEach((key, i) => {
    if (net.spots.has(key)) return;
    const near = keys[i - 1] ?? keys.find((k) => net.spots.has(k)) ?? region.places.keys().next().value!;
    net.spots.set(key, beside(net.spots.get(near)!, [...net.spots.values()]));
    join(net, near, key, false);
  });
  const spots = keys.map((key) => net.spots.get(key)!);
  const roads = region.ways.map(([a, b, sea]): Part => ({ sea, points: [region.places.get(a)!, region.places.get(b)!] }));
  const trip = tripOf(spots[0], keys.slice(1).map((key, i) => wayBetween(net, keys[i]!, key)));
  return { drawn: true, edge: region.edge, land: region.land, hills: region.hills, waves: region.waves, roads, stops: marksFor(game, name, spots, roads), trip, lost };
}

const made = new WeakMap<Game, Atlas>();

/** The map for a game. Regions that aren't drawn, and custom games, get an island made from their stops. */
export function atlasFor(game: Game, regionName: string | undefined): Atlas {
  const before = made.get(game);
  if (before) return before;
  const region = REGIONS.get(regionName ?? '');
  let atlas: Atlas;
  if (region) atlas = drawnMap(game, regionName!, region);
  else {
    const island = islandFor(game);
    const roads: Part[] = island.spots.length > 1 ? [{ sea: false, points: island.spots }] : [];
    const trip = tripOf(island.spots[0], island.spots.slice(1).map((at) => [{ at, sea: false }]));
    atlas = { drawn: false, edge: island.edge, land: island.land, hills: island.hills, waves: island.waves, roads, stops: marksFor(game, '', island.spots, roads), trip, lost: [] };
  }
  made.set(game, atlas);
  return atlas;
}
