// Checks a backup file as strictly as if a stranger had written it. Anything unexpected refuses the whole file.
import { checkGame } from '../game/checkGame';
import { wholePicture } from './pictureInfo';
import { isPlainText } from './plainText';
import { PLAYER_ID } from './player';
import { CARTRIDGE_COLORS, LIMITS, PATTERNS, StoreError } from './records';
import type { Attempt, Badge, CustomGame, Death, Encounter, Position, Profile, Run, RunMember, RunRule } from './records';

export interface Backup {
  profiles: Profile[];
  custom_games: CustomGame[];
  runs: Run[];
  run_members: RunMember[];
  run_rules: RunRule[];
  attempts: Attempt[];
  encounters: Encounter[];
  deaths: Death[];
  badges: Badge[];
  positions: Position[];
  thumbnails: { id: string; type: string; data: string }[];
}

type Check = (value: unknown) => boolean;
const text = (min: number, max: number): Check => (v) =>
  typeof v === 'string' && v.trim().length >= min && Array.from(v).length <= max && isPlainText(v);
const like = (pattern: RegExp): Check => (v) => typeof v === 'string' && pattern.test(v);
const oneOf = (...values: string[]): Check => (v) => typeof v === 'string' && values.includes(v);
const maybe = (check: Check): Check => (v) => v === null || check(v);
const whole = (min: number, max: number): Check => (v) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const bool: Check = (v) => typeof v === 'boolean';
const uuid = like(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
const me: Check = (v) => v === PLAYER_ID;
const time: Check = (v) => like(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/)(v) && !Number.isNaN(Date.parse(v as string));
const place = like(PATTERNS.placeId);
const gameData: Check = (v) => {
  try {
    const { source_id: source, ...game } = v as Record<string, unknown>;
    checkGame(game);
    return (source === undefined || uuid(source)) && JSON.stringify(v).length < LIMITS.customGameBytes;
  } catch {
    return false;
  }
};

const SHAPES: Record<keyof Backup, Record<string, Check>> = {
  profiles: {
    id: me,
    username: like(/^[A-Za-z0-9_]{3,20}$/),
    display_name: text(1, LIMITS.displayName),
    avatar: maybe(like(PATTERNS.avatar)),
    avatar_color: like(PATTERNS.avatarColor),
    created_at: time,
  },
  custom_games: { id: uuid, owner_id: me, name: text(1, LIMITS.customGameName), data: gameData, updated_at: time },
  runs: {
    id: uuid,
    creator_id: me,
    name: text(1, LIMITS.runName),
    game_id: like(PATTERNS.gameId),
    game_name: text(1, LIMITS.gameName),
    game_data: maybe(gameData),
    play_style: oneOf('normal', 'nuzlocke', 'custom'),
    thumbnail: like(PATTERNS.thumbnail),
    created_at: time,
    finished_at: maybe(time),
  },
  run_members: { run_id: uuid, user_id: me, sort_order: (v) => typeof v === 'number' && Number.isFinite(v), cartridge: maybe(oneOf(...CARTRIDGE_COLORS)), joined_at: time },
  run_rules: { run_id: uuid, rule_key: like(PATTERNS.ruleKey), label: maybe(text(1, LIMITS.ruleLabel)), enabled: bool },
  attempts: {
    id: uuid,
    run_id: uuid,
    number: whole(1, 100_000),
    started_at: time,
    ended_at: maybe(time),
    end_note: maybe(text(1, LIMITS.endNote)),
  },
  encounters: {
    id: uuid,
    attempt_id: uuid,
    user_id: me,
    location_id: place,
    species: maybe(like(PATTERNS.species)),
    nickname: maybe(text(1, LIMITS.nickname)),
    level: maybe(whole(LIMITS.minLevel, LIMITS.maxLevel)),
    is_shiny: bool,
    is_extra: bool,
    state: oneOf('team', 'box', 'lost', 'released', 'missed'),
    death_id: maybe(uuid),
    released_by: maybe(uuid),
    created_at: time,
  },
  deaths: {
    id: uuid,
    attempt_id: uuid,
    encounter_id: uuid,
    caused_by: me,
    died_at: place,
    foe: maybe(text(1, LIMITS.foe)),
    created_at: time,
  },
  badges: { attempt_id: uuid, user_id: me, gym_id: place, beaten_at: time },
  positions: { attempt_id: uuid, user_id: me, location_id: place },
  thumbnails: {
    id: like(PATTERNS.thumbnail),
    type: oneOf('image/webp', 'image/jpeg', 'image/png'),
    data: (v) => like(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/)(v) && (v as string).length < LIMITS.thumbnailBytes * 1.4,
  },
};

const refuse = () => new StoreError('invalid', "This isn't a backup the app can use. Nothing was changed.");

function need(condition: unknown): asserts condition {
  if (!condition) throw refuse();
}

function unique(keys: string[]) {
  need(new Set(keys).size === keys.length);
}

export function checkBackup(file: string): Backup {
  need(file.length <= LIMITS.backupBytes);
  let value: Record<string, unknown>;
  try {
    value = JSON.parse(file) as Record<string, unknown>;
  } catch {
    throw refuse();
  }
  need(typeof value === 'object' && value !== null && value.app === 'poketracker' && value.version === 1);
  need(time(value.saved_at));
  const names = Object.keys(SHAPES) as (keyof Backup)[];
  need(Object.keys(value).every((k) => ['app', 'version', 'saved_at', ...names].includes(k)));
  for (const name of names) {
    const rows = value[name];
    const shape = SHAPES[name];
    const columns = Object.keys(shape);
    need(Array.isArray(rows));
    // Backups made before cartridges had colors.
    if (name === 'run_members') value[name] = (rows as unknown[]).map((row) => (typeof row === 'object' && row !== null && !Array.isArray(row) ? { cartridge: null, ...row } : row));
    for (const row of value[name] as unknown[]) {
      need(typeof row === 'object' && row !== null && Object.keys(row).length === columns.length);
      need(columns.every((c) => Object.hasOwn(row, c) && shape[c]!((row as Record<string, unknown>)[c])));
    }
  }
  const b = value as unknown as Backup;

  // Every row has to belong to something that's also in the file.
  need(b.profiles.length === 1);
  for (const rows of [b.custom_games, b.runs, b.attempts, b.encounters, b.deaths, b.thumbnails]) unique(rows.map((r) => r.id));
  unique(b.run_members.map((m) => m.run_id));
  unique(b.run_rules.map((r) => `${r.run_id} ${r.rule_key}`));
  unique(b.attempts.map((a) => `${a.run_id} ${a.number}`));
  unique(b.badges.map((r) => `${r.attempt_id} ${r.gym_id}`));
  unique(b.positions.map((p) => p.attempt_id));
  const runs = new Set(b.runs.map((r) => r.id));
  const attempts = new Set(b.attempts.map((a) => a.id));
  const pictures = new Set(b.thumbnails.map((t) => t.id));
  need([...b.run_members, ...b.run_rules, ...b.attempts].every((r) => runs.has(r.run_id)));
  need([...b.encounters, ...b.deaths, ...b.badges, ...b.positions].every((r) => attempts.has(r.attempt_id)));
  need(b.run_members.length === b.runs.length);
  const open = b.attempts.filter((a) => a.ended_at === null).map((a) => a.run_id);
  unique(open);
  need(open.length === b.runs.length);
  need(b.runs.every((r) => (r.game_id === 'custom') === (r.game_data !== null)));
  need(b.runs.every((r) => !r.thumbnail.startsWith('image:') || pictures.has(r.thumbnail)));
  need(b.thumbnails.every((t) => t.id.startsWith('image:')));
  for (const { type, data } of b.thumbnails) {
    const info = wholePicture(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
    need(info?.type === type && Math.max(info.width, info.height) <= LIMITS.thumbnailSide);
  }

  const deaths = new Map(b.deaths.map((d) => [d.id, d]));
  const encounters = new Map(b.encounters.map((e) => [e.id, e]));
  unique(b.encounters.filter((e) => !e.is_extra).map((e) => `${e.attempt_id} ${e.location_id}`));
  const team = new Map<string, number>();
  for (const e of b.encounters) {
    need(e.state === 'missed' || e.species !== null);
    need((e.state === 'lost') === (e.death_id !== null));
    if (e.death_id !== null) need(deaths.get(e.death_id)?.encounter_id === e.id);
    need(e.released_by === null || encounters.has(e.released_by));
    if (e.state === 'team') team.set(e.attempt_id, (team.get(e.attempt_id) ?? 0) + 1);
  }
  need([...team.values()].every((n) => n <= LIMITS.teamSize));
  need(b.deaths.every((d) => encounters.get(d.encounter_id)?.death_id === d.id && encounters.get(d.encounter_id)?.attempt_id === d.attempt_id));
  return b;
}
