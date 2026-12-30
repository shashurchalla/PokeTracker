// A run opened from its view link. It comes from outside, so all of it is checked before anything is shown.
import { isPlainText } from './plainText';
import { FIRST_COLOR } from './player';
import { LIMITS, PATTERNS } from './records';
import type { CustomGameData, Player, PlayStyle, RunRule } from './records';
import type { AttemptDetails, SharedRun } from './store';

type Row = Record<string, unknown>;

class Unexpected extends Error {}
const need = (fine: boolean) => {
  if (!fine) throw new Unexpected();
};
const text = (v: unknown, max: number): string => {
  need(typeof v === 'string' && v.length > 0 && Array.from(v).length <= max && isPlainText(v));
  return v as string;
};
const like = (v: unknown, pattern: RegExp): string => {
  need(typeof v === 'string' && pattern.test(v));
  return v as string;
};
const maybe = <T>(v: unknown, read: (v: unknown) => T): T | null => (v === null || v === undefined ? null : read(v));
const bool = (v: unknown): boolean => {
  need(typeof v === 'boolean');
  return v as boolean;
};
const whole = (min: number, max: number) => (v: unknown): number => {
  need(Number.isInteger(v) && (v as number) >= min && (v as number) <= max);
  return v as number;
};
const count = whole(1, 10_000_000);
const time = (v: unknown): string => {
  need(typeof v === 'string' && !Number.isNaN(Date.parse(v)));
  return new Date(v as string).toISOString();
};
const oneOf = <T extends string>(v: unknown, ...all: T[]): T => {
  need(all.includes(v as T));
  return v as T;
};
const rows = (v: unknown): Row[] => {
  need(Array.isArray(v) && v.every((r) => typeof r === 'object' && r !== null && !Array.isArray(r)));
  return v as Row[];
};
const place = (v: unknown) => like(v, PATTERNS.placeId);

function read(v: Row): SharedRun {
  const players = rows(v.players).map((p): Player => ({ id: String(count(p.player)), display_name: text(p.name, LIMITS.displayName), avatar: null, avatar_color: FIRST_COLOR }));
  need(players.length > 0);
  const player = (n: unknown) => {
    const id = String(count(n));
    need(players.some((p) => p.id === id));
    return id;
  };
  const attempts = rows(v.attempts).map((a): AttemptDetails => ({
    attempt: { id: `a${count(a.number)}`, run_id: 'shared', number: count(a.number), started_at: time(a.started_at), ended_at: maybe(a.ended_at, time), end_note: maybe(a.end_note, (n) => text(n, LIMITS.endNote)) },
    encounters: [], deaths: [], badges: [], positions: [], breaks: [],
  }));
  need(attempts.length > 0);
  const at = (n: unknown) => {
    const found = attempts.find((a) => a.attempt.number === n);
    need(found !== undefined);
    return found!;
  };
  const since = attempts[0]!.attempt.started_at;
  for (const e of rows(v.encounters)) {
    const a = at(e.attempt);
    a.encounters.push({
      id: `e${count(e.ref)}`, attempt_id: a.attempt.id, user_id: player(e.player), location_id: place(e.location_id), species: maybe(e.species, (s) => like(s, PATTERNS.species)),
      nickname: maybe(e.nickname, (n) => text(n, LIMITS.nickname)), level: maybe(e.level, whole(LIMITS.minLevel, LIMITS.maxLevel)), is_shiny: bool(e.is_shiny), is_extra: bool(e.is_extra),
      state: oneOf(e.state, 'team', 'box', 'lost', 'released', 'missed'), death_id: maybe(e.death, (d) => `d${count(d)}`), released_by: maybe(e.released_by, (r) => `e${count(r)}`), created_at: since,
    });
  }
  for (const d of rows(v.deaths)) {
    const a = at(d.attempt);
    a.deaths.push({ id: `d${count(d.ref)}`, attempt_id: a.attempt.id, encounter_id: `e${count(d.encounter)}`, caused_by: player(d.player), died_at: place(d.died_at), foe: maybe(d.foe, (f) => text(f, LIMITS.foe)), created_at: since });
  }
  for (const b of rows(v.badges)) {
    const a = at(b.attempt);
    a.badges.push({ attempt_id: a.attempt.id, user_id: player(b.player), gym_id: place(b.gym_id), beaten_at: since });
  }
  for (const p of rows(v.positions)) {
    const a = at(p.attempt);
    a.positions.push({ attempt_id: a.attempt.id, user_id: player(p.player), location_id: place(p.location_id) });
  }
  rows(v.rule_breaks).forEach((k, i) => {
    const a = at(k.attempt);
    a.breaks.push({
      id: `b${i}`, attempt_id: a.attempt.id, rule_key: like(k.rule_key, PATTERNS.ruleKey), offender_id: player(k.player), reported_by: '', found_by_app: false,
      location_id: maybe(k.location_id, place), note: maybe(k.note, (n) => text(n, LIMITS.ruleNote)), created_at: since,
    });
  });
  const game_data = maybe(v.game_data, (g) => {
    need(typeof g === 'object' && Array.isArray((g as CustomGameData).stops));
    return g as CustomGameData;
  });
  return {
    details: {
      run: {
        id: 'shared', creator_id: '', name: text(v.name, LIMITS.runName), game_id: like(v.game_id, PATTERNS.gameId), game_name: text(v.game_name, LIMITS.gameName), game_data,
        play_style: oneOf<PlayStyle>(v.play_style, 'normal', 'nuzlocke', 'linklock', 'custom'), thumbnail: maybe(v.thumbnail, (t) => like(t, PATTERNS.thumbnail)) ?? 'color:green',
        created_at: since, finished_at: maybe(v.finished_at, time),
      },
      members: [],
      rules: rows(v.rules).map((r): RunRule => ({ run_id: 'shared', rule_key: like(r.rule_key, PATTERNS.ruleKey), label: maybe(r.label, (l) => text(l, LIMITS.ruleLabel)), enabled: bool(r.enabled) })).sort((a, b) => a.rule_key.localeCompare(b.rule_key)),
      attempts: attempts.map((a) => a.attempt),
      players,
      me: null,
      share: null,
    },
    attempts,
  };
}

/** Undefined when anything in it is off. */
export function readShared(value: unknown): SharedRun | undefined {
  try {
    need(typeof value === 'object' && value !== null && !Array.isArray(value));
    return read(value as Row);
  } catch (error) {
    if (error instanceof Unexpected) return undefined;
    throw error;
  }
}
