// Saves everything on this device with IndexedDB. Nothing else in the app touches browser storage.
import { cleanName, nameProblem } from './accountRules';
import { checkBackup } from './backup';
import type { Backup } from './backup';
import { checkColor, checkFinished, checkGameData, checkLevel, checkLiving, checkPicture, checkRule, checkRules, checkRunStyle, checkYesNo, cleanText, fromBase64, invalid, matching, optionalText, refuse, toBase64 } from './checks';
import { newId } from './ids';
import { FIRST_COLOR, PLAYER_ID } from './player';
import { LIMITS, MAP_LAYERS, PATTERNS, secondCatch, StoreError } from './records';
import type {
  Attempt,
  Badge,
  CustomGame,
  Death,
  Encounter,
  MapLayer,
  Position,
  Preferences,
  Profile,
  Run,
  RunMember,
  RunRule,
  Theme,
  Timestamp,
} from './records';
import type { Store } from './store';

const DB_NAME = 'poketracker';
const DB_VERSION = 3;

interface SavedThumbnail {
  id: string;
  type: string;
  data: ArrayBuffer;
}

interface Tables {
  profiles: Profile;
  custom_games: CustomGame;
  runs: Run;
  run_members: RunMember;
  run_rules: RunRule;
  attempts: Attempt;
  encounters: Encounter;
  deaths: Death;
  badges: Badge;
  positions: Position;
  thumbnails: SavedThumbnail;
  /** `moved` is set once the runs made here before there were accounts are in one, or the player said not to ask again. */
  preferences: { id: 'device'; theme: string; sort: Preferences['sort']; mapOff?: MapLayer[]; moved?: 'yes' | 'no' };
  /** What the server last said, so it can be read without a connection. */
  copies: { id: string; value: unknown };
}
type TableName = keyof Tables;

const KEYS: Record<TableName, { key: string | string[]; index?: string }> = {
  profiles: { key: 'id' },
  custom_games: { key: 'id' },
  runs: { key: 'id' },
  run_members: { key: ['run_id', 'user_id'], index: 'run_id' },
  run_rules: { key: ['run_id', 'rule_key'], index: 'run_id' },
  attempts: { key: 'id', index: 'run_id' },
  encounters: { key: 'id', index: 'attempt_id' },
  deaths: { key: 'id', index: 'attempt_id' },
  badges: { key: ['attempt_id', 'user_id', 'gym_id'], index: 'attempt_id' },
  positions: { key: ['attempt_id', 'user_id'], index: 'attempt_id' },
  thumbnails: { key: 'id' },
  preferences: { key: 'id' },
  copies: { key: 'id' },
};
/** How each mode is written down. Before there were three, `dark` was the only other one and is now Space Age, so the new Dark has its own word. */
const SAVED_THEMES: Record<Theme, string> = { space: 'space', light: 'light', dark: 'violet' };
const themeFrom = (saved: unknown): Theme => (saved === SAVED_THEMES.dark ? 'dark' : saved === SAVED_THEMES.light ? 'light' : 'space');
/** Only what the map really has, each once. */
const layersFrom = (saved: unknown): MapLayer[] => (Array.isArray(saved) ? MAP_LAYERS.filter((layer) => saved.includes(layer)) : []);

const ALL_TABLES = Object.keys(KEYS) as TableName[];
const ATTEMPT_TABLES = ['encounters', 'deaths', 'badges', 'positions'] as const;

// ---------------------------------------------------------------- database

let opening: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      // Only adds what's missing, so everything saved by an older version stays.
      const isNew = !db.objectStoreNames.contains('profiles');
      for (const name of ALL_TABLES.filter((n) => !db.objectStoreNames.contains(n))) {
        const table = db.createObjectStore(name, { keyPath: KEYS[name].key });
        const index = KEYS[name].index;
        if (index) table.createIndex(index, index);
      }
      if (isNew) request.transaction!.objectStore('profiles').add(newProfile());
    };
    request.onsuccess = () => {
      const db = request.result;
      // Let another tab upgrade or clear the data, then open again when next needed.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      db.onclose = () => {
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Another tab is holding an older version open.'));
  }).catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

