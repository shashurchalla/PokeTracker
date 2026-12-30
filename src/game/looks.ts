import type { Place } from '../art/places';

// The plain colors a region can have. Each is in design/tokens.css.
export const LOOKS = ['green', 'red', 'blue', 'sky', 'sand', 'leaf', 'purple', 'gray'] as const;
export type Look = (typeof LOOKS)[number];

const REGIONS: Record<string, { look: Look; place: Place }> = {
  Kanto: { look: 'red', place: 'forest' },
  Johto: { look: 'sand', place: 'tower' },
  Hoenn: { look: 'green', place: 'cave' },
  Sinnoh: { look: 'blue', place: 'peak' },
  Unova: { look: 'gray', place: 'city' },
  Kalos: { look: 'sky', place: 'town' },
  Alola: { look: 'leaf', place: 'volcano' },
  Galar: { look: 'purple', place: 'dome' },
  Borrius: { look: 'sky', place: 'volcano' },
};
const regionOf = (region: string | undefined) => (region !== undefined && Object.hasOwn(REGIONS, region) ? REGIONS[region] : undefined);
export const lookOfRegion = (region: string): Look => regionOf(region)?.look ?? 'sky';

/** The places a player can put on a run. A picked one is saved as `color:cave`. */
export const PICK_PLACES = ['cave', 'volcano', 'dome', 'peak', 'town', 'forest', 'tower', 'city'] as const satisfies readonly Place[];

/** What a run shows. Runs from before there were places have a plain color, and show one that suits their region. */
export const placeOf = (thumbnail: string, region?: string): Place =>
  PICK_PLACES.find((place) => thumbnail === `color:${place}`) ?? regionOf(region)?.place ?? 'cave';
