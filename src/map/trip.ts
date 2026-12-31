// The way through a game: one long line over the map, passing every stop in order.
import type { Spot } from './atlas';

export interface Trip {
  points: Spot[];
  /** How far along each point is. */
  lengths: number[];
  /** Whether the part up to each point crosses water. */
  sea: boolean[];
  /** How far along each stop is. */
  stops: number[];
  length: number;
}

export interface Part {
  sea: boolean;
  points: Spot[];
}

const NOWHERE: Spot = [0, 0];

/** The first point that's at least this far along. */
function find({ lengths }: Trip, l: number): number {
  let [low, high] = [0, lengths.length - 1];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (lengths[middle]! < l) low = middle + 1;
    else high = middle;
  }
  return low;
}

const keep = (trip: Trip, l: number) => Math.min(trip.length, Math.max(0, Number.isFinite(l) ? l : 0));

/** Where something is once it has gone this far. */
export function along(trip: Trip, distance: number): Spot {
  const l = keep(trip, distance);
  const i = find(trip, l);
  const to = trip.points[i];
  const from = trip.points[i - 1];
  if (!to || !from) return to ?? NOWHERE;
  const span = trip.lengths[i]! - trip.lengths[i - 1]!;
  const t = span > 0 ? (l - trip.lengths[i - 1]!) / span : 1;
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}

/** The way so far, in parts over land and over water. */
export function reached(trip: Trip, distance: number): Part[] {
  const l = keep(trip, distance);
  const end = find(trip, l);
  const parts: Part[] = [];
  for (let i = 1; i <= end; i++) {
    const sea = trip.sea[i]!;
    let part = parts.at(-1);
    if (!part || part.sea !== sea) parts.push((part = { sea, points: [trip.points[i - 1]!] }));
    part.points.push(i === end ? along(trip, l) : trip.points[i]!);
  }
  return parts;
}

/** How many seconds it takes to go this far. */
export const sailTime = (distance: number): number => (distance ? Math.min(3.9, 0.55 + Math.abs(distance) / 10.5) : 0);
