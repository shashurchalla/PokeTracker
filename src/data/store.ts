// Every load and save the app can do. Screens use this file and nothing else for saved data.
import { createLocalStore } from './localStore';
import type {
  Attempt,
  Badge,
  CustomGame,
  CustomGameData,
  Death,
  Encounter,
  LivingState,
  PlayStyle,
  Position,
  Preferences,
  Profile,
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
}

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
  /** The ids of the gyms beaten in the open attempt. */
  badges: string[];
}

export interface RunDetails {
  run: Run;
  members: RunMember[];
  rules: RunRule[];
  /** Oldest first. The one without an `ended_at` is open. */
  attempts: Attempt[];
}

export interface AttemptDetails {
  attempt: Attempt;
  /** Oldest first. */
  encounters: Encounter[];
  deaths: Death[];
  badges: Badge[];
  positions: Position[];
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
  setSortOrder(runId: string, sortOrder: number): Promise<void>;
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
  /** Replaces everything saved. Refuses the whole file if anything in it is off. */
  restoreBackup(text: string): Promise<void>;
  deleteEverything(): Promise<void>;
}

export const store: Store = createLocalStore();
