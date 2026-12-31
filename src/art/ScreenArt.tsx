import { useEffect, useRef } from 'react';
import { onTick } from './clock';
import { angleAt, orbit, REACH, stage, STOPS, TILT } from './orbit';
import { tubeOf } from './tube';
import { SHAPES } from './places';
import type { Place } from './places';
import { spring } from './spring';
import { comingFrom } from '../map/dive';

interface Scene {
  place: Place;
  /** How far along the route, from 0 to 1. */
  done: number;
  players: number;
  /** Changes with every run, so two runs at the same place still change over. */
  of: string;
  /** Drawn once and left alone. */
  still?: boolean;
}

const TURN = Math.PI * 2;
const START = 0.55;
const MOST_SAUCERS = 10;
/** Seconds for the band to roll down once. */
const ROLL = 7;
/** A tube is a little soft, so it doesn't need every pixel of a phone's screen. */
const SHARPEST = 1.5;

const inks = () => {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return { glow: read('--glow'), amber: read('--line-amber'), tube: read('--tube'), lit: read('--tube-lit'), craft: read('--paper'), red: read('--fringe-red'), blue: read('--fringe-blue'), roll: read('--roll'), glows: read('color-scheme') !== 'light' };
};

/** What the handheld shows: the place a run is at, with its route around it and a saucer for each player. */
export function ScreenArt(scene: Scene) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wanted = useRef(scene);
  wanted.current = scene;
  const changed = useRef(() => {});
  /** Someone coming out of a run has the place in view already, so it doesn't rise again. */
  const standing = useRef(comingFrom() !== null);

  useEffect(() => {
    const element = canvas.current!;
    const glass = element.getContext('2d');
    // Everything is drawn here first, then shown the way an old tube would.
    const layer = document.createElement('canvas');
    const pen = layer.getContext('2d');
    if (!pen || !glass) return;
    const copy = document.createElement('canvas');
    const tube = tubeOf(glass);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const resting = () => calm.matches || wanted.current.still === true;
    let ink = inks();
    let shown = wanted.current;
    let angle = START;
    let time = 0;
    let tear = 0;
    let seen = false;
    let stop: (() => void) | null = null;
    const rise = spring(0, 95, 10);
    const along = spring(0, 26, 9.5);

    const draw = () => {
      const [width, height, sharp] = [element.clientWidth, element.clientHeight, Math.min(SHARPEST, devicePixelRatio || 1)];
      const [w, h] = [Math.round(width * sharp), Math.round(height * sharp)];
      if (w === 0 || h === 0) return;
      for (const one of [element, layer]) if (one.width !== w || one.height !== h) [one.width, one.height] = [w, h];
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      pen.clearRect(0, 0, width, height);
      pen.lineCap = pen.lineJoin = 'round';
      const { unit, x, y } = stage(width, height);
      const [up, back] = [Math.cos(TILT), Math.sin(TILT)];
      const stroke = (path: Path2D, color: string, thick: number, clear = 1) => {
        pen.strokeStyle = color;
        pen.lineWidth = thick;
        pen.globalAlpha = clear;
        pen.stroke(path);
      };
      const ring = (reach: number, from: number, to: number) => {
        const path = new Path2D();
        path.ellipse(x, y, reach * unit, reach * unit * back, 0, from, to);
        return path;
      };

      // The ground, and a line sweeping round it
      for (const reach of [0.45, 0.9, 1.35]) stroke(ring(reach, 0, TURN), ink.glow, 1, 0.3);
      const spokes = new Path2D();
      const spoke = (path: Path2D, a: number, from: number) => {
        path.moveTo(x + Math.cos(a) * from * unit, y + Math.sin(a) * from * unit * back);
        path.lineTo(x + Math.cos(a) * 1.35 * unit, y + Math.sin(a) * 1.35 * unit * back);
      };
      for (let i = 0; i < 24; i++) spoke(spokes, (i / 24) * TURN - angle, 0.15);
      stroke(spokes, ink.glow, 1, 0.18);
      for (let i = 0; i < 12; i++) {
        const line = new Path2D();
        spoke(line, time * 0.9 - i * 0.04, 0);
        stroke(line, ink.glow, 1.6, 0.4 * (1 - i / 12));
      }

      // The place, standing up out of the ground
      const tall = Math.max(0, rise.at);
      const wide = 1 + (1 - Math.min(1.25, tall)) * 0.22;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const lines = [new Path2D(), new Path2D()] as const;
      for (const [a, b, c, d, e, f, mark] of SHAPES[shown.place]()) {
        const path = lines[mark ? 1 : 0];
        path.moveTo(x + (a * cos - c * sin) * wide * unit, y - (b * tall * up - (a * sin + c * cos) * wide * back) * unit);
        path.lineTo(x + (d * cos - f * sin) * wide * unit, y - (e * tall * up - (d * sin + f * cos) * wide * back) * unit);
      }
      const clear = Math.min(1, 0.25 + tall);
      for (const [path, color] of [[lines[0], ink.glow], [lines[1], ink.amber]] as const) {
        stroke(path, color, 1.5, clear);
      }
      if (shown.place === 'volcano' && tall > 0.6 && !resting()) {
        for (let i = 0; i < 4; i++) {
          const life = (time * 0.22 + i / 4) % 1;
          const puff = new Path2D();
          puff.arc(x + Math.sin(i * 2 + life * 4) * 0.1 * life * unit, y - (1.2 + life * 0.6) * up * unit, unit * (0.05 + life * 0.13), 0, TURN);
          stroke(puff, ink.amber, 1.5, Math.sin(life * Math.PI) * 0.8);
        }
      }

      // The route, and what's done of it
      const at = Math.max(0, Math.min(STOPS - 1, along.at));
      stroke(ring(REACH, angleAt(0), angleAt(STOPS - 1)), ink.glow, 1.4, 0.5);
      if (at > 0.01) {
        stroke(ring(REACH, angleAt(0), angleAt(at)), ink.amber, 3.6);
      }
      for (let i = 0; i < STOPS; i++) {
        const [sx, sy] = orbit(i, width, height);
        const full = i <= at + 0.02;
        const dot = new Path2D();
        dot.arc(sx, sy, i === STOPS - 1 ? 6 : 4, 0, TURN);
        pen.globalAlpha = 1;
        pen.fillStyle = full ? ink.amber : ink.tube;
        pen.fill(dot);
        stroke(dot, full ? ink.amber : ink.glow, 2);
      }

      // The players
      const count = Math.max(1, Math.min(MOST_SAUCERS, shown.players));
      const apart = Math.min(1.6, 6 / count);
      for (let n = count - 1; n >= 0; n--) {
        const [sx, sy] = orbit(Math.max(0, at - n * apart), width, height);
        const float = sy - 20 - (resting() ? 0 : Math.sin(time * 2.2 + n) * 1.8);
        const stem = new Path2D();
        stem.moveTo(sx, sy);
        stem.lineTo(sx, float);
        stroke(stem, ink.craft, 1, 0.6);
        const stretch = 1 + Math.min(0.3, Math.abs(along.speed) * 0.05);
        pen.save();
        pen.translate(sx, float);
        pen.rotate(Math.max(-0.4, Math.min(0.4, along.speed * 0.1)));
        pen.scale(0.86 * stretch, 0.86 * (2 - stretch));
        pen.fillStyle = ink.lit;
        const top = new Path2D();
        top.arc(0, -3, 8.5, Math.PI, TURN);
        const rim = new Path2D();
        rim.ellipse(0, 0, 20, 7, 0, 0, TURN);
        for (const part of [top, rim]) {
          pen.globalAlpha = 1;
          pen.fill(part);
          stroke(part, ink.craft, 2);
        }
        const lamps = new Path2D('M-9 1.5h.01M0 3h.01M9 1.5h.01');
        stroke(lamps, ink.amber, 3);
        pen.restore();
      }

      // While it tunes in, the picture tears sideways.
      if (tear > 0.02) {
        if (copy.width !== w || copy.height !== h) [copy.width, copy.height] = [w, h];
        const other = copy.getContext('2d')!;
        other.clearRect(0, 0, w, h);
        other.drawImage(layer, 0, 0);
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.globalAlpha = 1;
        pen.clearRect(0, 0, w, h);
        for (let row = 0; row < h; row += 14) {
          const tall = Math.min(14, h - row);
          pen.drawImage(copy, 0, row, w, tall, Math.sin(row * 0.021 + time * 17) * tear * 46 * sharp, row, w, tall);
        }
      }
      // While it tunes in, the colors come further apart too.
      tube(layer, ink, sharp, 1.4 + tear * 3);
      // A faint band rolls slowly down the picture.
      if (!resting()) {
        const tall = h * 0.4;
        const top = ((time / ROLL) % 1) * (h + tall) - tall;
        const band = glass.createLinearGradient(0, top, 0, top + tall);
        band.addColorStop(0, 'transparent');
        band.addColorStop(0.8, ink.roll);
        band.addColorStop(1, 'transparent');
        glass.globalAlpha = 1;
        glass.fillStyle = band;
        glass.fillRect(0, top, w, tall);
      }
    };

    const rest = () => {
      shown = wanted.current;
      along.jump(shown.done * (STOPS - 1));
      rise.jump(1);
      tear = 0;
    };
    const step = (seconds: number) => {
      time += seconds;
      angle += seconds * 0.35;
      tear = Math.max(0, tear - seconds * 3.2);
      if (shown.of !== wanted.current.of && rise.at < 0.12) {
        shown = wanted.current;
        rise.to = 1;
      }
      rise.step(seconds);
      along.step(seconds);
      draw();
    };
    const settle = () => {
      stop?.();
      stop = null;
      if (!seen) return;
      if (resting()) {
        rest();
        draw();
      } else stop = onTick(step, true);
    };
    changed.current = () => {
      const next = wanted.current;
      if (resting() || !seen) {
        rest();
        if (seen) draw();
        return;
      }
      along.to = next.done * (STOPS - 1);
      if (next.of === shown.of) {
        shown = next;
        rise.to = 1;
        return;
      }
      // The old place dips into the ground, and the next one comes up when it's gone.
      rise.to = -0.12;
      rise.speed = 1.2;
      tear = 1;
    };
    rise.to = 1;
    along.to = shown.done * (STOPS - 1);
    if (standing.current) {
      rest();
      draw();
    }

    const watch = new IntersectionObserver((entries) => {
      seen = entries.at(-1)!.isIntersecting;
      settle();
    });
    watch.observe(element);
    const resized = new ResizeObserver(() => seen && draw());
    resized.observe(element);
    const recolored = new MutationObserver(() => {
      ink = inks();
      if (seen) draw();
    });
    recolored.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    calm.addEventListener('change', settle);
    return () => {
      stop?.();
      changed.current = () => {};
      watch.disconnect();
      resized.disconnect();
      recolored.disconnect();
      calm.removeEventListener('change', settle);
    };
  }, []);
  useEffect(() => changed.current(), [scene.of, scene.place, scene.done, scene.players]);
  return <canvas ref={canvas} className="place-art" aria-hidden="true" />;
}
