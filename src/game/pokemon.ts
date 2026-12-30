import type { PokemonType } from '../components/icons';
import rows from './pokemon.json';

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
export const pictureOf = (p: Pokemon, size: 'icons' | 'pokedex') => `/pokemon/${size}/${String(p.no).padStart(4, '0')}.webp`;
export const evolutionsOf = (p: Pokemon) => POKEMON.filter((q) => q.from === p.no);

const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase().trim();
const searchable = POKEMON.map((p) => plain(p.name));

/** Names that start with what was typed come first. */
export function searchPokemon(typed: string): Pokemon[] {
  const q = plain(typed);
  if (!q) return [];
  const starts: Pokemon[] = [];
  const has: Pokemon[] = [];
  searchable.forEach((name, i) => {
    if (name.startsWith(q)) starts.push(POKEMON[i]!);
    else if (name.includes(q)) has.push(POKEMON[i]!);
  });
  return [...starts, ...has];
}
