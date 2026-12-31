// Saves to the player's account. Everything read is also kept on the device, so it can be read without a connection.
import { checkBackup } from './backup';
import type { Backup } from './backup';
import {
  checkColor, checkFinished, checkGameData, checkLevel, checkLiving, checkPicture, checkRule, checkRules, checkRunStyle, checkYesNo, cleanText,
  cleanFriendCode, fromBase64, invalid, matching, optionalText, refuse, toBase64,
} from './checks';
import { newId } from './ids';
import { listen } from './live';
import { copies, savedLogin } from './localStore';
import { wholePicture } from './pictureInfo';
import { PLAYER_ID } from './player';
import { LIMITS, PATTERNS, StoreError } from './records';
import type { Attempt, Badge, CartridgeColor, CustomGame, Death, Encounter, Invite, Player, Position, Profile, RuleBreak, Run, RunMember, RunRule } from './records';
import { cleanName, nameProblem } from './accountRules';
import { ask, explain, offline, server } from './server';
import { readShared } from './shared';
import type { AttemptDetails, BroughtIn, RunDetails, RunSummary, Store } from './store';

const RUN = 'id, creator_id, name, game_id, game_name, game_data, play_style, thumbnail, created_at, finished_at';
const MEMBER = 'run_id, user_id, sort_order, cartridge, joined_at';
const RULE = 'run_id, rule_key, label, enabled';
const ATTEMPT = 'id, run_id, number, started_at, ended_at, end_note';
const ENCOUNTER = 'id, attempt_id, user_id, location_id, species, nickname, level, is_shiny, is_extra, state, death_id, released_by, created_at';
const DEATH = 'id, attempt_id, encounter_id, caused_by, died_at, foe, created_at';
const BADGE = 'attempt_id, user_id, gym_id, beaten_at';
const POSITION = 'attempt_id, user_id, location_id';
const BREAK = 'id, attempt_id, rule_key, offender_id, reported_by, found_by_app, location_id, note, created_at';
const INVITE = 'id, run_id, from_user, to_user, from_name, run_name, game_name, created_at';
const PLAYER = 'id, display_name, avatar, avatar_color';
const PROGRESS = `encounters!encounters_attempt_id_fkey(${ENCOUNTER}), deaths!deaths_attempt_id_fkey(${DEATH}), badges(${BADGE}), positions(${POSITION}), rule_breaks(${BREAK})`;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const PICTURES = 'thumbnails';

type AttemptRow = Attempt & { encounters: Encounter[]; deaths: Death[]; badges: Badge[]; positions: Position[]; rule_breaks: RuleBreak[] };

const TIMES = ['created_at', 'finished_at', 'joined_at', 'started_at', 'ended_at', 'beaten_at', 'updated_at'];
/** The database writes times another way. The app only knows one. */
function tidy<T extends object>(row: T): T {
  const out = { ...row } as Record<string, unknown>;
  for (const key of TIMES) if (typeof out[key] === 'string') out[key] = new Date(out[key]).toISOString();
  return out as T;
}
const by = (field: string) => (a: object, b: object) => String((a as Record<string, unknown>)[field]).localeCompare(String((b as Record<string, unknown>)[field]));
/** Sorted while the times still have all their digits. */
const sorted = <T extends object>(rows: T[], field: string) => [...rows].sort(by(field)).map(tidy);

// ---------------------------------------------------------------- without a connection

let reachable = true;
const listeners = new Set<() => void>();
/** False while the app is showing copies, because the server couldn't be reached. */
export const connection = {
  isUp: () => reachable,
  watch(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
function setReachable(up: boolean) {
  if (up === reachable) return;
  reachable = up;
  listeners.forEach((listener) => listener());
}

function me(): string {
  const id = savedLogin.userId();
  if (!id) throw offline();
  return id;
}

/** Asks the server and keeps the answer. Without a connection, gives the last one. */
async function load<T>(key: string, work: () => Promise<T>): Promise<T> {
  const who = me();
  try {
    const value = await work();
    setReachable(true);
    void copies.keep(who, key, value);
    return value;
  } catch (error) {
    const problem = explain(error);
    if (problem.code !== 'unavailable') throw problem;
    const copy = (await copies.get(who, key)) as T | undefined;
    if (copy === undefined) throw problem;
    setReachable(false);
    return copy;
  }
}

/** Every change needs a connection. */
async function change<T extends { error: unknown; status?: number }>(request: () => PromiseLike<T>): Promise<T> {
  try {
    const answer = await ask(request());
    setReachable(true);
    return answer;
  } catch (error) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) setReachable(false);
    throw error;
  }
}

