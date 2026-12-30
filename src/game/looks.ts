// The plain colors a run or game can have. Each has a strong color and a tint in design/tokens.css.
export const LOOKS = ['green', 'red', 'blue', 'sky', 'sand', 'leaf', 'purple', 'gray'] as const;
export type Look = (typeof LOOKS)[number];

/** The color in a thumbnail such as `color:green`. Anything else falls back to gray. */
export function lookOf(thumbnail: string): Look {
  return LOOKS.find((l) => thumbnail === `color:${l}`) ?? 'gray';
}

const REGIONS: Record<string, Look> = { Kanto: 'red', Johto: 'sand', Hoenn: 'green', Sinnoh: 'blue', Unova: 'gray', Kalos: 'sky', Alola: 'leaf', Galar: 'purple' };
export const lookOfRegion = (region: string): Look => REGIONS[region] ?? 'sky';
