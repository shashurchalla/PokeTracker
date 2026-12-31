// Going into a run through the handheld's glass, and back out of it. Only one picture of the screen moves, never the
// page itself: a page would be drawn again at every size, and that takes longer than the whole trip.
import type { MouseEvent } from 'react';
import { hush } from '../art/clock';
import { prepareHome } from '../pages/loadHome';
import { navigate } from '../router';
import { cover, landingFor } from './glass';
import type { Landing } from './glass';

const PRESS = 90;
const GROW = 780;
/** When the page is out of sight, so the next one can take its place while the picture still moves. */
const SHUT = 0.58;
const HANDOVER = 300;
const CONTROLS = 800;
const UNCOVER = 180;
const SHRINK = 640;
const BLEND = 90;
/** However it goes, the page is never kept from the player longer than this. */
const LONGEST = 4000;

/** What the page is doing, for the styles: everything but the map waits out of sight, arrives, or leaves. */
type Doing = 'glass' | 'in' | 'show' | 'out';

export interface OpenMap {
  run: string;
  /** Whether it's on screen, so it can be seen flying in. */
  seen: () => boolean;
  /** Flies the camera into the place where the player is, and gives a picture of the whole window. */
  leave: (landing: Landing) => Promise<HTMLCanvasElement>;
}

let busy = false;
let going: { run: string; landing: Landing; grown: Promise<unknown> } | null = null;
let coming: string | null = null;
let map: OpenMap | null = null;
/** What lies over the page: a shade that hides it, and the picture. */
let sheet: { root: HTMLElement; shade: HTMLElement } | null = null;
let timer = 0;
let shape = 1.65;

export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = () => document.getElementById('root')!;
const wait = (time: number) => new Promise<void>((done) => setTimeout(done, time));
const over = (playing: Animation) => new Promise<void>((done) => (playing.onfinish = playing.oncancel = () => done()));
const fade = (what: HTMLElement, to: 0 | 1, duration: number, delay = 0) =>
  over(what.animate([{ opacity: 1 - to }, { opacity: to }], { duration, delay, easing: 'ease-out', fill: 'both' }));
const doing = (what: Doing | null) => {
  if (what) document.documentElement.dataset.dive = what;
  else delete document.documentElement.dataset.dive;
};

function begin() {
  busy = true;
  root().inert = true;
  hush(LONGEST);
  clearTimeout(timer);
  timer = window.setTimeout(end, LONGEST);
}

/** Puts everything back as it should be, wherever it had got to. */
function end() {
  clearTimeout(timer);
  hush(0);
  sheet?.root.remove();
  sheet = going = coming = null;
  busy = false;
  root().inert = false;
  doing(null);
}

/** Lays this over everything, with a shade under it. */
function lay(picture: HTMLElement) {
  sheet?.root.remove();
  const [cloth, shade] = [document.createElement('div'), document.createElement('div')];
  cloth.className = 'dive-cover';
  cloth.setAttribute('aria-hidden', 'true');
  shade.className = 'dive-shade';
  cloth.append(shade, picture);
  document.body.append(cloth);
  sheet = { root: cloth, shade };
  return sheet;
}
async function lift(time: number) {
  const from = sheet;
  if (!from) return;
  await fade(from.root, 0, time);
  from.root.remove();
  if (sheet === from) sheet = null;
}

const glassOf = () => document.querySelector<HTMLElement>('.handheld-picture');
const inWindow = (box: DOMRect | undefined): box is DOMRect => !!box && box.width > 0 && box.bottom >= 40 && box.top <= innerHeight - 40;

