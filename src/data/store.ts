// Every load and save the app can do. Screens use this file and nothing else for saved data.
import { createLocalStore } from './localStore';
import { createOnlineStore } from './onlineStore';
import { hasServer } from './server';
import type {
  Attempt,
  Badge,
  CartridgeColor,
  CustomGame,
  CustomGameData,
  Death,
  Encounter,
  Invite,
  LivingState,
  Player,
  PlayStyle,
  Position,
  Preferences,
  Profile,
  RuleBreak,
  Run,
  RunMember,
  RunRule,
} from './records';

export * from './records';
export { isPlainText, plainText } from './plainText';

export interface NewRun {
  name: string;
  /** Leave both out for a custom game. */
  game_id?: string;
  game_name?: string;
  /** The id of one of the player's custom games. */
  custom_game?: string;
  play_style: PlayStyle;
  thumbnail: string;
  rules: { rule_key: string; label?: string | null; enabled?: boolean }[];
  /** Friend codes of the players to invite. If one is wrong, the run isn't made. */
  invite?: string[];
}

export type NewRuleBreak = Pick<RuleBreak, 'attempt_id' | 'rule_key' | 'offender_id'> & Partial<Pick<RuleBreak, 'found_by_app' | 'location_id' | 'note'>>;

export interface NewEncounter {
  attempt_id: string;
  location_id: string;
  species: string;
  nickname?: string | null;
  level?: number | null;
  is_shiny?: boolean;
  is_extra?: boolean;
  state?: LivingState;
}

export type EncounterChanges = Partial<Pick<Encounter, 'species' | 'nickname' | 'level' | 'is_shiny'>> & {
  state?: LivingState;
};

/** What a run's card needs. */
export interface RunSummary {
  run: Run;
  member: RunMember;
  attempt: Attempt;
  /** Null until the player has set a spot. */
  position: Position | null;
  /** The ids of the gyms this player has beaten in the open attempt. */
  badges: string[];
  /** How many are in the run. */
  players: number;
}

export interface RunDetails {
  run: Run;
  members: RunMember[];
  rules: RunRule[];
  /** Oldest first. The one without an `ended_at` is open. */
  attempts: Attempt[];
  /** In the order they joined. */
  players: Player[];
  /** The player using the app. Null for a viewer. */
  me: string | null;
  /** The end of the view link's address, while it's on. */
  share: string | null;
}

export interface AttemptDetails {
  attempt: Attempt;
  /** Oldest first. */
  encounters: Encounter[];
  deaths: Death[];
  badges: Badge[];
  positions: Position[];
  breaks: RuleBreak[];
}

/** A run seen through its view link. Its ids only mean something inside it. */
export interface SharedRun {
  details: RunDetails;
  attempts: AttemptDetails[];
}

export interface BroughtIn {
  /** Runs that were added. */
  added: number;
  /** Runs that were there before. */
  already: number;
}

/** Every function can fail with a `StoreError`. When one fails, nothing is changed. */
export interface Store {
  getProfile(): Promise<Profile>;
  updateProfile(changes: Partial<Pick<Profile, 'display_name' | 'avatar' | 'avatar_color'>>): Promise<void>;

  getPreferences(): Promise<Preferences>;
  updatePreferences(changes: Partial<Preferences>): Promise<void>;

  /** Newest first. */
  listRuns(): Promise<RunSummary[]>;
  getRun(runId: string): Promise<RunDetails>;
  createRun(run: NewRun): Promise<string>;
  updateRun(runId: string, changes: Partial<Pick<Run, 'name' | 'thumbnail' | 'finished_at'>>): Promise<void>;
  /** The player's own order on the home page, first to last. */
  setRunOrder(runIds: string[]): Promise<void>;
  /** The color of a run's cartridge on this player's own home page. Null goes back to the color of its play style. */
  setCartridge(runId: string, color: CartridgeColor | null): Promise<void>;
  /** With progress, the open attempt is copied too. */
  duplicateRun(runId: string, withProgress: boolean): Promise<string>;
  /** The last player to leave deletes the run. */
  leaveRun(runId: string): Promise<void>;

  /** Adds the rule, or changes it if the run already has it. */
  setRule(rule: RunRule): Promise<void>;
  deleteRule(runId: string, ruleKey: string): Promise<void>;

  getAttempt(attemptId: string): Promise<AttemptDetails>;
  /** Ends the open attempt and starts the next one. */
  startAttempt(runId: string, endNote?: string | null): Promise<string>;

  /** While "First encounter" is on, only the second catches that `secondCatch` allows are saved. */
  addEncounter(encounter: NewEncounter): Promise<string>;
  updateEncounter(encounterId: string, changes: EncounterChanges): Promise<void>;
  deleteEncounter(encounterId: string): Promise<void>;

  recordDeath(encounterId: string, diedAt: string, foe?: string | null): Promise<string>;
  /** The Pokémon comes back to the box, because its team slot may have been filled. */
  undoDeath(deathId: string): Promise<void>;
  recordMiss(attemptId: string, locationId: string, species?: string | null): Promise<string>;
  undoMiss(encounterId: string): Promise<void>;

  addBadge(attemptId: string, gymId: string): Promise<void>;
  removeBadge(attemptId: string, gymId: string): Promise<void>;
  setPosition(attemptId: string, locationId: string): Promise<void>;

  /** Invites the player hasn't answered, newest first. */
  listInvites(): Promise<Invite[]>;
  /** Only the creator can. */
  sendInvite(runId: string, friendCode: string): Promise<void>;
  /** Accepting returns the run's id. */
  respondInvite(inviteId: string, accept: boolean): Promise<string | null>;
  /** How many of a run's invites are still unanswered. Only the creator is told. */
  countWaiting(runId: string): Promise<number>;
  /** Returns the end of the link's address, or null once it's off. Only the creator can. */
  setSharing(runId: string, on: boolean): Promise<string | null>;
  /** Null when the link doesn't work. Needs no account. */
  viewShared(token: string): Promise<SharedRun | null>;
  reportBreak(broken: NewRuleBreak): Promise<void>;
  /** Only the player who reported it can. */
  deleteBreak(breakId: string): Promise<void>;
  /** Calls back when another player changes the run. Returns a way to stop. */
  watchRun(runId: string, onChange: () => void): () => void;
  watchInvites(onChange: () => void): () => void;

  listCustomGames(): Promise<CustomGame[]>;
  createCustomGame(name: string, data: CustomGameData): Promise<string>;
  updateCustomGame(gameId: string, changes: Partial<Pick<CustomGame, 'name' | 'data'>>): Promise<void>;
  deleteCustomGame(gameId: string): Promise<void>;

  /** Returns the value to save as a run's `thumbnail`. Pictures no run uses are cleaned up. */
  saveThumbnail(picture: Blob): Promise<string>;
  getThumbnail(thumbnail: string): Promise<Blob | null>;

  /** Everything saved, as the text of one file. */
  createBackup(): Promise<string>;
  /** Fails if the text isn't a backup the app can use. Changes nothing. */
  checkBackup(text: string): Promise<void>;
  /**
   * Refuses the whole file if anything in it is off. On the device it replaces everything saved. Online it adds what
   * isn't there yet, one run at a time, so trying again after a lost connection finishes the job.
   */
  restoreBackup(text: string): Promise<BroughtIn>;
  deleteEverything(): Promise<void>;
}

/** What's saved on this device. All there is without a server; with one, only how the app looks and runs from before accounts. */
export const deviceStore: Store = createLocalStore();
export const store: Store = hasServer ? createOnlineStore(deviceStore) : deviceStore;
export { hasServer };
