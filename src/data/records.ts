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

export const CARTRIDGE_COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'brown', 'gray', 'white', 'black'] as const;
export type CartridgeColor = (typeof CARTRIDGE_COLORS)[number];

export interface RunMember {
  run_id: string;
  user_id: string;
  /** This player's own order on the home page. */
  sort_order: number;
  /** The color this player picked for the cartridge. Null is the color of its play style. */
  cartridge: CartridgeColor | null;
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

export interface RuleBreak {
  id: string;
  attempt_id: string;
  rule_key: string;
  offender_id: string;
  reported_by: string;
  /** Noticed by the offender's own app, instead of reported by a player. */
  found_by_app: boolean;
  location_id: string | null;
  note: string | null;
  created_at: Timestamp;
}

/** Names are copied in, because an invited player can't read the run yet. */
export interface Invite {
  id: string;
  run_id: string;
  from_user: string;
  to_user: string;
  from_name: string;
  run_name: string;
  game_name: string;
  created_at: Timestamp;
}

/** What players of the same run see of each other. */
export type Player = Pick<Profile, 'id' | 'display_name' | 'avatar' | 'avatar_color'>;

export type Theme = 'space' | 'light' | 'dark';
export type SortBy = 'recent' | 'name' | 'own';
/** What can be hidden on the map. */
export const MAP_LAYERS = ['towns', 'places', 'routes', 'gyms', 'stops', 'landmarks', 'terrain', 'travelled', 'player', 'radar', 'motion'] as const;
export type MapLayer = (typeof MAP_LAYERS)[number];

/** How this device shows the app. */
export interface Preferences {
  theme: Theme;
  sort: SortBy;
  /** What's hidden on the map. */
  mapOff: MapLayer[];
}

export const LIMITS = {
  runName: 40,
  gameName: 60,
  customGameName: 40,
  customGameBytes: 200_000,
  displayName: 24,
  ruleLabel: 80,
  ruleNote: 80,
  /** In one run. */
  players: 10,
  endNote: 120,
  nickname: 12,
  foe: 40,
  minLevel: 1,
  maxLevel: 100,
  teamSize: 6,
  thumbnailBytes: 500_000,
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
  friendCode: /^[A-Z0-9]{8}$/,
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