/** The database quietly changes nothing when a row isn't yours to change, so say it. */
async function changeOne(request: () => PromiseLike<{ data: unknown[] | null; error: unknown; status?: number }>, otherwise: string): Promise<void> {
  const { data } = await change(request);
  if (!data?.length) throw refuse(otherwise);
}

const call = async <T>(name: string, values: Record<string, unknown> = {}): Promise<T> => (await change(() => server().rpc(name, values))).data as T;
const idOf = (value: unknown, message: string) => {
  if (typeof value !== 'string' || !UUID.test(value)) throw refuse(message);
  return value;
};
const NO_RUN = "That run isn't in your account.";
const NO_ATTEMPT = "That attempt isn't in your account.";
const GONE = 'That Pokémon is already gone.';
const CLOSED = "You can't change this attempt.";
const run = (id: string) => idOf(id, NO_RUN);
const attempt = (id: string) => idOf(id, CLOSED);

// ---------------------------------------------------------------- reading

async function fetchRun(runId: string): Promise<RunDetails> {
  const { data } = await ask(
    server().from('runs').select(`${RUN}, run_members(${MEMBER}, profiles(${PLAYER})), run_rules(${RULE}), attempts(${ATTEMPT}), run_shares(token)`).eq('id', run(runId)).maybeSingle(),
  );
  if (!data) throw refuse(NO_RUN);
  const { run_members, run_rules, attempts, run_shares, ...rest } = data as unknown as Run & {
    run_members: (RunMember & { profiles: Player })[]; run_rules: RunRule[]; attempts: Attempt[]; run_shares: { token: string } | null;
  };
  // The same order as on the shared page. The creator can change, but who joined first can't.
  const joined = [...run_members].sort((a, b) => a.joined_at.localeCompare(b.joined_at) || a.user_id.localeCompare(b.user_id));
  return {
    run: tidy(rest), players: joined.map((m) => m.profiles), me: me(), share: run_shares?.token ?? null,
    members: joined.map(({ profiles: _profile, ...member }) => tidy(member)), rules: run_rules.sort(by('rule_key')), attempts: attempts.sort((a, b) => a.number - b.number).map(tidy),
  };
}

const progressOf = ({ encounters, deaths, badges, positions, rule_breaks, ...rest }: AttemptRow): AttemptDetails => ({
  attempt: tidy(rest),
  encounters: sorted(encounters, 'created_at'),
  deaths: sorted(deaths, 'created_at'),
  badges: sorted(badges, 'beaten_at'),
  positions,
  breaks: sorted(rule_breaks, 'created_at'),
});

async function fetchAttempt(attemptId: string): Promise<AttemptDetails> {
  const { data } = await ask(server().from('attempts').select(`${ATTEMPT}, ${PROGRESS}`).eq('id', idOf(attemptId, NO_ATTEMPT)).maybeSingle());
  if (!data) throw refuse(NO_ATTEMPT);
  return progressOf(data as unknown as AttemptRow);
}

async function fetchRuns(): Promise<RunSummary[]> {
  const who = me();
  const { data } = await ask(
    server()
      .from('runs')
      .select(`${RUN}, run_members(${MEMBER}), attempts(${ATTEMPT}, badges(${BADGE}), positions(${POSITION}))`)
      .is('attempts.ended_at', null)
      .order('created_at', { ascending: false })
      .order('id'),
  );
  const rows = data as unknown as (Run & { run_members: RunMember[]; attempts: (Attempt & { badges: Badge[]; positions: Position[] })[] })[];
  return rows.flatMap(({ run_members, attempts, ...rest }) => {
    const member = run_members.find((m) => m.user_id === who);
    const open = attempts[0];
    if (!member || !open) return [];
    const { badges, positions, ...openAttempt } = open;
    return [{
      run: tidy(rest),
      member: tidy(member),
      attempt: tidy(openAttempt),
      position: positions.find((p) => p.user_id === who) ?? null,
      badges: badges.filter((b) => b.user_id === who).map((b) => b.gym_id),
      players: run_members.length,
    }];
  });
}

