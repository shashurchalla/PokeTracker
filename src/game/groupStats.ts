// Stats for runs with more than one player.
import type { AttemptDetails, Encounter, Player } from '../data/store';
import type { Game, Stop } from './checkGame';
import { nameOf } from './pokemon';
import { isAlive, isCatch, shownAt, stopName } from './progress';

/** One number for each player, in the order they joined. */
export type Counts = number[];

export interface SplitBar {
  id: string;
  label: string;
  counts: Counts;
  total: number;
}

export type LinkResult = 'alive' | 'lost' | 'missed' | 'waiting';

export interface LinkRow {
  stop: Stop;
  /** Null for a player who hasn't logged there. */
  each: (Encounter | null)[];
  result: LinkResult;
  /** What happened, or who it's waiting for. */
  note: string | null;
}

const count = (players: readonly Player[], ids: readonly string[]): Counts => players.map((p) => ids.filter((id) => id === p.id).length);

/** Places where nothing was caught in the end, for each player. A catch released with someone else's miss isn't theirs. */
const missesOf = (attempts: readonly AttemptDetails[], player: string) =>
  attempts.flatMap((a) => {
    const own = a.encounters.filter((e) => e.user_id === player);
    return own.filter((e) => !isCatch(e) && shownAt(own, e.location_id).main === e);
  });

export function groupStats(game: Game, players: readonly Player[], attempts: readonly AttemptDetails[]) {
  const deaths = attempts.flatMap((a) => a.deaths);
  const encounters = attempts.flatMap((a) => a.encounters);
  const places = [...new Set(deaths.map((d) => d.died_at))];
  return {
    caught: count(players, encounters.filter(isCatch).map((e) => e.user_id)),
    /** Deaths by the player whose Pokémon fainted. */
    deaths: count(players, deaths.map((d) => d.caused_by)),
    missed: players.map((p) => missesOf(attempts, p.id).length),
    broken: count(players, attempts.flatMap((a) => a.breaks).map((b) => b.offender_id)),
    byLocation: places
      .map((id): SplitBar => {
        const here = deaths.filter((d) => d.died_at === id);
        return { id, label: stopName(game, id), counts: count(players, here.map((d) => d.caused_by)), total: here.length };
      })
      .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label)),
  };
}

/** The first encounter of each player at each stop where anyone has one, in the game's order. */
export function sideBySide(game: Game, players: readonly Player[], attempt: AttemptDetails): { stop: Stop; each: (Encounter | null)[] }[] {
  return game.stops.flatMap((stop) => {
    const here = attempt.encounters.filter((e) => e.location_id === stop.id && !e.is_extra);
    return here.length === 0 ? [] : [{ stop, each: players.map((p) => here.find((e) => e.user_id === p.id) ?? null) }];
  });
}

export const monName = (e: Pick<Encounter, 'nickname' | 'species'>) => e.nickname ?? nameOf(e.species);

/** Joins names the way they're said: "You, Mika and Theo". */
export const listNames = (names: readonly string[]) => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** Every link of an attempt and how it's doing. `who` gives a player's name, or "You". */
export function linkRows(game: Game, players: readonly Player[], attempt: AttemptDetails, who: (id: string) => string): LinkRow[] {
  const whose = (id: string) => (who(id) === 'You' ? 'Your' : `${who(id)}'s`);
  return sideBySide(game, players, attempt).map(({ stop, each }): LinkRow => {
    const logged = each.filter((e) => e !== null);
    const miss = logged.find((e) => e.state === 'missed');
    const dead = logged.find((e) => e.state === 'lost');
    if (miss) return { stop, each, result: 'missed', note: `${who(miss.user_id)} missed the encounter.` };
    if (dead) {
      const death = attempt.deaths.find((d) => d.id === dead.death_id);
      const first = death && attempt.encounters.find((e) => e.id === death.encounter_id);
      return { stop, each, result: 'lost', note: death && first ? `${whose(first.user_id)} ${monName(first)} fainted${death.foe ? ` to ${death.foe}` : ` at ${stopName(game, death.died_at)}`}.` : null };
    }
    const missing = players.filter((_, i) => each[i] === null);
    if (missing.length > 0) return { stop, each, result: 'waiting', note: `Waiting for ${listNames(missing.map((p) => (who(p.id) === 'You' ? 'you' : who(p.id))))}.` };
    return { stop, each, result: logged.some(isAlive) ? 'alive' : 'missed', note: null };
  });
}

/** How many whole links an attempt has had, and how many of them were lost. */
export function linkTotals(game: Game, players: readonly Player[], attempt: AttemptDetails): { links: number; lost: number } {
  const rows = linkRows(game, players, attempt, (id) => id);
  const lost = rows.filter((r) => r.result === 'lost').length;
  return { links: lost + rows.filter((r) => r.result === 'alive').length, lost };
}