function wait<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

type Key = string | string[];

class Transaction {
  constructor(private readonly tx: IDBTransaction) {}

  get<N extends TableName>(table: N, key: Key): Promise<Tables[N] | undefined> {
    return wait(this.tx.objectStore(table).get(key));
  }
  all<N extends TableName>(table: N): Promise<Tables[N][]> {
    return wait(this.tx.objectStore(table).getAll());
  }
  /** Rows belonging to a run or an attempt. */
  of<N extends TableName>(table: N, parentId: string): Promise<Tables[N][]> {
    return wait(this.tx.objectStore(table).index(KEYS[table].index!).getAll(parentId));
  }
  async add<N extends TableName>(table: N, row: Tables[N]): Promise<void> {
    await wait(this.tx.objectStore(table).add(row));
  }
  async put<N extends TableName>(table: N, row: Tables[N]): Promise<void> {
    await wait(this.tx.objectStore(table).put(row));
  }
  async delete(table: TableName, key: Key): Promise<void> {
    await wait(this.tx.objectStore(table).delete(key));
  }
  async clear(table: TableName): Promise<void> {
    await wait(this.tx.objectStore(table).clear());
  }
  async deleteOf(table: TableName, parentId: string): Promise<void> {
    const rows = this.tx.objectStore(table);
    const keys = await wait(rows.index(KEYS[table].index!).getAllKeys(parentId));
    await Promise.all(keys.map((key) => wait(rows.delete(key))));
  }
}

/** Runs one action. It's saved whole or not at all. `work` must only wait on the transaction it's given. */
async function transact<T>(mode: 'readonly' | 'readwrite', work: (t: Transaction) => Promise<T>): Promise<T> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(ALL_TABLES, mode);
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('The save was stopped.'));
    });
    done.catch(() => {}); // Reported below. This only stops a second, unhandled report.
    let result: T;
    try {
      result = await work(new Transaction(tx));
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // It had already stopped by itself.
      }
      throw error;
    }
    await done;
    return result;
  } catch (error) {
    if (error instanceof StoreError) throw error;
    const full = error instanceof DOMException && error.name === 'QuotaExceededError';
    throw new StoreError(
      'unavailable',
      full
        ? 'This device is out of space, so nothing was saved.'
        : "Your saved runs can't be reached right now. Try again.",
      { cause: error },
    );
  }
}

const read = <T>(work: (t: Transaction) => Promise<T>) => transact('readonly', work);
const write = <T>(work: (t: Transaction) => Promise<T>) => transact('readwrite', work);

// ---------------------------------------------------------------- checks

let lastTime = 0;
/** Never gives the same time twice in a row, so things saved together keep their order. */
function now(): Timestamp {
  lastTime = Math.max(Date.now(), lastTime + 1);
  return new Date(lastTime).toISOString();
}
async function findRun(t: Transaction, runId: string): Promise<Run> {
  const run = await t.get('runs', runId);
  if (!run) throw refuse("That run isn't on this device.");
  return run;
}

/** Old attempts are history: readable, never changed. */
async function openAttempt(t: Transaction, attemptId: string): Promise<Attempt> {
  const attempt = await t.get('attempts', attemptId);
  if (!attempt || attempt.ended_at !== null) throw refuse("You can't change this attempt.");
  return attempt;
}

async function livingEncounter(t: Transaction, encounterId: string): Promise<Encounter> {
  const encounter = await t.get('encounters', encounterId);
  if (!encounter) throw refuse("That Pokémon isn't in this run.");
  await openAttempt(t, encounter.attempt_id);
  if (encounter.state !== 'team' && encounter.state !== 'box') throw refuse('That Pokémon is already gone.');
  return encounter;
}

async function checkTeamRoom(t: Transaction, attemptId: string, exceptId?: string): Promise<void> {
  const team = (await t.of('encounters', attemptId)).filter((e) => e.state === 'team' && e.id !== exceptId);
  if (team.length >= LIMITS.teamSize) throw refuse('Your team is full.');
}