const getRun = (runId: string) => load(`game ${runId}`, () => fetchRun(runId));
const getAttempt = (attemptId: string) => load(`progress ${attemptId}`, () => fetchAttempt(attemptId));

/** Copies the newest runs in the background, so they open without a connection even if they weren't opened here before. */
async function copyAhead(runs: RunSummary[]) {
  const who = me();
  for (const { run: { id }, attempt: { id: open } } of runs.slice(0, 10)) {
    if (!reachable || savedLogin.userId() !== who) return;
    const kept = (await copies.get(who, `game ${id}`)) as RunDetails | undefined;
    const { attempts } = kept?.attempts.some((a) => a.id === open) ? kept : await getRun(id);
    // All of them, because a run only opens when none is missing. Each is only copied once.
    for (const a of attempts) {
      if (!reachable || savedLogin.userId() !== who) return;
      if ((await copies.get(who, `progress ${a.id}`)) === undefined) await getAttempt(a.id);
    }
  }
}

// ---------------------------------------------------------------- pictures

const pathOf = (thumbnail: string) => thumbnail.slice('image:'.length);

/** Deletes the player's pictures that no run shows, apart from new ones that may be about to be used. */
async function dropUnused(): Promise<void> {
  const who = me();
  const [{ data: files }, { data: runs }] = await Promise.all([
    ask(server().storage.from(PICTURES).list(who, { limit: 200 })),
    ask(server().from('runs').select('thumbnail')),
  ]);
  const used = new Set((runs as { thumbnail: string }[]).map((r) => r.thumbnail));
  const old = (files ?? []).filter((f) => !used.has(`image:${who}/${f.name}`) && Date.now() - Date.parse(f.created_at ?? '') > 600_000);
  if (old.length) await ask(server().storage.from(PICTURES).remove(old.map((f) => `${who}/${f.name}`)));
}

async function savePicture(picture: Blob): Promise<string> {
  const data = await checkPicture(picture);
  const who = me();
  await dropUnused().catch(() => {});
  const path = `${who}/${newId()}.webp`;
  try {
    await change(() => server().storage.from(PICTURES).upload(path, data, { contentType: picture.type, upsert: false }));
  } catch (error) {
    const cause = (error as StoreError).cause as { message?: string } | undefined;
    if (/row-level security/i.test(cause?.message ?? '')) throw refuse('You have as many pictures saved as you can. Use a color, or change one of the others first.');
    throw error;
  }
  void copies.keep(who, `picture ${path}`, { type: picture.type, data });
  return `image:${path}`;
}

async function openPicture(thumbnail: string): Promise<Blob | null> {
  if (!PATTERNS.thumbnail.test(thumbnail) || !thumbnail.startsWith('image:')) return null;
  const who = me();
  const path = pathOf(thumbnail);
  const copy = (await copies.get(who, `picture ${path}`)) as { type: string; data: ArrayBuffer } | undefined;
  if (copy) return new Blob([copy.data], { type: copy.type });
  const { data: file } = await ask(server().storage.from(PICTURES).download(path));
  const data = await file!.arrayBuffer();
  // Anyone can go around the app, so go by what's inside.
  const info = wholePicture(new Uint8Array(data));
  if (!info || Math.max(info.width, info.height) > LIMITS.thumbnailSide) return null;
  void copies.keep(who, `picture ${path}`, { type: info.type, data });
  return new Blob([data], { type: info.type });
}

/** Every picture the player has saved. */
export async function deletePictures(who: string): Promise<void> {
  const { data } = await ask(server().storage.from(PICTURES).list(who, { limit: 200 }));
  if (data?.length) await ask(server().storage.from(PICTURES).remove(data.map((f) => `${who}/${f.name}`)));
}

// ---------------------------------------------------------------- backups

