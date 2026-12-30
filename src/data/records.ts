// The shape of everything that is saved, and the limits on it.
// Import these from './store', not from here.

export type PlayStyle = 'normal' | 'nuzlocke' | 'linklock' | 'custom';
export type EncounterState = 'team' | 'box' | 'lost' | 'released' | 'missed';
export type LivingState = 'team' | 'box';
/** A date and time in ISO form. */
export type Timestamp = string;

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  /** `pokemon-0258`, `trainer-brock`, or null for the player's initial. */
  avatar: string | null;
  avatar_color: string;
  created_at: Timestamp;
}

export interface CustomGameData {
  stops: unknown[];
  [key: string]: unknown;
}

export interface CustomGame {
  id: string;
  owner_id: string;
  name: string;
  data: CustomGameData;
  updated_at: Timestamp;
}

export interface Run {
  id: string;
  creator_id: string;
  name: string;
  /** A built-in game's id, or `custom`. */
  game_id: string;
  game_name: string;
  /** A copy of a custom game, frozen when the run starts. */
  game_data: CustomGameData | null;
  play_style: PlayStyle;
  thumbnail: string;
  created_at: Timestamp;
  finished_at: Timestamp | null;
}

export interface RunMember {
  run_id: string;
  user_id: string;
  /** This player's own order on the home page. */
  sort_order: number;
  joined_at: Timestamp;
}

export interface RunRule {
  run_id: string;
  rule_key: string;
  /** Only for a player's own rules. */
  label: string | null;
  enabled: boolean;
}

export interface Attempt {
  id: string;
  run_id: string;
  number: number;
  started_at: Timestamp;
  ended_at: Timestamp | null;
  end_note: string | null;
}

export interface Encounter {
  id: string;
  attempt_id: string;
  user_id: string;
  location_id: string;
  species: string | null;
  nickname: string | null;
  level: number | null;
  is_shiny: boolean;
  /** A second catch at one location. */
  is_extra: boolean;
  state: EncounterState;
  death_id: string | null;
  released_by: string | null;
  created_at: Timestamp;
}

export interface Death {
  id: string;
  attempt_id: string;
  encounter_id: string;
  caused_by: string;
  died_at: string;
  foe: string | null;
  created_at: Timestamp;
}

export interface Badge {
  attempt_id: string;
  user_id: string;
  gym_id: string;
  beaten_at: Timestamp;
}

export interface Position {
  attempt_id: string;
  user_id: string;
  location_id: string;
}

export type Theme = 'dark' | 'light';
export type SortBy = 'recent' | 'name' | 'own';

/** How this device shows the app. */
export interface Preferences {
  theme: Theme;
  sort: SortBy;
}

export const LIMITS = {
  runName: 40,
  gameName: 60,
  customGameName: 40,
  customGameBytes: 200_000,
  displayName: 24,
  ruleLabel: 80,
  endNote: 120,
  nickname: 12,
  foe: 40,
  minLevel: 1,
  maxLevel: 100,
  teamSize: 6,
  thumbnailBytes: 1_000_000,
  /** The longest side of a saved thumbnail. */
  thumbnailSide: 512,
  /** A picture picked from the device, before it's made small. */
  pictureFileBytes: 10_000_000,
  picturePixels: 50_000_000,
  backupBytes: 60_000_000,
  stopName: 60,
  search: 60,
  pastedList: 50_000,
} as const;

export const PATTERNS = {
  gameId: /^[a-z0-9-]{1,60}$/,
  placeId: /^[a-z0-9-]{1,60}$/,
  species: /^[a-z0-9-]{1,40}$/,
  ruleKey: /^[a-z0-9_]{1,40}$/,
  thumbnail: /^(color:[a-z]{1,20}|image:[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp)$/,
  avatar: /^(pokemon-[0-9]{4}|trainer-[a-z0-9-]{1,40})$/,
  avatarColor: /^#[0-9A-F]{6}$/,
} as const;

/**
 * What can still be caught at a location, given what's logged there. "First encounter" is the one rule the
 * app holds players to. With "Shinies exempt", shinies are always welcome and never use the location up.
 */
export function secondCatch(
  rules: readonly Pick<RunRule, 'rule_key' | 'enabled'>[],
  here: readonly Pick<Encounter, 'is_shiny'>[],
): 'any' | 'shiny' | 'none' {
  const on = (key: string) => rules.some((r) => r.rule_key === key && r.enabled);
  if (!on('first') || here.length === 0) return 'any';
  if (!on('shiny')) return 'none';
  return here.some((e) => !e.is_shiny) ? 'shiny' : 'any';
}

/**
 * `invalid`: a value breaks a limit. `refused`: the action isn't allowed right now.
 * `unavailable`: saving itself isn't working, so trying again may help.
 */
export type StoreErrorCode = 'invalid' | 'refused' | 'unavailable';

/** The only error the store throws. Its message is written for players and can be shown as it is. */
export class StoreError extends Error {
  readonly code: StoreErrorCode;

  constructor(code: StoreErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'StoreError';
    this.code = code;
  }
}
