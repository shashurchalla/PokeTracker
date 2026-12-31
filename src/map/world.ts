// The regions, and which of them each game shows. A region is only loaded when a run in it is opened.
import type { MarkKind } from './marks';

/** A region as it's written down. Lines are "x,y x,y", in units: a town is about one across. */
export interface Drawn {
  name: string;
  /** The first town. */
  start: string;
  wide: number;
  tall: number;
  compass: string;
  land: string[];
  lakes: string[];
  /** Land inside a lake. */
  isles: string[];
  rivers: string[];
  /** Middle, and half of how wide and tall it is. */
  hills: [number, number, number, number][];
  /** Kind, where, how large, and which way it's turned if that matters. */
  marks: [MarkKind, number, number, number, number?][];
  /** Id, name, kind and where. The last says which versions have it. Kinds are town, city, route, place, area and league, by their first letter. */
  places: [string, string, string, number, number, string?][];
  /** Smaller places that are only shown in a game that stops there: id, name, where, and what they're reached from. ~ is over water, and - has no road. */
  more: [string, string, number, number, string, string?][];
  /** Whether it crosses water, the places it joins with >x,y for a bend, and which versions have it. */
  roads: [boolean, string, string?][];
}
/** A region as one game shows it. */
export interface Sheet {
  drawn: Drawn;
  /** The versions it is. */
  tags: readonly string[];
  start: string;
}

const REGIONS = {
  kanto: () => import('./regions/kanto'),
  sevii: () => import('./regions/sevii'),
  johto: () => import('./regions/johto'),
  hoenn: () => import('./regions/hoenn'),
  sinnoh: () => import('./regions/sinnoh'),
  unova: () => import('./regions/unova'),
  kalos: () => import('./regions/kalos'),
  alola: () => import('./regions/alola'),
  galar: () => import('./regions/galar'),
  armor: () => import('./regions/armor'),
  tundra: () => import('./regions/tundra'),
} satisfies Record<string, () => Promise<{ default: Drawn }>>;

type Page = [region: keyof typeof REGIONS, tags?: string, start?: string];
const KANTO: Page[] = [['kanto', 'rby']];
const ISLANDS: Page[] = [['kanto', 'frlg'], ['sevii']];
const johto = (tag: string): Page[] => [['johto', tag], ['kanto', tag === 'hgss' ? 'hgss' : 'gsc']];
const GALAR: Page[] = [['armor'], ['tundra']];

/** By game id, starting with the region the game starts in. */
const GAMES = new Map<string, Page[]>([
  ...['red', 'blue', 'yellow', 'blue-kaizo', 'yellow-kaizo'].map((id): [string, Page[]] => [id, KANTO]),
  ...['firered', 'leafgreen', 'radical-red'].map((id): [string, Page[]] => [id, ISLANDS]),
  ...['lets-go-pikachu', 'lets-go-eevee'].map((id): [string, Page[]] => [id, [['kanto', 'lgpe']]]),
  ...['gold', 'silver'].map((id): [string, Page[]] => [id, johto('gs')]),
  ...['crystal', 'crystal-kaizo', 'crystal-kaizo-plus', 'crystal-advance-redux'].map((id): [string, Page[]] => [id, johto('c')]),
  ...['heartgold', 'soulsilver'].map((id): [string, Page[]] => [id, johto('hgss')]),
  ...['ruby', 'sapphire'].map((id): [string, Page[]] => [id, [['hoenn', 'rs']]]),
  ...['emerald', 'emerald-kaizo'].map((id): [string, Page[]] => [id, [['hoenn', 'e']]]),
  ...['omega-ruby', 'alpha-sapphire'].map((id): [string, Page[]] => [id, [['hoenn', 'oras']]]),
  ...['diamond', 'pearl'].map((id): [string, Page[]] => [id, [['sinnoh', 'dp']]]),
  ...['platinum', 'platinum-kaizo', 'renegade-platinum'].map((id): [string, Page[]] => [id, [['sinnoh', 'pt']]]),
  ...['brilliant-diamond', 'shining-pearl'].map((id): [string, Page[]] => [id, [['sinnoh', 'bdsp']]]),
  ['black', [['unova', 'b bw']]],
  ['white', [['unova', 'w bw']]],
  ['black-2', [['unova', 'b2 22', 'aspertia']]],
  ['white-2', [['unova', 'w2 22', 'aspertia']]],
  ...['x', 'y'].map((id): [string, Page[]] => [id, [['kalos', 'xy']]]),
  ...['sun', 'moon'].map((id): [string, Page[]] => [id, [['alola', 'sm']]]),
  ...['ultra-sun', 'ultra-moon'].map((id): [string, Page[]] => [id, [['alola', 'usum']]]),
  ['sword', [['galar', 'sw'], ...GALAR]],
  ['shield', [['galar', 'sh'], ...GALAR]],
]);
export const gamesWithMaps = () => GAMES.keys();

/** The regions of a built-in game. None for a game that has no drawn region, which gets an island made from its stops. */
export function loadMaps(gameId: string): Promise<Sheet[]> {
  return Promise.all(
    (GAMES.get(gameId) ?? []).map(async ([region, tags, start]) => {
      const { default: drawn } = await REGIONS[region]();
      return { drawn, tags: tags?.split(' ') ?? [], start: start ?? drawn.start };
    }),
  );
}