async function writeBackup(): Promise<string> {
  const who = me();
  const [profile, games, runs] = await Promise.all([fetchProfile(), fetchGames(), fetchRuns()]);
  const mine = <T extends object>(row: T): T => {
    const out = { ...row } as Record<string, unknown>;
    for (const key of ['user_id', 'caused_by', 'creator_id', 'owner_id']) if (out[key] === who) out[key] = PLAYER_ID;
    return out as T;
  };
  const backup: Backup = {
    profiles: [{ ...profile, id: PLAYER_ID }], custom_games: games.filter((g) => g.owner_id === who).map(mine),
    runs: [], run_members: [], run_rules: [], attempts: [], encounters: [], deaths: [], badges: [], positions: [], thumbnails: [],
  };
  const pictures = new Map<string, string>();
  for (const { run: { id } } of runs) {
    const [details, { data }] = await Promise.all([fetchRun(id), ask(server().from('attempts').select(`${ATTEMPT}, ${PROGRESS}`).eq('run_id', id))]);
    // A backup holds the runs played alone. Friends' catches aren't theirs to take along, and a linklock is nothing without them.
    if (details.members.length > 1 || details.run.play_style === 'linklock') continue;
    let { thumbnail } = details.run;
    if (thumbnail.startsWith('image:')) {
      let id = pictures.get(thumbnail);
      if (id === undefined) {
        const picture = await openPicture(thumbnail).catch((error: unknown) => {
          // One that's gone is left out. With the connection lost, the backup would be missing it for no reason.
          if ([400, 404].includes(((error as StoreError).cause as { status?: number } | undefined)?.status ?? 0)) return null;
          throw error;
        });
        id = picture ? thumbnail.replace(who, PLAYER_ID) : 'color:green';
        if (picture) backup.thumbnails.push({ id, type: picture.type, data: toBase64(await picture.arrayBuffer()) });
        pictures.set(thumbnail, id);
      }
      thumbnail = id;
    }
    backup.runs.push(mine({ ...details.run, thumbnail }));
    backup.run_members.push(...details.members.map(mine));
    backup.run_rules.push(...details.rules);
    for (const row of data as unknown as AttemptRow[]) {
      const { attempt: a, encounters, deaths, badges, positions } = progressOf(row);
      backup.attempts.push(a);
      backup.encounters.push(...encounters.map(mine));
      backup.deaths.push(...deaths.map(mine));
      backup.badges.push(...badges.map(mine));
      backup.positions.push(...positions.map(mine));
    }
  }
  return JSON.stringify({ app: 'poketracker', version: 1, saved_at: new Date().toISOString(), ...backup });
}

async function setCartridge(runId: string, color: CartridgeColor | null): Promise<void> {
  const cartridge = checkColor(color);
  await changeOne(() => server().from('run_members').update({ cartridge }).eq('run_id', run(runId)).eq('user_id', me()).select('run_id'), NO_RUN);
}

/** Gives a run that was just copied the color it had. The run is safe by then, so a color that's lost on the way isn't worth an error. */
async function keepColor(runId: string, find: () => Promise<CartridgeColor | null | undefined>): Promise<void> {
  try {
    const color = await find();
    if (color) await setCartridge(runId, color);
  } catch {
    // It keeps the color of its play style.
  }
}

async function bringIn(text: string): Promise<BroughtIn> {
  const b = checkBackup(text);
  const sources = [...b.runs, ...b.custom_games].map((x) => x.id);
  const there = new Set(sources.length ? await call<string[]>('already_imported', { p_sources: sources }) : []);
  for (const game of b.custom_games) if (!there.has(game.id)) await call('import_game', { p_source: game.id, p_name: game.name, p_data: game.data });
  const pictures = new Map<string, string>();
  let added = 0;
  // Oldest first, so a connection lost half way leaves the newest for the next try.
  for (const r of [...b.runs].sort(by('created_at'))) {
    if (there.has(r.id)) continue;
    let { thumbnail } = r;
    const picture = b.thumbnails.find((t) => t.id === thumbnail);
    if (picture) {
      thumbnail = pictures.get(picture.id) ?? (await savePicture(new Blob([fromBase64(picture.data)], { type: picture.type })));
      pictures.set(picture.id, thumbnail);
    }
    const attempts = b.attempts.filter((a) => a.run_id === r.id);
    const ids = new Set(attempts.map((a) => a.id));
    const inRun = <T extends { attempt_id: string }>(rows: T[]) => rows.filter((row) => ids.has(row.attempt_id));
    const made = await call<string | null>('import_run', {
      p: {
        run: { ...r, thumbnail },
        sort_order: b.run_members.find((m) => m.run_id === r.id)?.sort_order ?? 0,
        rules: b.run_rules.filter((rule) => rule.run_id === r.id),
        attempts,
        encounters: inRun(b.encounters),
        deaths: inRun(b.deaths),
        badges: inRun(b.badges),
        positions: inRun(b.positions),
      },
    });
    if (made) {
      added++;
      await keepColor(made, async () => b.run_members.find((m) => m.run_id === r.id)?.cartridge);
    }
  }
  // The picture too, unless the account has one.
  const { avatar, avatar_color } = b.profiles[0]!;
  if (avatar && !(await fetchProfile()).avatar) await updateProfile({ avatar, avatar_color });
  return { added, already: b.runs.length - added };
}

