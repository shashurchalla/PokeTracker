// Shows a drawing the way an old tube would: a little soft, glowing, with its colors not quite lined up.
interface Inks {
  red: string;
  blue: string;
  /** False in light mode, where nothing glows. */
  glows: boolean;
}

/** How much smaller the copies are. Made big again they come out blurred, which costs far less than blurring. */
const SOFT = 2;
const GLOW = 7;

type Sheet = [canvas: HTMLCanvasElement, pen: CanvasRenderingContext2D];
const sheet = (canvas = document.createElement('canvas')): Sheet => [canvas, canvas.getContext('2d')!];
/** A small copy of a drawing. */
function shrink([canvas, pen]: Sheet, from: HTMLCanvasElement, width: number, height: number) {
  const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  pen.globalCompositeOperation = 'copy';
  pen.drawImage(from, 0, 0, w, h);
}

/**
 * Returns what puts all that's soft about a drawing on one small sheet, to lie under its lines. `apart` is how far red
 * and blue sit from the middle one, and `grow` how much further they get towards the edges.
 */
export function softOf(canvas?: HTMLCanvasElement) {
  const light = sheet(canvas);
  const [tint, glow] = [sheet(), sheet()];
  return (drawing: HTMLCanvasElement, ink: Inks, width: number, height: number, apart: number, grow = 0): HTMLCanvasElement => {
    const [soft, pen] = light;
    const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
    if (soft.width !== w || soft.height !== h) [soft.width, soft.height] = [w, h];
    pen.globalCompositeOperation = 'source-over';
    pen.clearRect(0, 0, w, h);
    if (ink.glows) {
      shrink(glow, drawing, (w * SOFT) / GLOW, (h * SOFT) / GLOW);
      pen.globalAlpha = 0.85;
      pen.drawImage(glow[0], 0, 0, w, h);
      pen.globalAlpha = 1;
      pen.globalCompositeOperation = 'lighter';
    }
    for (const [color, way] of [[ink.red, -1], [ink.blue, 1]] as const) {
      const [canvas, brush] = tint;
      shrink(tint, drawing, w, h);
      brush.globalCompositeOperation = 'source-in';
      brush.fillStyle = color;
      brush.fillRect(0, 0, w, h);
      const size = 1 - way * grow;
      pen.drawImage(canvas, (w * (1 - size)) / 2 + way * apart, (h * (1 - size)) / 2, w * size, h * size);
    }
    return soft;
  };
}

/** Returns what puts a drawing on the glass. */
export function tubeOf(glass: CanvasRenderingContext2D) {
  const soften = softOf();
  return (drawing: HTMLCanvasElement, ink: Inks, sharp: number, apart: number) => {
    const { width: w, height: h } = drawing;
    // All that's soft goes on one small sheet first, so the glass is only filled twice.
    const soft = soften(drawing, ink, w / SOFT, h / SOFT, (apart * sharp) / SOFT);
    glass.setTransform(1, 0, 0, 1, 0, 0);
    glass.globalAlpha = 1;
    glass.globalCompositeOperation = 'copy';
    glass.drawImage(soft, 0, 0, w, h);
    // The lines themselves go over the top, so they keep their own color.
    glass.globalCompositeOperation = 'source-over';
    glass.globalAlpha = 0.92;
    glass.drawImage(drawing, 0, 0);
  };
}

/** Returns what softens a drawing that fills its canvas, and lets the bright parts of it glow. */
export function blurOf() {
  const [half, glow] = [sheet(), sheet()];
  return (pen: CanvasRenderingContext2D, wide: number, tall: number, glows: boolean) => {
    shrink(half, pen.canvas, wide / SOFT, tall / SOFT);
    if (glows) shrink(glow, half[0], wide / GLOW, tall / GLOW);
    pen.globalAlpha = 0.4;
    pen.drawImage(half[0], 0, 0, wide, tall);
    if (glows) {
      pen.globalCompositeOperation = 'lighter';
      pen.globalAlpha = 0.22;
      pen.drawImage(glow[0], 0, 0, wide, tall);
      pen.globalCompositeOperation = 'source-over';
    }
    pen.globalAlpha = 1;
  };
}
