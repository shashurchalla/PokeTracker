// Every icon in the app, as SVG paths on a 24 by 24 grid.

/** Drawn as outlines. */
const LINES = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5 21 21',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  alert: 'M12 8v5M12 16.500h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  pin: 'M12 21c-5-5-7-8-7-11a7 7 0 0 1 14 0c0 3-2 6-7 11zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  sparkle: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
  tag: 'M4 12V5a1 1 0 0 1 1-1h7l8.5 8.5-7.5 7.500zM8.5 8.500h.01',
  grave: 'M6 20V10a6 6 0 0 1 12 0v10M3 20h18M12 9v6M9.5 11.500h5',
  levelCap: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  noItems: 'M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0M3 4l18 17',
  swap: 'M4 9h15l-4-4M20 15H5l4 4',
} as const;

/** Pokémon types, drawn filled. */
const TYPES = {
  grass: 'M20 4C9 4 4 9 4 16l-1 4h3l1-2c8 1 13-4 13-14zM8 15c1-3 4-5 7-6-2 2-4 4-5 6z',
  poison: 'M12 3a8 8 0 0 0-5 14v4h10v-4a8 8 0 0 0-5-14zM9 9.500a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.600zm6 0a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.600z',
  fire: 'M13 2c.5 4-5.5 6.5-6.5 12a6 6 0 0 0 11.5 2.500c1-3-.5-5.5-2-7-.3 1.5-1 2.5-2 3 .5-4-.5-8-1-10.500z',
  flying: 'M3 6c7 0 13-1 18-3-.5 4-2.5 7-5 8.500h-2c-1 2.5-3 4-5 4.500L9 14c-3-1-5.5-4-6-8z',
  water: 'M12 2C9 7 5.5 10.5 5.5 15a6.5 6.5 0 0 0 13 0C18.5 10.5 15 7 12 2z',
  bug: 'M12 4a3 3 0 0 0-3 3h6a3 3 0 0 0-3-3zM6 9h5v11c-3.5-.5-5-3-5-6zM13 9h5v5c0 3-1.5 5.5-5 6z',
  normal: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  electric: 'M13 2L5 14h6l-1 8 9-13h-6z',
  ground: 'M2 19l6-10 4 5 3-4 7 9z',
  fairy: 'M12 2l2.5 6.500L21 12l-6.5 3.500L12 22l-2.5-6.500L3 12l6.5-3.500z',
  fighting: 'M5 8h3V5h3v3h1V5h3v3h1V7h3v7a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z',
  psychic: 'M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7s-7-2-10-7zm10-4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  rock: 'M7 4h9l5 8-5 8H7l-4-8z',
  steel: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  ice: 'M12 2l3 5h6l-3 5 3 5h-6l-3 5-3-5H3l3-5-3-5h6zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  ghost: 'M12 3a7 7 0 0 0-7 7v11l3-2 2 2 2-2 2 2 2-2 3 2V10a7 7 0 0 0-7-7zM9 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  dragon: 'M12 2l3 6 6-2-3 7 2 6-8 3-8-3 2-6-3-7 6 2zM12 11l-2 4h4z',
  dark: 'M14 3a9 9 0 1 0 7 14A8 8 0 0 1 14 3z',
} as const;

export type IconName = keyof typeof LINES;
export type PokemonType = keyof typeof TYPES;
export const ICON_NAMES = Object.keys(LINES) as IconName[];
export const POKEMON_TYPES = Object.keys(TYPES) as PokemonType[];

/** Decoration only, so always put a name next to it or on the button around it. */
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={LINES[name]} />
    </svg>
  );
}

export function TypeIcon({ type, size = 22 }: { type: PokemonType; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d={TYPES[type]} />
    </svg>
  );
}
