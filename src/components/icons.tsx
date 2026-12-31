// Every icon in the app, as SVG paths on a 24 by 24 grid.

/** Drawn as outlines. */
const LINES = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5 21 21',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  turnLeft: 'M5 12a7 7 0 1 0 2.500-5.400M4 4v5h5',
  turnRight: 'M19 12a7 7 0 1 1-2.500-5.400M20 4v5h-5',
  whole: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  eye: 'M3 12c3-4.500 6-6.500 9-6.500s6 2 9 6.500c-3 4.500-6 6.500-9 6.500S6 16.500 3 12zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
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
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  pencil: 'M4 20h4L19 9l-4-4L4 16z',
  history: 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4M12 8v4l3 2',
  gym: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  check: 'M5 12.5l4.5 4.500L19 7.5',
  done: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 12l2.2 2.2L15.5 10',
  heart: 'M12 20C5 15 4 11 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 2-1 6-8 11z',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  map: 'M5 19h11a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h11',
  team: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  stats: 'M6 20v-7M12 20V4M18 20V9',
  rules: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  box: 'M4 8h16v12H4zM4 8l2-4h12l2 4M12 11v5M9.5 14l2.5 2.5 2.5-2.5',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.500M17.5 17.5L19 19M5 19l1.5-1.500M17.5 6.5L19 5',
  moon: 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z',
  drag: 'M5 9h14M5 15h14',
  flag: 'M6 21V4h12l-3 4 3 4H6',
  here: 'M12 3v3M12 18v3M3 12h3M18 12h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  invite: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21a6 6 0 0 1 12 0M18 8v6M15 11h6',
  swatch: 'M12 3a9 9 0 1 0 0 18c2 0 2.500-1.500 1.500-3s0-3 2-3H18a3 3 0 0 0 3-3c0-5-4-9-9-9zM7.500 12h.01M10 7.500h.01M15 7.500h.01',
  picture: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01',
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

/** Other filled shapes. */
const SHAPES = {
  trophy: 'M7 3h10v2h4v3a5 5 0 0 1-5 5 5 5 0 0 1-3 2.5V18h4v3H7v-3h4v-2.5A5 5 0 0 1 8 13a5 5 0 0 1-5-5V5h4z',
  nut: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  star: 'M12 3l2.7 5.8 6.3.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z',
} as const;

export type ShapeName = keyof typeof SHAPES;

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

export function ShapeIcon({ name, size = 22 }: { name: ShapeName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d={SHAPES[name]} />
    </svg>
  );
}

export const isPokemonType = (type: string | undefined): type is PokemonType =>
  type !== undefined && Object.hasOwn(TYPES, type);

export function TypeIcon({ type, size = 22 }: { type: PokemonType; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d={TYPES[type]} />
    </svg>
  );
}
