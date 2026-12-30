import type { AttemptDetails } from '../data/store';
import type { Game } from './checkGame';
import { beatenIn, countBadges, isCatch, shownAt, stopName } from './progress';

export interface Bar {
  label: string;
  value: number;
}

export interface SoloStats {
  caught: number;
  lost: number;
  /** Locations where nothing was caught in the end. */
  missed: number;
  /** The most badges in any one attempt. */
  badges: number;
  lostByAttempt: Bar[];
  lostByLocation: Bar[];
}

const MOST_LOCATIONS = 5;

export function soloStats(game: Game, attempts: readonly AttemptDetails[]): SoloStats {
  const encounters = attempts.flatMap((a) => a.encounters);
  const places = new Map<string, number>();
  for (const d of attempts.flatMap((a) => a.deaths)) places.set(d.died_at, (places.get(d.died_at) ?? 0) + 1);
  const bars = [...places].map(([id, value]) => ({ label: stopName(game, id), value })).sort((a, b) => b.value - a.value);
  const rest = bars.slice(MOST_LOCATIONS - 1);
  const lostByLocation =
    bars.length > MOST_LOCATIONS
      ? [...bars.slice(0, MOST_LOCATIONS - 1), { label: 'Elsewhere', value: rest.reduce((sum, b) => sum + b.value, 0) }]
      : bars;
  return {
    caught: encounters.filter(isCatch).length,
    lost: encounters.filter((e) => e.state === 'lost').length,
    missed: attempts.reduce((sum, a) => sum + a.encounters.filter((e) => shownAt(a.encounters, e.location_id).main === e && !isCatch(e)).length, 0),
    badges: Math.max(0, ...attempts.map((a) => countBadges(game, beatenIn(a)))),
    lostByAttempt: attempts.map((a) => ({ label: `Attempt ${a.attempt.number}`, value: a.deaths.length })),
    lostByLocation,
  };
}