// ---------------------------------------------------------------- profile and games

async function fetchProfile(): Promise<Profile> {
  const { data } = await ask(server().from('profiles').select('id, display_name, avatar, avatar_color, created_at').eq('id', me()).single());
  return { ...tidy(data as Omit<Profile, 'username'>), username: 'player' };
}

async function updateProfile(changes: Parameters<Store['updateProfile']>[0]): Promise<void> {
  const values: typeof changes = {};
  if (changes.display_name !== undefined) {
    const problem = nameProblem(changes.display_name);
    if (problem) throw invalid(problem);
    values.display_name = cleanName(changes.display_name);
  }
  if (changes.avatar !== undefined) values.avatar = changes.avatar === null ? null : matching(changes.avatar, PATTERNS.avatar, 'That picture');
  if (changes.avatar_color !== undefined) values.avatar_color = matching(changes.avatar_color, PATTERNS.avatarColor, 'That color');
  if (Object.keys(values).length) await changeOne(() => server().from('profiles').update(values).eq('id', me()).select('id'), "That can't be changed.");
}

async function fetchGames(): Promise<CustomGame[]> {
  const { data } = await ask(server().from('custom_games').select('id, owner_id, name, data, updated_at').order('updated_at', { ascending: false }).order('id'));
  return (data as CustomGame[]).map(tidy);
}

// ---------------------------------------------------------------- store