async function isLogged(t: Transaction, attemptId: string, locationId: string): Promise<boolean> {
  return (await t.of('encounters', attemptId)).some((e) => e.location_id === locationId && !e.is_extra);
}

async function checkLocationFree(t: Transaction, attemptId: string, locationId: string): Promise<void> {
  if (await isLogged(t, attemptId, locationId)) throw refuse('You already logged this location.');
}

/** What the run's rules still allow at this encounter's location, next to everything else there. */
async function allowedWith(t: Transaction, runId: string, encounter: Encounter) {
  const here = (await t.of('encounters', encounter.attempt_id)).filter((e) => e.location_id === encounter.location_id && e.id !== encounter.id);
  return secondCatch(await t.of('run_rules', runId), here);
}

const alone = (): never => {
  throw refuse('Playing with friends needs an account.');
};

const byTime = (a: { created_at: Timestamp }, b: { created_at: Timestamp }) => a.created_at.localeCompare(b.created_at);

function newProfile(): Profile {
  return {
    id: PLAYER_ID,
    username: 'player',
    display_name: 'Player',
    avatar: null,
    avatar_color: FIRST_COLOR,
    created_at: now(),
  };
}

/** Removes an imported picture once no run shows it. */
async function dropThumbnail(t: Transaction, thumbnail: string): Promise<void> {
  if (!thumbnail.startsWith('image:')) return;
  if ((await t.all('runs')).some((run) => run.thumbnail === thumbnail)) return;
  await t.delete('thumbnails', thumbnail);
}

function newAttempt(runId: string, number: number): Attempt {
  return { id: newId(), run_id: runId, number, started_at: now(), ended_at: null, end_note: null };
}

/** Runs saved before cartridges had colors have none. */
const withColor = (member: RunMember): RunMember => ({ ...member, cartridge: member.cartridge ?? null });

function newMember(runId: string): RunMember {
  return { run_id: runId, user_id: PLAYER_ID, sort_order: 0, cartridge: null, joined_at: now() };
}

const BACKUP_TABLES = [
  'profiles',
  'custom_games',
  'runs',
  'run_members',
  'run_rules',
  'attempts',
  'encounters',
  'deaths',
  'badges',
  'positions',
] as const;

// ---------------------------------------------------------------- store

