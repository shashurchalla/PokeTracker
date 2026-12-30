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

function sized(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.max(1, width), Math.max(1, height)];
  return [canvas, canvas.getContext('2d')!];
}

/** Returns what puts a drawing on the glass. `apart` is how far red and blue sit from the middle. */
export function tubeOf(glass: CanvasRenderingContext2D) {
  let size = '';
  let tint = sized(1, 1);
  let glow = sized(1, 1);
  let light = sized(1, 1);
  return (drawing: HTMLCanvasElement, ink: Inks, sharp: number, apart: number) => {
    const { width: w, height: h } = drawing;
    if (size !== `${w} ${h}`) {
      size = `${w} ${h}`;
      tint = sized(Math.round(w / SOFT), Math.round(h / SOFT));
      light = sized(Math.round(w / SOFT), Math.round(h / SOFT));
      glow = sized(Math.round(w / GLOW), Math.round(h / GLOW));
    }
    const copy = ([canvas, pen]: [HTMLCanvasElement, CanvasRenderingContext2D], from: HTMLCanvasElement) => {
      pen.globalCompositeOperation = 'copy';
      pen.drawImage(from, 0, 0, canvas.width, canvas.height);
    };
    // All that's soft goes on one small layer first, so the glass is only filled twice.
    const [soft, pen] = light;
    pen.globalCompositeOperation = 'source-over';
    pen.clearRect(0, 0, soft.width, soft.height);
    if (ink.glows) {
      copy(glow, drawing);
      pen.globalAlpha = 0.85;
      pen.drawImage(glow[0], 0, 0, soft.width, soft.height);
      pen.globalAlpha = 1;
      pen.globalCompositeOperation = 'lighter';
    }
    for (const [color, by] of [[ink.red, -apart], [ink.blue, apart]] as const) {
      const [canvas, brush] = tint;
      copy(tint, drawing);
      brush.globalCompositeOperation = 'source-in';
      brush.fillStyle = color;
      brush.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(canvas, (by * sharp) / SOFT, 0);
    }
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
