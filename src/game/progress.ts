import type { AttemptDetails, Encounter } from '../data/store';
import type { Game, Stop } from './checkGame';

export type Gym = Stop & { cap: number };

export const gymsOf = (game: Game): Gym[] => game.stops.filter((s): s is Gym => s.kind === 'gym');
export const isLeague = (stop: Stop) => stop.type === 'league';
export const leaderOf = (stop: Stop) => stop.leader ?? stop.name;

/** The first gym that hasn't been beaten. Its cap is the current cap. */
export const nextGym = (game: Game, beaten: ReadonlySet<string>): Gym | null =>
  gymsOf(game).find((g) => !beaten.has(g.id)) ?? null;

/** Gyms that give a badge. The league is a last battle, not a badge. */
export const badgeGyms = (game: Game) => gymsOf(game).filter((g) => !isLeague(g));
export const countBadges = (game: Game, beaten: ReadonlySet<string>) => badgeGyms(game).filter((g) => beaten.has(g.id)).length;

/** Beating this ends the story: the league, or the last gym in a game without one. */
export function isLastBattle(game: Game, stop: Stop): boolean {
  const gyms = gymsOf(game);
  return isLeague(stop) || (!gyms.some(isLeague) && gyms.at(-1)?.id === stop.id);
}

export const stopName = (game: Game, id: string) => game.stops.find((s) => s.id === id)?.name ?? 'Somewhere else';
export const isAlive = (e: Encounter) => e.state === 'team' || e.state === 'box';
export const isCatch = (e: Encounter) => e.state !== 'missed';

/** What a location shows: the first Pokémon caught there, or its null encounter when nothing was. `more` counts the other catches. */
export function shownAt(encounters: readonly Encounter[], locationId: string): { main: Encounter | undefined; more: number } {
  const here = encounters.filter((e) => e.location_id === locationId);
  const caught = here.filter(isCatch);
  return { main: caught[0] ?? here[0], more: Math.max(0, caught.length - 1) };
}

export const beatenIn = (attempt: AttemptDetails) => new Set(attempt.badges.map((b) => b.gym_id));

/**
 * How far along the route a run is, from 0 to 1: the player's spot or the last gym they beat, whichever is further.
 * Going back to an earlier place doesn't undo a gym.
 */
export function routeDone(game: Game, spot: string | null, beaten: ReadonlySet<string>, finished = false): number {
  if (finished) return 1;
  const at = game.stops.findIndex((s) => s.id === spot);
  const gym = game.stops.reduce((last, s, i) => (s.kind === 'gym' && beaten.has(s.id) ? i : last), -1);
  return game.stops.length === 0 ? 0 : Math.max(0, at, gym + 1) / game.stops.length;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n === 0 ? 'no' : n} ${n === 1 ? one : many}`;