export function createLocalStore(): Store {
  return {
    getProfile: () =>
      read(async (t) => {
        const profile = await t.get('profiles', PLAYER_ID);
        if (!profile) throw new Error('The player is missing.');
        return profile;
      }),

    updateProfile: (changes) =>
      write(async (t) => {
        const profile = await t.get('profiles', PLAYER_ID);
        if (!profile) throw new Error('The player is missing.');
        if (changes.display_name !== undefined) {
          const problem = nameProblem(changes.display_name);
          if (problem) throw invalid(problem);
          profile.display_name = cleanName(changes.display_name);
        }
        if (changes.avatar !== undefined) {
          profile.avatar = changes.avatar === null ? null : matching(changes.avatar, PATTERNS.avatar, 'That picture');
        }
        if (changes.avatar_color !== undefined) {
          profile.avatar_color = matching(changes.avatar_color, PATTERNS.avatarColor, 'That color');
        }
        await t.put('profiles', profile);
      }),

    getPreferences: () =>
      read(async (t) => {
        const saved = await t.get('preferences', 'device');
        return { theme: themeFrom(saved?.theme), sort: saved?.sort ?? 'recent', mapOff: layersFrom(saved?.mapOff) };
      }),

    updatePreferences: (changes) =>
      write(async (t) => {
        if (changes.theme !== undefined && !(typeof changes.theme === 'string' && Object.hasOwn(SAVED_THEMES, changes.theme))) throw invalid('Pick Space Age, Light or Dark.');
        if (changes.sort !== undefined && !['recent', 'name', 'own'].includes(changes.sort)) throw invalid("That order isn't one of the choices.");
        const { mapOff } = changes;
        if (mapOff !== undefined && !(Array.isArray(mapOff) && mapOff.every((l) => MAP_LAYERS.includes(l)))) throw invalid("That isn't a part of the map.");
        const saved = await t.get('preferences', 'device');
        await t.put('preferences', { sort: 'recent', ...saved, ...changes, mapOff: layersFrom(mapOff ?? saved?.mapOff), theme: SAVED_THEMES[changes.theme ?? themeFrom(saved?.theme)], id: 'device' });
      }),

    listRuns: () =>
      read(async (t) => {
        const runs = await t.all('runs');
        runs.sort((a, b) => b.created_at.localeCompare(a.created_at));
        return Promise.all(
          runs.map(async (run) => {
            const [member, attempts] = await Promise.all([
              t.get('run_members', [run.id, PLAYER_ID]),
              t.of('attempts', run.id),
            ]);
            const attempt = attempts.find((a) => a.ended_at === null);
            if (!member || !attempt) throw new Error('A run is incomplete.');
            const [position, badges] = await Promise.all([
              t.get('positions', [attempt.id, PLAYER_ID]),
              t.of('badges', attempt.id),
            ]);
            return { run, member: withColor(member), attempt, position: position ?? null, badges: badges.map((b) => b.gym_id), players: 1 };
          }),
        );
      }),

    getRun: (runId) =>
      read(async (t) => {
        const run = await findRun(t, runId);
        const [members, rules, attempts] = await Promise.all([
          t.of('run_members', runId),
          t.of('run_rules', runId),
          t.of('attempts', runId),
        ]);
        attempts.sort((a, b) => a.number - b.number);
        const profile = await t.get('profiles', PLAYER_ID);
        if (!profile) throw new Error('The player is missing.');
        const { id, display_name, avatar, avatar_color } = profile;
        return { run, members: members.map(withColor), rules, attempts, players: [{ id, display_name, avatar, avatar_color }], me: id, share: null };
      }),

    createRun: (input) =>
      write(async (t) => {
        checkRunStyle(input.play_style);
        const id = newId();
        let game: Pick<Run, 'game_id' | 'game_name' | 'game_data'>;
        if (input.custom_game !== undefined) {
          const custom = await t.get('custom_games', input.custom_game);
          if (!custom) throw refuse('That game is not in your list.');
          game = { game_id: 'custom', game_name: custom.name, game_data: { ...custom.data, source_id: custom.id } };
        } else {
          if (input.game_id === 'custom') throw invalid("That game isn't valid.");
          game = {
            game_id: matching(input.game_id, PATTERNS.gameId, 'That game'),
            game_name: cleanText(input.game_name, LIMITS.gameName, "The game's name"),
            game_data: null,
          };
        }
        const rules = checkRules(id, input.rules);

        await t.add('runs', {
          id,
          creator_id: PLAYER_ID,
          name: cleanText(input.name, LIMITS.runName, "The run's name"),
          ...game,
          play_style: input.play_style,
          thumbnail: matching(input.thumbnail, PATTERNS.thumbnail, 'That thumbnail'),
          created_at: now(),
          finished_at: null,
        });
        await t.add('run_members', newMember(id));
        await t.add('attempts', newAttempt(id, 1));
        for (const rule of rules) await t.add('run_rules', rule);
        return id;
      }),

    updateRun: (runId, changes) =>
      write(async (t) => {
        const run = await findRun(t, runId);
        const before = run.thumbnail;
        if (changes.name !== undefined) run.name = cleanText(changes.name, LIMITS.runName, "The run's name");
        if (changes.thumbnail !== undefined) {
          run.thumbnail = matching(changes.thumbnail, PATTERNS.thumbnail, 'That thumbnail');
        }
        if (changes.finished_at !== undefined) run.finished_at = checkFinished(changes.finished_at);
        await t.put('runs', run);
        if (run.thumbnail !== before) await dropThumbnail(t, before);
      }),

    setRunOrder: (runIds) =>
      write(async (t) => {
        for (const [i, runId] of runIds.entries()) {
          const member = await t.get('run_members', [runId, PLAYER_ID]);
          if (member) await t.put('run_members', { ...member, sort_order: i + 1 });
        }
      }),

    setCartridge: (runId, color) =>
      write(async (t) => {
        const cartridge = checkColor(color);
        const member = await t.get('run_members', [(await findRun(t, runId)).id, PLAYER_ID]);
        if (!member) throw new Error('A run is incomplete.');
        await t.put('run_members', { ...member, cartridge });
      }),

    duplicateRun: (runId, withProgress) =>
      write(async (t) => {
        const run = await findRun(t, runId);
        const copyId = newId();
        await t.add('runs', {
          ...run,
          id: copyId,
          creator_id: PLAYER_ID,
          name: `${Array.from(run.name).slice(0, LIMITS.runName - 5).join('')} copy`,
          created_at: now(),
          finished_at: withProgress ? run.finished_at : null,
        });
        await t.add('run_members', { ...newMember(copyId), cartridge: (await t.get('run_members', [runId, PLAYER_ID]))?.cartridge ?? null });
        for (const rule of await t.of('run_rules', runId)) await t.add('run_rules', { ...rule, run_id: copyId });
        const attempt = newAttempt(copyId, 1);
        await t.add('attempts', attempt);
        if (!withProgress) return copyId;

        const open = (await t.of('attempts', runId)).find((a) => a.ended_at === null);
        if (!open) throw new Error('The run has no open attempt.');
        const [encounters, deaths, badges, positions] = await Promise.all([
          t.of('encounters', open.id),
          t.of('deaths', open.id),
          t.of('badges', open.id),
          t.of('positions', open.id),
        ]);
        const encounterIds = new Map(encounters.map((e) => [e.id, newId()]));
        const deathIds = new Map(deaths.map((d) => [d.id, newId()]));
        for (const e of encounters) {
          await t.add('encounters', {
            ...e,
            id: encounterIds.get(e.id)!,
            attempt_id: attempt.id,
            death_id: e.death_id === null ? null : (deathIds.get(e.death_id) ?? null),
            released_by: e.released_by === null ? null : (encounterIds.get(e.released_by) ?? null),
          });
        }
        for (const d of deaths) {
          await t.add('deaths', {
            ...d,
            id: deathIds.get(d.id)!,
            attempt_id: attempt.id,
            encounter_id: encounterIds.get(d.encounter_id)!,
          });
        }
        for (const b of badges) await t.add('badges', { ...b, attempt_id: attempt.id });
        for (const p of positions) await t.add('positions', { ...p, attempt_id: attempt.id });
        return copyId;
      }),

    leaveRun: (runId) =>
      write(async (t) => {
        const run = await findRun(t, runId);
        for (const attempt of await t.of('attempts', runId)) {
          for (const table of ATTEMPT_TABLES) await t.deleteOf(table, attempt.id);
        }
        for (const table of ['attempts', 'run_rules', 'run_members'] as const) await t.deleteOf(table, runId);
        await t.delete('runs', runId);
        await dropThumbnail(t, run.thumbnail);
      }),

    setRule: (rule) =>
      write(async (t) => {
        await findRun(t, rule.run_id);
        await t.put('run_rules', checkRule(rule.run_id, rule));
      }),

    deleteRule: (runId, ruleKey) =>
      write(async (t) => {
        await findRun(t, runId);
        await t.delete('run_rules', [runId, ruleKey]);
      }),

    getAttempt: (attemptId) =>
      read(async (t) => {
        const attempt = await t.get('attempts', attemptId);
        if (!attempt) throw refuse("That attempt isn't on this device.");
        const [encounters, deaths, badges, positions] = await Promise.all([
          t.of('encounters', attemptId),
          t.of('deaths', attemptId),
          t.of('badges', attemptId),
          t.of('positions', attemptId),
        ]);
        badges.sort((a, b) => a.beaten_at.localeCompare(b.beaten_at));
        return { attempt, encounters: encounters.sort(byTime), deaths: deaths.sort(byTime), badges, positions, breaks: [] };
      }),

    startAttempt: (runId, endNote) =>
      write(async (t) => {
        const run = await findRun(t, runId);
        const attempts = await t.of('attempts', runId);
        const note = optionalText(endNote, LIMITS.endNote, 'The note');
        for (const open of attempts.filter((a) => a.ended_at === null)) {
          await t.put('attempts', { ...open, ended_at: now(), end_note: note });
        }
        const attempt = newAttempt(runId, Math.max(0, ...attempts.map((a) => a.number)) + 1);
        await t.add('attempts', attempt);
        await t.put('runs', { ...run, finished_at: null });
        return attempt.id;
      }),

    addEncounter: (input) =>
      write(async (t) => {
        const attempt = await openAttempt(t, input.attempt_id);
        const encounter: Encounter = {
          id: newId(),
          attempt_id: input.attempt_id,
          user_id: PLAYER_ID,
          location_id: matching(input.location_id, PATTERNS.placeId, 'That location'),
          species: matching(input.species, PATTERNS.species, 'That Pokémon'),
          nickname: optionalText(input.nickname, LIMITS.nickname, 'A nickname'),
          level: checkLevel(input.level),
          is_shiny: checkYesNo(input.is_shiny ?? false),
          is_extra: checkYesNo(input.is_extra ?? false),
          state: checkLiving(input.state ?? 'box'),
          death_id: null,
          released_by: null,
          created_at: now(),
        };
        if (!encounter.is_extra) await checkLocationFree(t, encounter.attempt_id, encounter.location_id);
        else encounter.is_extra = await isLogged(t, encounter.attempt_id, encounter.location_id);
        const allowed = await allowedWith(t, attempt.run_id, encounter);
        if (allowed === 'none') throw refuse('"First encounter" is on, so this location is used up.');
        if (allowed === 'shiny' && !encounter.is_shiny) throw refuse('"First encounter" is on, so only a shiny can be added here.');
        if (encounter.state === 'team') await checkTeamRoom(t, encounter.attempt_id);
        await t.add('encounters', encounter);
        return encounter.id;
      }),

    updateEncounter: (encounterId, changes) =>
      write(async (t) => {
        const encounter = await livingEncounter(t, encounterId);
        if (changes.species !== undefined) {
          encounter.species = matching(changes.species, PATTERNS.species, 'That Pokémon');
        }
        if (changes.nickname !== undefined) {
          encounter.nickname = optionalText(changes.nickname, LIMITS.nickname, 'A nickname');
        }
        if (changes.level !== undefined) encounter.level = checkLevel(changes.level);
        if (changes.is_shiny !== undefined) {
          const wasShiny = encounter.is_shiny;
          encounter.is_shiny = checkYesNo(changes.is_shiny);
          if (wasShiny && !encounter.is_shiny) {
            const attempt = await openAttempt(t, encounter.attempt_id);
            if ((await allowedWith(t, attempt.run_id, encounter)) === 'shiny') throw refuse('This has to stay shiny, because its location already has an ordinary encounter.');
            encounter.is_extra &&= await isLogged(t, encounter.attempt_id, encounter.location_id);
          }
        }
        if (changes.state !== undefined) encounter.state = checkLiving(changes.state);
        if (encounter.state === 'team') await checkTeamRoom(t, encounter.attempt_id, encounter.id);
        await t.put('encounters', encounter);
      }),

    deleteEncounter: (encounterId) =>
      write(async (t) => {
        await livingEncounter(t, encounterId);
        await t.delete('encounters', encounterId);
      }),

    recordDeath: (encounterId, diedAt, foe) =>
      write(async (t) => {
        const encounter = await livingEncounter(t, encounterId);
        const death: Death = {
          id: newId(),
          attempt_id: encounter.attempt_id,
          encounter_id: encounter.id,
          caused_by: PLAYER_ID,
          died_at: matching(diedAt, PATTERNS.placeId, 'That location'),
          foe: optionalText(foe, LIMITS.foe, "The foe's name"),
          created_at: now(),
        };
        await t.add('deaths', death);
        await t.put('encounters', { ...encounter, state: 'lost', death_id: death.id });
        return death.id;
      }),

    undoDeath: (deathId) =>
      write(async (t) => {
        const death = await t.get('deaths', deathId);
        const attempt = death && (await t.get('attempts', death.attempt_id));
        if (!death || !attempt || attempt.ended_at !== null) {
          throw refuse('You can only undo a death you recorded in the current attempt.');
        }
        for (const e of await t.of('encounters', death.attempt_id)) {
          if (e.death_id === deathId) await t.put('encounters', { ...e, state: 'box', death_id: null });
        }
        await t.delete('deaths', deathId);
      }),

    recordMiss: (attemptId, locationId, species) =>
      write(async (t) => {
        await openAttempt(t, attemptId);
        const id = newId();
        const location = matching(locationId, PATTERNS.placeId, 'That location');
        await checkLocationFree(t, attemptId, location);
        await t.add('encounters', {
          id,
          attempt_id: attemptId,
          user_id: PLAYER_ID,
          location_id: location,
          species: species == null ? null : matching(species, PATTERNS.species, 'That Pokémon'),
          nickname: null,
          level: null,
          is_shiny: false,
          is_extra: false,
          state: 'missed',
          death_id: null,
          released_by: null,
          created_at: now(),
        });
        return id;
      }),

    undoMiss: (encounterId) =>
      write(async (t) => {
        const miss = await t.get('encounters', encounterId);
        const attempt = miss && (await t.get('attempts', miss.attempt_id));
        if (!miss || miss.state !== 'missed' || !attempt || attempt.ended_at !== null) {
          throw refuse('You can only undo your own miss in the current attempt.');
        }
        await t.delete('encounters', encounterId);
      }),

    addBadge: (attemptId, gymId) =>
      write(async (t) => {
        await openAttempt(t, attemptId);
        const gym = matching(gymId, PATTERNS.placeId, 'That gym');
        if (await t.get('badges', [attemptId, PLAYER_ID, gym])) return;
        await t.add('badges', { attempt_id: attemptId, user_id: PLAYER_ID, gym_id: gym, beaten_at: now() });
      }),

    removeBadge: (attemptId, gymId) =>
      write(async (t) => {
        await openAttempt(t, attemptId);
        await t.delete('badges', [attemptId, PLAYER_ID, gymId]);
      }),

    setPosition: (attemptId, locationId) =>
      write(async (t) => {
        await openAttempt(t, attemptId);
        await t.put('positions', {
          attempt_id: attemptId,
          user_id: PLAYER_ID,
          location_id: matching(locationId, PATTERNS.placeId, 'That location'),
        });
      }),

    // One player on one device, so there's nobody to play with or to show a run to.
    listInvites: async () => [],
    sendInvite: async () => alone(),
    respondInvite: async () => alone(),
    countWaiting: async () => 0,
    setSharing: async () => alone(),
    viewShared: async () => null,
    reportBreak: async () => alone(),
    deleteBreak: async () => alone(),
    watchRun: () => () => {},
    watchInvites: () => () => {},

    listCustomGames: () =>
      read(async (t) => (await t.all('custom_games')).sort((a, b) => b.updated_at.localeCompare(a.updated_at))),

    createCustomGame: (name, data) =>
      write(async (t) => {
        const id = newId();
        await t.add('custom_games', {
          id,
          owner_id: PLAYER_ID,
          name: cleanText(name, LIMITS.customGameName, "The game's name"),
          data: checkGameData(data),
          updated_at: now(),
        });
        return id;
      }),

    updateCustomGame: (gameId, changes) =>
      write(async (t) => {
        const game = await t.get('custom_games', gameId);
        if (!game) throw refuse('That game is not in your list.');
        if (changes.name !== undefined) game.name = cleanText(changes.name, LIMITS.customGameName, "The game's name");
        if (changes.data !== undefined) game.data = checkGameData(changes.data);
        await t.put('custom_games', { ...game, updated_at: now() });
      }),

    deleteCustomGame: (gameId) => write((t) => t.delete('custom_games', gameId)),

    saveThumbnail: async (picture) => {
      const data = await checkPicture(picture);
      const id = `image:${PLAYER_ID}/${newId()}.webp`;
      await write((t) => t.add('thumbnails', { id, type: picture.type, data }));
      return id;
    },

    getThumbnail: (thumbnail) =>
      read(async (t) => {
        const saved = await t.get('thumbnails', thumbnail);
        return saved ? new Blob([saved.data], { type: saved.type }) : null;
      }),

    createBackup: () =>
      read(async (t) => {
        const tables = await Promise.all(
          BACKUP_TABLES.map(async (name) => [name, await t.all(name)] as const),
        );
        const thumbnails = (await t.all('thumbnails')).map(({ id, type, data }) => ({ id, type, data: toBase64(data) }));
        return JSON.stringify({ app: 'poketracker', version: 1, saved_at: now(), ...Object.fromEntries(tables), thumbnails });
      }),

    checkBackup: async (text) => void checkBackup(text),

    restoreBackup: async (text) => {
      const backup: Backup = checkBackup(text);
      await write(async (t) => {
        for (const name of [...BACKUP_TABLES, 'thumbnails'] as const) await t.clear(name);
        for (const name of BACKUP_TABLES) for (const row of backup[name]) await t.add(name, row);
        for (const { id, type, data } of backup.thumbnails) await t.add('thumbnails', { id, type, data: fromBase64(data) });
      });
      return { added: backup.runs.length, already: 0 };
    },

    deleteEverything: () =>
      write(async (t) => {
        for (const name of ALL_TABLES) await t.clear(name);
        await t.add('profiles', newProfile());
      }),
  };
}