/** A picture of the screen and the frame around it, lying right over them, and how it moves so the glass fills the window. */
function faceOf(glass: HTMLElement, box: DOMRect) {
  const [bezel, screen, seen] = [glass.closest<HTMLElement>('.handheld-bezel')!, glass.closest<HTMLElement>('.handheld-screen')!, glass.querySelector('canvas')];
  const at = bezel.getBoundingClientRect();
  const sharp = seen && seen.width > 0 ? seen.width / box.width : 1;
  const face = document.createElement('canvas');
  face.className = 'dive-face';
  [face.width, face.height] = [Math.max(1, Math.round(at.width * sharp)), Math.max(1, Math.round(at.height * sharp))];
  Object.assign(face.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` });
  const pen = face.getContext('2d');
  if (pen) {
    pen.scale(face.width / at.width, face.height / at.height);
    const plate = (of: HTMLElement, color: string) => {
      const [edge, style] = [of.getBoundingClientRect(), getComputedStyle(of)];
      const [x = 0, y = x] = style.borderTopLeftRadius.split(' ').map((r) => parseFloat(r) || 0);
      pen.beginPath();
      pen.roundRect(edge.left - at.left, edge.top - at.top, edge.width, edge.height, { x, y });
      pen.fillStyle = color;
      pen.fill();
    };
    plate(bezel, getComputedStyle(bezel).backgroundColor);
    plate(screen, getComputedStyle(document.documentElement).getPropertyValue('--tube').trim());
    pen.clip();
    if (seen && seen.width > 0 && seen.height > 0) pen.drawImage(seen, box.left - at.left, box.top - at.top, box.width, box.height);
  }
  const { scale, x, y } = cover(box, innerWidth, innerHeight);
  const [cx, cy] = [box.left + box.width / 2 - at.left, box.top + box.height / 2 - at.top];
  return {
    face,
    close: `translate(${x + at.left * scale - at.left}px, ${y + at.top * scale - at.top}px) scale(${scale})`,
    back: (k: number) => `translate(${cx * (1 - k)}px, ${cy * (1 - k)}px) scale(${k})`,
  };
}

/** Opens a run by going in through the screen. `prepare` starts loading it on the way. */
export async function diveIn(run: string, open: () => void, prepare: () => void) {
  if (busy) return;
  const glass = glassOf();
  const box = glass?.getBoundingClientRect();
  if (isCalm() || !glass || !inWindow(box)) return open();
  begin();
  doing('glass');
  prepare();
  document.querySelector('.handheld-select')?.animate([{ translate: '0 0' }, { translate: '0 7px', offset: 0.4 }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' });
  shape = box.width / box.height;
  const { face, close, back } = faceOf(glass, box);
  const { shade } = lay(face);
  void fade(face, 1, PRESS);
  const grown = over(
    face.animate([{ transform: 'none', easing: 'ease-out' }, { transform: back(0.965), offset: 0.24, easing: 'cubic-bezier(.6, 0, .75, .6)' }, { transform: close }], { duration: GROW, delay: PRESS, fill: 'both' }),
  );
  await fade(shade, 1, GROW * SHUT * 0.8, PRESS + GROW * SHUT * 0.2);
  // It may have taken too long, and the page is wanted back.
  if (!busy) return;
  going = { run, landing: landingFor(shape, innerWidth, innerHeight), grown };
  doing('in');
  open();
}

/** For the map that opens after a dive: where the glass had its landmark. Null when it wasn't opened that way. */
export const landingOn = (run: string): Landing | null => (going?.run === run ? going.landing : null);
/** The map is drawn, so the glass can go once it has filled the window. */
export async function uncover() {
  await going?.grown;
  void lift(HANDOVER);
}
/** The map can be seen, so everything around it comes in. */
export async function showControls() {
  if (!going) return;
  going = null;
  root().inert = false;
  doing('show');
  await wait(CONTROLS);
  if (busy && !going && !coming) end();
}
/** The run won't open, so there's nothing to wait for. */
export const giveUp = () => {
  if (going) end();
};

export function setMap(open: OpenMap): () => void {
  map = open;
  return () => {
    if (map === open) map = null;
  };
}

/** Goes back to the player's games, out through the glass when the map is on screen. */
export async function comeOut() {
  if (busy) return;
  const from = map;
  if (!from || isCalm() || !from.seen()) return navigate('/');
  begin();
  doing('out');
  prepareHome();
  const picture = await from.leave(landingFor(shape, innerWidth, innerHeight));
  if (!busy) return;
  lay(picture);
  coming = from.run;
  doing('glass');
  navigate('/');
}
/** For links to the player's games. Opening one in a new tab is the browser's business. */
export const comingOut = (event: MouseEvent) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  void comeOut();
};

/** The run that was just left, which belongs in the slot. */
export const comingFrom = () => coming;
/** The handheld has its cartridge, so its screen draws back into place. */
export async function emerge() {
  if (!coming) return;
  coming = null;
  // Time for the page to be drawn
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  if (!busy || !sheet) return;
  const { root: cloth, shade } = sheet;
  const glass = glassOf();
  const box = glass?.getBoundingClientRect();
  if (!glass || !inWindow(box)) return end();
  const { face, close, back } = faceOf(glass, box);
  const picture = shade.nextElementSibling as HTMLElement;
  cloth.insertBefore(face, picture);
  void fade(picture, 0, UNCOVER);
  void fade(shade, 0, SHRINK * 0.7, SHRINK * 0.15);
  await over(face.animate([{ transform: close, easing: 'cubic-bezier(.2, .6, .3, 1)' }, { transform: back(0.98), offset: 0.76, easing: 'ease-in-out' }, { transform: 'none' }], { duration: SHRINK, fill: 'both' }));
  if (!busy) return;
  await fade(face, 0, BLEND);
  end();
}
