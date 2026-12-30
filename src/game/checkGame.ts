// Checks a game's data before it's used, whoever it came from. Matches data/games/game.schema.json.

import { isPlainText } from '../data/plainText';

export interface Stop {
  id: string;
  name: string;
  kind: 'location' | 'gym';
  /** The highest level the leader uses. Only gyms have one, and every gym has one. */
  cap?: number;
  leader?: string;
  town?: string;
  type?: string;
  badge?: string;
}

export interface Game {
  id: string;
  name: string;
  region?: string;
  source?: string;
  note?: string;
  stops: Stop[];
}

export const MAX_STOPS = 600;
const ID = /^[a-z0-9-]{1,60}$/;

function checkFields(value: unknown, required: string[], limits: Record<string, number>, others: string[]): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('Not a game.');
  const row = value as Record<string, unknown>;
  for (const key of required) if (!Object.hasOwn(row, key)) throw new Error(`Missing ${key}.`);
  for (const key of Object.keys(row)) {
    const limit = Object.hasOwn(limits, key) ? limits[key]! : null;
    if (limit === null) {
      if (!others.includes(key)) throw new Error('Something unexpected is in this game.');
    } else if (typeof row[key] !== 'string' || Array.from(row[key]).length > limit) throw new Error(`${key} is too long.`);
    else if (!isPlainText(row[key])) throw new Error(`${key} has something in it that isn't text.`);
  }
  return row;
}

/** Returns the game, or throws if anything in it is unexpected. */
export function checkGame(value: unknown): Game {
  const game = checkFields(value, ['id', 'name', 'stops'], { id: 60, name: 40, region: 40, source: 200, note: 200 }, ['stops']);
  if (!ID.test(game.id as string) || !(game.name as string).trim()) throw new Error('The game needs a name.');
  if (!Array.isArray(game.stops) || game.stops.length > MAX_STOPS) throw new Error(`A route can have up to ${MAX_STOPS} stops.`);
  const ids = new Set<string>();
  for (const item of game.stops as unknown[]) {
    const limits = { id: 60, name: 60, leader: 40, town: 40, type: 20, badge: 40 };
    const stop = checkFields(item, ['id', 'name', 'kind'], limits, ['kind', 'cap']);
    if (!ID.test(stop.id as string) || ids.has(stop.id as string)) throw new Error('Two stops share an id.');
    ids.add(stop.id as string);
    if (!(stop.name as string).trim()) throw new Error('Every stop needs a name.');
    if (stop.kind !== 'location' && stop.kind !== 'gym') throw new Error('A stop is a location or a gym.');
    const hasCap = Object.hasOwn(stop, 'cap');
    if (stop.kind === 'gym' && !hasCap) throw new Error('Every gym needs a level.');
    if (hasCap && (!Number.isInteger(stop.cap) || (stop.cap as number) < 1 || (stop.cap as number) > 100)) {
      throw new Error('Levels go from 1 to 100.');
    }
  }
  return game as unknown as Game;
}
