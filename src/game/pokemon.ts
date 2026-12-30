import type { PokemonType } from '../components/icons';
import { GAPS } from './pictureGaps';
import rows from './pokemon.json';
import { fits, readSearch } from './search';
import type { Tag } from './search';

export interface Pokemon {
  id: string;
  name: string;
  /** The number in the national Pokédex. */
  no: number;
  types: PokemonType[];
  /** The same for every Pokémon in an evolution family. */
  family: number;
  generation: number;
  /** The number of the Pokémon it evolves from, or 0. */
  from: number;
  hasPicture: boolean;
}

export const POKEMON: Pokemon[] = (rows as [string, string, string, number, number, number, number][]).map(
  ([id, name, types, family, generation, from, picture], i) => ({
    id,
    name,
    no: i + 1,
    types: types.split('/') as PokemonType[],
    family,
    generation,
    from,
    hasPicture: picture === 1,
  }),
);
const byId = new Map(POKEMON.map((p) => [p.id, p]));

export const findPokemon = (id: string | null): Pokemon | undefined => (id === null ? undefined : byId.get(id));
export const nameOf = (id: string | null): string => findPokemon(id)?.name ?? 'Unknown Pokémon';
export const pokedexNo = (p: Pokemon) => `No. ${String(p.no).padStart(4, '0')}`;
const pictureAt = (p: Pokemon, size: 'icons' | 'pokedex') => `/pokemon/${size}/${String(p.no).padStart(4, '0')}.webp`;
/** The empty space under a Pokémon in its picture, as a percentage of the picture's height. */
export const gapUnder = (p: Pokemon) => GAPS[p.no - 1] ?? 0;
/** Both sizes of a picture, with their widths, so the browser can take the one that's sharp on its screen. */
export const picturesOf = (p: Pokemon) => ({ src: pictureAt(p, 'icons'), srcSet: `${pictureAt(p, 'icons')} 256w, ${pictureAt(p, 'pokedex')} 475w` });
export const evolutionsOf = (p: Pokemon) => POKEMON.filter((q) => q.from === p.no);

/** 1 hasn't evolved, 2 has once and 3 has twice. */
export const stageOf = (p: Pokemon): number => (p.from === 0 ? 1 : 1 + stageOf(POKEMON[p.from - 1]!));

export const POKEMON_TAGS: Tag<Pokemon>[] = [
  { name: 'type', values: [...new Set(POKEMON.flatMap((p) => p.types))].sort(), most: 2, of: (p) => p.types },
  { name: 'stage', values: ['1', '2', '3'], of: (p) => [String(stageOf(p))] },
  { name: 'gen', also: 'generation', values: ['1', '2', '3', '4', '5', '6', '7', '8', '9'], of: (p) => [String(p.generation)] },
];

const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase().trim();
const searchable = POKEMON.map((p) => plain(p.name));

/** Matches by name and tag. Names that start with what was typed come first. */
export function searchPokemon(typed: string): Pokemon[] {
  const { text, filters } = readSearch(typed, POKEMON_TAGS);
  const q = plain(text);
  // One Pokémon is called Type: Null, which also reads as a tag.
  const whole = typed.includes(':') ? plain(typed).replace(/\s+/g, '') : '';
  const named: Pokemon[] = [];
  const starts: Pokemon[] = [];
  const has: Pokemon[] = [];
  searchable.forEach((name, i) => {
    const mon = POKEMON[i]!;
    if (whole && name.replace(/\s+/g, '').startsWith(whole)) named.push(mon);
    else if ((!q && filters.length === 0) || !fits(mon, filters)) return;
    else if (name.startsWith(q)) starts.push(mon);
    else if (name.includes(q)) has.push(mon);
  });
  return [...named, ...starts, ...has];
}
