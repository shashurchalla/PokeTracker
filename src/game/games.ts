import list from '../../data/games/index.json';
import type { CustomGame, Run } from '../data/store';
import { checkGame } from './checkGame';
import type { Game } from './checkGame';
import { fits, readSearch } from './search';
import type { Tag } from './search';

export type { Game, Stop } from './checkGame';

export interface GameInfo {
  id: string;
  name: string;
  region: string;
  kind: 'main' | 'hack' | 'custom';
  /** False until a person has read through its route and levels. */
  checked: boolean;
}

/** The built-in games that can be played. */
export const GAMES: GameInfo[] = list.filter((g) => g.ready).map((g) => ({ ...g, kind: g.kind as GameInfo['kind'] }));

const files = import.meta.glob<unknown>(['../../data/games/*.json', '!**/index.json', '!**/*.schema.json'], { import: 'default' });

export function customGameInfo(game: CustomGame): GameInfo {
  return { id: game.id, name: game.name, region: '', kind: 'custom', checked: true };
}

/** Built-in games are shown with the series name in front. */
export const fullName = (game: Pick<GameInfo, 'name' | 'kind'>) =>
  game.kind === 'main' && !game.name.startsWith("Let's Go") ? `Pokémon ${game.name}` : game.name;

export async function loadBuiltInGame(id: string): Promise<Game> {
  const load = Object.hasOwn(files, `../../data/games/${id}.json`) ? files[`../../data/games/${id}.json`] : undefined;
  if (!load) throw new Error('This game is no longer in the app.');
  return checkGame(await load());
}

/** The game a run is played on. A custom game is checked again, because it was typed by someone. */
export async function loadGameOf(run: Run): Promise<Game> {
  if (run.game_data === null) return loadBuiltInGame(run.game_id);
  const { source_id: _source, ...data } = run.game_data;
  return checkGame(data);
}

export const GAME_TAGS: Tag<GameInfo>[] = [
  { name: 'region', values: [...new Set(GAMES.map((g) => g.region.toLowerCase()))], of: (g) => [g.region] },
  { name: 'kind', values: ['main', 'hack', 'custom'], of: (g) => [g.kind] },
];

/** Matches games by name, region or tag. */
export function searchGames(games: readonly GameInfo[], typed: string): GameInfo[] {
  const { text, filters } = readSearch(typed, GAME_TAGS);
  const q = text.toLowerCase();
  return games.filter((g) => fits(g, filters) && `${fullName(g)} ${g.region}`.toLowerCase().includes(q));
}

/** The region of a run's game. A custom game has none. */
export const regionOfRun = (run: Pick<Run, 'game_id' | 'game_data'>): string | undefined => (run.game_data ? undefined : GAMES.find((g) => g.id === run.game_id)?.region);
