// The route as the handheld shows it: a ring around the place, open at the front.
export const STOPS = 13;
export const BLOCKS = 13;
export const TILT = 0.45;

/** How large one unit is, and where the middle of the ground sits. */
export const stage = (width: number, height: number) => ({ unit: Math.min(width / 5.1, height / 3.3), x: width / 2, y: height * 0.7 });
export const REACH = 2.05;
export const angleAt = (stop: number) => 2.7 + (stop / (STOPS - 1)) * 4.02;

/** Where a stop is on the glass. In between two stops works too. */
export function orbit(stop: number, width: number, height: number): [number, number] {
  const { unit, x, y } = stage(width, height);
  const angle = angleAt(stop);
  return [x + Math.cos(angle) * REACH * unit, y + Math.sin(angle) * REACH * unit * Math.sin(TILT)];
}

/** How many blocks are full. The last one only fills when the run is finished. */
export function blocksDone(done: number | undefined): number {
  if (!done || !(done > 0)) return 0;
  if (done >= 1) return BLOCKS;
  return Math.min(BLOCKS - 1, Math.max(1, Math.round(done * BLOCKS)));
}
