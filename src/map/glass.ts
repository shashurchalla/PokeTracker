// Where the handheld's glass and the map have to line up, so going from one to the other looks like one shot.

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
/** Where a landmark stands in the window, and how large one unit of its drawing is. */
export interface Landing {
  x: number;
  y: number;
  unit: number;
}

/** A little more than needed, so no edge shows. */
const SPARE = 1.04;

/** How a page has to be moved and enlarged for the glass to fill the window, with its middle in the middle. */
export function cover({ left, top, width, height }: Box, vw: number, vh: number): { scale: number; x: number; y: number } {
  if (!(width > 0 && height > 0)) return { scale: 1, x: 0, y: 0 };
  const scale = Math.max(1, (vw / width) * SPARE, (vh / height) * SPARE);
  return { scale, x: vw / 2 - (left + width / 2) * scale, y: vh / 2 - (top + height / 2) * scale };
}

/** Where the landmark is once a glass of this shape fills the window. */
export function landingFor(shape: number, vw: number, vh: number): Landing {
  const width = Math.max(vw, vh * shape) * SPARE;
  const height = width / shape;
  return { x: vw / 2, y: vh / 2 + height * 0.2, unit: Math.min(width / 5.1, height / 3.3) };
}
