import { useEffect, useRef } from 'react';
import { onTick } from './clock';
import { outline } from './places';
import type { Place } from './places';

/** The colors come from the page's own variables, so every mode has its own. */
function inks(place: Place, tinted: boolean) {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return { main: read(tinted ? `--place-${place}` : '--glow'), accent: read('--line-amber'), red: read('--fringe-red'), blue: read('--fringe-blue'), glows: read('color-scheme') !== 'light' };
}

function trace(points: Float32Array): Path2D {
  const path = new Path2D();
  for (let i = 0; i < points.length; i += 4) {
    path.moveTo(points[i]!, points[i + 1]!);
    path.lineTo(points[i + 2]!, points[i + 3]!);
  }
  return path;
}

/** Radians a second. */
const PACE = 0.35;
const START = 0.55;
/** How far round each run's place has turned, so it looks the same wherever its cartridge goes. */
const turned = new Map<string, number>();

interface PlaceArtProps {
  place: Place;
  tinted?: boolean;
  still?: boolean;
  /** The run it's for, when its cartridge moves about. */
  of?: string;
}

/** A place drawn in lines of light, turning slowly. Only decoration, so what it shows is always said in words nearby. */
export function PlaceArt({ place, tinted = false, still = false, of }: PlaceArtProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current!;
    const pen = element.getContext('2d');
    if (!pen) return;
    let angle = (of && turned.get(of)) || START;
    let ink = inks(place, tinted);
    let stop: (() => void) | null = null;
    let seen = false;

    const draw = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      const sharp = Math.min(2, devicePixelRatio || 1);
      const [w, h] = [Math.round(width * sharp), Math.round(height * sharp)];
      if (w === 0 || h === 0) return;
      if (element.width !== w || element.height !== h) [element.width, element.height] = [w, h];
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, w, h);
      const { main, accent } = outline(place, angle, width, height);
      pen.lineCap = 'round';
      for (const [points, color] of [[main, ink.main], [accent, ink.accent]] as const) {
        const path = trace(points);
        const stroke = (style: string, thick: number, clear: number, shift = 0) => {
          pen.setTransform(sharp, 0, 0, sharp, shift * sharp, 0);
          pen.strokeStyle = style;
          pen.lineWidth = thick;
          pen.globalAlpha = clear;
          pen.stroke(path);
        };
        if (ink.glows) {
          stroke(color, 4.5, 0.12);
          stroke(ink.red, 1, 1, -0.7);
          stroke(ink.blue, 1, 1, 0.7);
        }
        stroke(color, 1.1, 1);
      }
    };

    // Drawn before it's scrolled to as well, since its cartridge can be sent for at any time.
    draw();
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const settle = () => {
      stop?.();
      stop = null;
      if (!seen) return;
      draw();
      if (!calm.matches && !still) {
        stop = onTick((seconds) => {
          angle += seconds * PACE;
          if (of) turned.set(of, angle);
          draw();
        });
      }
    };
    const watch = new IntersectionObserver((entries) => {
      seen = entries.at(-1)!.isIntersecting;
      settle();
    }, { rootMargin: '80px' });
    watch.observe(element);
    const resized = new ResizeObserver(draw);
    resized.observe(element);
    const recolored = new MutationObserver(() => {
      ink = inks(place, tinted);
      draw();
    });
    recolored.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    calm.addEventListener('change', settle);
    return () => {
      stop?.();
      watch.disconnect();
      resized.disconnect();
      recolored.disconnect();
      calm.removeEventListener('change', settle);
    };
  }, [place, tinted, still, of]);
  return <canvas ref={canvas} className="place-art" aria-hidden="true" />;
}
