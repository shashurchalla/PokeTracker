// Going into a run through the handheld's glass, and back out of it. The two pages never show at the same time, so a
// picture of the glass covers the window while one takes the place of the other.
import type { MouseEvent } from 'react';
import { navigate } from '../router';
import { cover, landingFor } from './glass';
import type { Landing } from './glass';

const PRESS = 260;
const DIVE = 1050;
const HANDOVER = 320;
const CONTROLS = 800;
const UNCOVER = 220;
const EMERGE = 900;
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
let going: { run: string; landing: Landing } | null = null;
let coming: string | null = null;
let map: OpenMap | null = null;
let sheet: HTMLElement | null = null;
let timer = 0;
let shape = 1.65;

export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (time: number) => new Promise<void>((done) => setTimeout(done, time));
const root = () => document.getElementById('root')!;
const doing = (what: Doing | null) => {
  if (what) document.documentElement.dataset.dive = what;
  else delete document.documentElement.dataset.dive;
};

function begin() {
  busy = true;
  root().inert = true;
  clearTimeout(timer);
  timer = window.setTimeout(end, LONGEST);
}

/** Puts everything back as it should be, wherever it had got to. */
function end() {
  clearTimeout(timer);
  sheet?.remove();
  sheet = going = coming = null;
  busy = false;
  root().inert = false;
  doing(null);
}

/** Shows this over everything. */
function lay(picture: HTMLElement) {
  sheet?.remove();
  picture.className = 'dive-cover';
  picture.setAttribute('aria-hidden', 'true');
  document.body.append(picture);
  sheet = picture;
}
function lift(time: number): Promise<void> {
  const picture = sheet;
  if (!picture) return Promise.resolve();
  const fading = picture.animate([{ opacity: 1 }, { opacity: 0 }], { duration: time, easing: 'ease-out', fill: 'forwards' });
  return new Promise((done) => {
    fading.onfinish = fading.oncancel = () => {
      picture.remove();
      if (sheet === picture) sheet = null;
      done();
    };
  });
}

const glassOf = () => document.querySelector<HTMLElement>('.handheld-picture');
/** Moves and enlarges a page so its glass fills the window. The page's own corner is where it's measured from. */
function throughGlass(page: HTMLElement, glass: DOMRect) {
  const at = page.getBoundingClientRect();
  const { scale, x, y } = cover(glass, innerWidth, innerHeight);
  const close = `translate(${x + at.left * scale - at.left}px, ${y + at.top * scale - at.top}px) scale(${scale})`;
  const [cx, cy] = [glass.left + glass.width / 2 - at.left, glass.top + glass.height / 2 - at.top];
  const back = (k: number) => `translate(${cx * (1 - k)}px, ${cy * (1 - k)}px) scale(${k})`;
  return { close, back, at: { left: glass.left * scale + x, top: glass.top * scale + y, width: glass.width * scale, height: glass.height * scale } };
}

/** Opens a run by going in through the screen. `prepare` starts loading it on the way. */
export async function diveIn(run: string, open: () => void, prepare: () => void) {
  if (busy) return;
  const glass = glassOf();
  const page = document.querySelector<HTMLElement>('.home');
  const box = glass?.getBoundingClientRect();
  if (isCalm() || !glass || !page || !box || box.width === 0 || box.bottom < 40 || box.top > innerHeight - 40) return open();
  begin();
  doing('glass');
  prepare();
  document.querySelector('.handheld-select')?.animate([{ translate: '0 0' }, { translate: '0 7px', offset: 0.4 }, { translate: '0 0' }], { duration: PRESS, easing: 'ease-out' });
  await wait(PRESS);
  if (!busy) return;
  shape = box.width / box.height;
  const { close, back, at } = throughGlass(page, box);
  document.querySelector('.handheld-read')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DIVE * 0.55, fill: 'forwards' });
  page.style.transformOrigin = '0 0';
  const rush = page.animate([{ transform: 'none', easing: 'ease-out' }, { transform: back(0.965), offset: 0.28, easing: 'cubic-bezier(.6, 0, .8, .5)' }, { transform: close }], { duration: DIVE, fill: 'forwards' });
  await new Promise<void>((done) => (rush.onfinish = rush.oncancel = () => done()));
  if (!busy) {
    // It took too long, so the page is wanted back as it was.
    rush.cancel();
    return;
  }
  const seen = glass.querySelector('canvas');
  const picture = document.createElement('canvas');
  [picture.width, picture.height] = [Math.max(1, seen?.width ?? 1), Math.max(1, seen?.height ?? 1)];
  if (seen) picture.getContext('2d')?.drawImage(seen, 0, 0);
  Object.assign(picture.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` });
  lay(picture);
  going = { run, landing: landingFor(shape, innerWidth, innerHeight) };
  doing('in');
  open();
}

/** For the map that opens after a dive: where the glass had its landmark. Null when it wasn't opened that way. */
export const landingOn = (run: string): Landing | null => (going?.run === run ? going.landing : null);
/** The map is drawn, so the glass can go. */
export const uncover = () => lift(HANDOVER);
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
/** The handheld has its cartridge, so the page draws back from its glass. */
export async function emerge() {
  if (!coming) return;
  coming = null;
  // Time for the screen to be drawn
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  if (!busy) return;
  const page = document.querySelector<HTMLElement>('.home');
  const box = glassOf()?.getBoundingClientRect();
  if (!page || !box || box.width === 0) return end();
  const { close, back } = throughGlass(page, box);
  page.style.transformOrigin = '0 0';
  const out = page.animate([{ transform: close, easing: 'cubic-bezier(.2, .6, .3, 1)' }, { transform: back(0.975), offset: 0.72, easing: 'ease-in-out' }, { transform: 'none' }], { duration: EMERGE });
  void lift(UNCOVER);
  await new Promise<void>((done) => (out.onfinish = out.oncancel = () => done()));
  page.style.transformOrigin = '';
  end();
}
