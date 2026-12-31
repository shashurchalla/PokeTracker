// Chooses which name tags to show, and on which side of their stops, so none cover each other.

export interface Tag {
  /** Where the stop is on the screen. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Higher ones choose first. */
  rank: number;
  /** From the middle of its stop, when it isn't the usual. */
  apart?: number;
}
export type Side = 'right' | 'left' | 'below' | 'above' | 'right-below' | 'left-below' | 'right-above' | 'left-above';

/** From the middle of a stop to its tag. */
export const APART = 14;
const DOT = 9;
const SIDES: Side[] = ['right', 'left', 'below', 'above', 'right-below', 'left-below', 'right-above', 'left-above'];

export interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const meet = (a: Area, b: Area) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function areaOf({ x, y, width, height, apart = APART }: Tag, side: Side): Area {
  const [across, down] = side.split('-') as [string, string?];
  // At a corner it's as close as beside.
  const [far, deep] = down ? [apart - 3, apart - 6] : [apart, apart];
  const left = across === 'right' ? x + far : across === 'left' ? x - far - width : x - width / 2;
  const top = side === 'below' || down === 'below' ? y + deep : side === 'above' || down === 'above' ? y - deep - height : y - height / 2;
  return { left, top, right: left + width, bottom: top + height };
}

/** The side for each tag, or null for those that aren't shown. None go over what's `taken`. */
export function placeLabels(tags: readonly Tag[], width: number, height: number, most: number, taken: readonly Area[] = []): (Side | null)[] {
  const sides: (Side | null)[] = tags.map(() => null);
  const shown = tags.flatMap(({ x, y }, i) => (x >= 0 && x <= width && y >= 0 && y <= height ? [i] : []));
  const dots = shown.map((i): Area => ({ left: tags[i]!.x - DOT, top: tags[i]!.y - DOT, right: tags[i]!.x + DOT, bottom: tags[i]!.y + DOT }));
  const placed: Area[] = [];
  for (const i of [...shown].sort((a, b) => tags[b]!.rank - tags[a]!.rank || a - b)) {
    if (placed.length >= most) break;
    let best: Side | null = null;
    let least = Infinity;
    for (const side of SIDES) {
      const area = areaOf(tags[i]!, side);
      if (area.left < 0 || area.top < 0 || area.right > width || area.bottom > height || placed.some((p) => meet(p, area)) || taken.some((p) => meet(p, area))) continue;
      const covers = dots.reduce((n, dot) => n + (meet(dot, area) ? 1 : 0), 0);
      if (covers < least) [best, least] = [side, covers];
    }
    if (!best) continue;
    sides[i] = best;
    placed.push(areaOf(tags[i]!, best));
  }
  return sides;
}