export function createOnlineStore(device: Store): Store {
  return {
    getProfile: () => load('profile', fetchProfile),
    updateProfile,

    // How the app looks is up to each device.
    getPreferences: device.getPreferences,
    updatePreferences: device.updatePreferences,

    listRuns: async () => {
      const runs = await load('runs', fetchRuns);
      if (reachable) void copyAhead(runs).catch(() => {});
      return runs;
    },
    getRun,

    createRun: async (input) => {
      checkRunStyle(input.play_style, true);
      const invite = [...new Set((input.invite ?? []).map(cleanFriendCode))];
      if (invite.length >= LIMITS.players) throw invalid(`A run can have up to ${LIMITS.players} players.`);
      const custom = input.custom_game === undefined ? null : idOf(input.custom_game, 'That game is not in your list.');
      if (!custom && input.game_id === 'custom') throw invalid("That game isn't valid.");
      return call<string>('create_run', {
        p_name: cleanText(input.name, LIMITS.runName, "The run's name"),
        p_game_id: custom ? 'custom' : matching(input.game_id, PATTERNS.gameId, 'That game'),
        p_game_name: custom ? 'custom' : cleanText(input.game_name, LIMITS.gameName, "The game's name"),
        p_custom_game: custom,
        p_play_style: input.play_style,
        p_thumbnail: matching(input.thumbnail, PATTERNS.thumbnail, 'That thumbnail'),
        p_rules: checkRules('', input.rules).map(({ rule_key, label, enabled }) => ({ rule_key, label, enabled })),
        p_invite: invite,
      });
    },

    updateRun: async (runId, changes) => {
      const values: typeof changes = {};
      if (changes.name !== undefined) values.name = cleanText(changes.name, LIMITS.runName, "The run's name");
      if (changes.thumbnail !== undefined) values.thumbnail = matching(changes.thumbnail, PATTERNS.thumbnail, 'That thumbnail');
      if (changes.finished_at !== undefined) values.finished_at = checkFinished(changes.finished_at);
      if (Object.keys(values).length) await changeOne(() => server().from('runs').update(values).eq('id', run(runId)).select('id'), NO_RUN);
    },

    setRunOrder: (runIds) => call('set_run_order', { p_runs: runIds.map(run) }),
    setCartridge,
    duplicateRun: async (runId, withProgress) => {
      const copy = await call<string>('duplicate_run', { p_run: run(runId), p_with_progress: withProgress });
      await keepColor(copy, async () => {
        const { data } = await ask(server().from('run_members').select('cartridge').eq('run_id', runId).eq('user_id', me()).single());
        return (data as Pick<RunMember, 'cartridge'>).cartridge;
      });
      return copy;
    },
    leaveRun: async (runId) => {
      await call('leave_run', { p_run: run(runId) });
      void dropUnused().catch(() => {});
    },

    setRule: async (rule) => {
      const { run_id, rule_key, label, enabled } = checkRule(run(rule.run_id), rule);
      const { data } = await change(() => server().from('run_rules').update({ label, enabled }).eq('run_id', run_id).eq('rule_key', rule_key).select('rule_key'));
      if (!data?.length) await change(() => server().from('run_rules').insert({ run_id, rule_key, label, enabled }));
    },
    deleteRule: async (runId, ruleKey) => {
      await change(() => server().from('run_rules').delete().eq('run_id', run(runId)).eq('rule_key', ruleKey));
    },

    getAttempt,
    startAttempt: async (runId, endNote) => call<string>('start_attempt', { p_run: run(runId), p_end_note: optionalText(endNote, LIMITS.endNote, 'The note') }),

    addEncounter: async (input) => {
      const row = {
        id: newId(),
        attempt_id: attempt(input.attempt_id),
        location_id: matching(input.location_id, PATTERNS.placeId, 'That location'),
        species: matching(input.species, PATTERNS.species, 'That Pokémon'),
        nickname: optionalText(input.nickname, LIMITS.nickname, 'A nickname'),
        level: checkLevel(input.level),
        is_shiny: checkYesNo(input.is_shiny ?? false),
        is_extra: checkYesNo(input.is_extra ?? false),
        state: checkLiving(input.state ?? 'box'),
      };
      await change(() => server().from('encounters').insert(row));
      return row.id;
    },
    updateEncounter: async (encounterId, changes) => {
      const values: typeof changes = {};
      if (changes.species !== undefined) values.species = matching(changes.species, PATTERNS.species, 'That Pokémon');
      if (changes.nickname !== undefined) values.nickname = optionalText(changes.nickname, LIMITS.nickname, 'A nickname');
      if (changes.level !== undefined) values.level = checkLevel(changes.level);
      if (changes.is_shiny !== undefined) values.is_shiny = checkYesNo(changes.is_shiny);
      if (changes.state !== undefined) values.state = checkLiving(changes.state);
      if (Object.keys(values).length) await changeOne(() => server().from('encounters').update(values).eq('id', idOf(encounterId, GONE)).select('id'), GONE);
    },
    deleteEncounter: (encounterId) => changeOne(() => server().from('encounters').delete().eq('id', idOf(encounterId, GONE)).select('id'), GONE),

    recordDeath: async (encounterId, diedAt, foe) =>
      call<string>('record_death', {
        p_encounter: idOf(encounterId, GONE),
        p_died_at: matching(diedAt, PATTERNS.placeId, 'That location'),
        p_foe: optionalText(foe, LIMITS.foe, "The foe's name"),
      }),
    undoDeath: async (deathId) => call('undo_death', { p_death: idOf(deathId, 'You can only undo a death you recorded in the current attempt.') }),
    recordMiss: async (attemptId, locationId, species) =>
      call<string>('record_miss', {
        p_attempt: attempt(attemptId),
        p_location: matching(locationId, PATTERNS.placeId, 'That location'),
        p_species: species == null ? null : matching(species, PATTERNS.species, 'That Pokémon'),
      }),
    undoMiss: async (encounterId) => call('undo_miss', { p_encounter: idOf(encounterId, 'You can only undo your own miss in the current attempt.') }),

    addBadge: async (attemptId, gymId) => {
      const row = { attempt_id: attempt(attemptId), gym_id: matching(gymId, PATTERNS.placeId, 'That gym') };
      try {
        await change(() => server().from('badges').insert(row));
      } catch (error) {
        // Already marked, here or on another device.
        if (((error as StoreError).cause as { code?: string } | undefined)?.code !== '23505') throw error;
      }
    },
    removeBadge: async (attemptId, gymId) => {
      const { data } = await change(() => server().from('badges').delete().eq('attempt_id', attempt(attemptId)).eq('user_id', me()).eq('gym_id', gymId).select('gym_id'));
      if (data?.length) return;
      // Either it wasn't marked, which is fine, or this attempt can't be changed.
      if ((await fetchAttempt(attemptId)).attempt.ended_at) throw refuse(CLOSED);
    },
    setPosition: async (attemptId, locationId) => call('set_position', { p_attempt: attempt(attemptId), p_location: matching(locationId, PATTERNS.placeId, 'That location') }),

    listInvites: () =>
      load('invites', async () => {
        const { data } = await ask(server().from('invites').select(INVITE).eq('to_user', me()).eq('status', 'pending').order('created_at', { ascending: false }).order('id').limit(50));
        return (data as Invite[]).map(tidy);
      }),
    sendInvite: async (runId, friendCode) => call('send_invite', { p_run: run(runId), p_friend_code: cleanFriendCode(friendCode) }),
    respondInvite: async (inviteId, accept) => call<string | null>('respond_invite', { p_invite: idOf(inviteId, 'This invite is no longer available.'), p_accept: checkYesNo(accept) }),
    countWaiting: async (runId) => {
      const { count } = await ask(server().from('invites').select('id', { count: 'exact', head: true }).eq('run_id', run(runId)).eq('from_user', me()).eq('status', 'pending'));
      return count ?? 0;
    },
    setSharing: async (runId, on) => call<string | null>('set_run_sharing', { p_run: run(runId), p_on: checkYesNo(on) }),
    viewShared: async (token) => {
      if (!UUID.test(token)) return null;
      const { data } = await ask(server().rpc('view_shared_run', { p_token: token }));
      if (data === null) return null;
      const shared = readShared(data);
      if (!shared) throw refuse("This run can't be shown.");
      return shared;
    },
    reportBreak: async (broken) => {
      const row = {
        attempt_id: attempt(broken.attempt_id),
        rule_key: matching(broken.rule_key, PATTERNS.ruleKey, 'That rule'),
        offender_id: idOf(broken.offender_id, "That player isn't in this run."),
        found_by_app: checkYesNo(broken.found_by_app ?? false),
        location_id: broken.location_id == null ? null : matching(broken.location_id, PATTERNS.placeId, 'That location'),
        note: optionalText(broken.note, LIMITS.ruleNote, 'The note'),
      };
      await change(() => server().from('rule_breaks').insert(row));
    },
    deleteBreak: (breakId) => changeOne(() => server().from('rule_breaks').delete().eq('id', idOf(breakId, CLOSED)).select('id'), "Only the player who reported this can take it back."),
    watchRun: (runId, onChange) => (UUID.test(runId) ? listen(`run:${runId}`, onChange) : () => {}),
    watchInvites: (onChange) => {
      const who = savedLogin.userId();
      return who ? listen(`player:${who}`, onChange) : () => {};
    },

    listCustomGames: () => load('games', fetchGames),
    createCustomGame: async (name, data) => {
      const { data: made } = await change(() =>
        server().from('custom_games').insert({ name: cleanText(name, LIMITS.customGameName, "The game's name"), data: checkGameData(data) }).select('id').single(),
      );
      return (made as { id: string }).id;
    },
    updateCustomGame: async (gameId, changes) => {
      const values: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (changes.name !== undefined) values.name = cleanText(changes.name, LIMITS.customGameName, "The game's name");
      if (changes.data !== undefined) values.data = checkGameData(changes.data);
      const missing = 'That game is not in your list.';
      await changeOne(() => server().from('custom_games').update(values).eq('id', idOf(gameId, missing)).select('id'), missing);
    },
    deleteCustomGame: async (gameId) => {
      const id = idOf(gameId, 'That game is not in your list.');
      const { data } = await change(() => server().from('custom_games').delete().eq('id', id).select('id'));
      // One a friend made only leaves this player's list.
      if (!data?.length) await change(() => server().from('custom_game_access').delete().eq('game_id', id).eq('user_id', me()));
    },

    saveThumbnail: savePicture,
    getThumbnail: openPicture,

    createBackup: async () => {
      try {
        return await writeBackup();
      } catch (error) {
        throw explain(error);
      }
    },
    checkBackup: async (text) => void checkBackup(text),
    restoreBackup: bringIn,
    deleteEverything: async () => {
      const who = me();
      await call('delete_everything');
      await copies.clear();
      await deletePictures(who);
      await device.updatePreferences({ theme: 'space', sort: 'recent', mapOff: [] });
    },
  };
}
