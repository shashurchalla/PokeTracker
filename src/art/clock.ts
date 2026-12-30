// One clock for everything that moves on its own. It only runs while something is on screen, and the browser
// stops it when the tab is hidden.
type Draw = (seconds: number) => void;

const drawing = new Set<Draw>();
/** A little under a 30th of a second, so a screen of any speed settles on about 30 pictures a second. */
const APART = 30;
let frame = 0;
let last = 0;

function tick(now: number) {
  frame = requestAnimationFrame(tick);
  if (last && now - last < APART) return;
  // After a pause, carry on from where it was.
  const seconds = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
  last = now;
  for (const draw of [...drawing]) {
    if (!drawing.has(draw)) continue;
    try {
      draw(seconds);
    } catch {
      // One picture that can't be drawn is only decoration, and the rest carry on.
    }
  }
}

/** Calls `draw` for every picture, with the seconds since the last one. Returns how to stop. */
export function onTick(draw: Draw): () => void {
  const own: Draw = (seconds) => draw(seconds);
  drawing.add(own);
  if (!frame) frame = requestAnimationFrame(tick);
  return () => {
    drawing.delete(own);
    if (drawing.size > 0 || !frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  };
}