/** Keeps the player logged in on this device. Works, for as long as the page is open, even where saving is blocked. */
const LOGIN = 'poketracker-login';
const inMemory = new Map<string, string>();
const orElse = <T>(work: () => T, otherwise: () => T): T => {
  try {
    return work();
  } catch {
    return otherwise();
  }
};
export const savedLogin = {
  key: LOGIN,
  getItem: (key: string) => orElse(() => localStorage.getItem(key), () => null) ?? inMemory.get(key) ?? null,
  setItem: (key: string, value: string) => orElse(() => localStorage.setItem(key, value), () => void inMemory.set(key, value)),
  removeItem(key: string) {
    inMemory.delete(key);
    orElse(() => localStorage.removeItem(key), () => {});
  },
  /** Whether there's a login to use. A damaged one counts as none. */
  exists: () =>
    orElse(
      () => {
        const login = JSON.parse(savedLogin.getItem(LOGIN) ?? 'null') as Record<string, unknown> | null;
        return typeof login?.access_token === 'string' && typeof login.refresh_token === 'string';
      },
      () => false,
    ),
  clear: () => savedLogin.removeItem(LOGIN),
  userId: () => orElse(() => (JSON.parse(savedLogin.getItem(LOGIN) ?? 'null') as { user?: { id?: string } } | null)?.user?.id ?? null, () => null),
};

/**
 * The copies of one player's online runs. Saving a copy may fail without anyone needing to know. They're never
 * shown to another account, and logging out clears them.
 */
export const copies = {
  get: (who: string, key: string): Promise<unknown> => read(async (t) => (await t.get('copies', `${who} ${key}`))?.value).catch(() => undefined),
  keep: (who: string, key: string, value: unknown): Promise<void> =>
    write(async (t) => {
      // They may have logged out while this was on its way.
      if (savedLogin.userId() === who) await t.put('copies', { id: `${who} ${key}`, value });
    }).catch(() => {}),
  clear: (): Promise<void> => write((t) => t.clear('copies')).catch(() => {}),
};

/** Whether the runs made here before there were accounts still need a home. */
export const movedRuns = {
  get: () => read(async (t) => (await t.get('preferences', 'device'))?.moved ?? null),
  set: (moved: 'yes' | 'no') =>
    write(async (t) => {
      const saved = await t.get('preferences', 'device');
      await t.put('preferences', { theme: SAVED_THEMES.space, sort: 'recent', ...saved, id: 'device', moved });
    }),
};
