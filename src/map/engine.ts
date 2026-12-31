// Moves the map: the camera, fingers and wheels, the trip along the way, and the name tags that go with it.
import { onTick } from '../art/clock';
import { blurOf, softOf } from '../art/tube';
import type { Atlas, Sight, Spot } from './atlas';
import { clampTo, dragged, landedAt, mix, overview, project, TILT, turnedAt, zoomedAt } from './camera';
import type { Camera, Point } from './camera';
import { drawGround, drawLive, fadeOut, inksOf, SPREAD } from './draw';
import type { Craft, Hidden, View } from './draw';
import type { Landing } from './glass';
import { placeLabels } from './labels';
import type { Area, Tag } from './labels';
import { along, sailTime } from './trip';

export interface Crew {
  id: string;
  /** The stop they're at. */
  stop: number;
  /** Which of the players' colors is theirs. */
  tag: number;
  /** Whose way is drawn. */
  lead: boolean;
}
/** Stops are counted along this map, and -1 is none of them. */
export interface Scene {
  atlas: Atlas;
  /** Everyone who's on this map. */
  crew: Crew[];
  /** The stop the leading player said they're at. */
  here: number;
  /** The furthest stop on this map they've come to. */
  gone: number;
  picked: number;
  /** Where the next gym is. */
  next: number;
  off: Hidden;
}
interface Parts {
  /** Changes with the attempt and the player, so each has a trip of its own. */
  of: string;
  root: HTMLElement;
  ground: HTMLCanvasElement;
  /** The glow around what moves, under it. */
  soft: HTMLCanvasElement;
  live: HTMLCanvasElement;
  /** What lies over everything, like the glass of a tube. */
  glass: HTMLElement;
  /** The part of the page that's left for the map. */
  free: HTMLElement;
  /** One for each stop, then one for each other place with a name. */
  buttons: () => readonly (HTMLElement | null)[];
  onPick: (stop: number) => void;
}

type Ease = (t: number) => number;
const inOut: Ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const settle: Ease = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

const SLOP = 6;
const NEAR = 34;
const SHARPEST = 2;
/** The landmarks rise one after another, starting by the player. */
const RISING = 1.7;
/** How far the canvas goes on below the free part when a list lies over it. */
const UNDER = 60;

/** How far each player had come when the map was last open, so it carries on from there. */
const before = new Map<string, number>();

export function startMap({ of, root, ground, soft, live, glass, free, buttons, onPick }: Parts, first: Scene, landing: Landing | null) {
  const groundPen = ground.getContext('2d', { alpha: false });
  const livePen = live.getContext('2d');
  const soften = softOf(soft);
  const blur = blurOf();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let scene = first;
  let ink = inksOf(root);
  let view: View = { cam: { x: 0, y: 0, scale: 80, tilt: TILT, turn: 0 }, width: 1, height: 1, left: 0, top: 0, wide: 1, tall: 1 };
  let full = landing !== null;
  let time = 0;
  /** Seconds since this map appeared. */
  let born = 0;
  let stale = true;
  let seen = true;
  let frame = 0;
  let last = 0;
  let rest: (() => void) | null = null;
  let glide: { from: Camera; to: Camera; t: number; time: number; ease: Ease; done: () => void } | null = null;
  let slide: { x: number; y: number } | null = null;
  let controls: Area[] = [];
  let sizes: { width: number; height: number }[] = [];
  /** Nothing should move by itself. */
  const calmly = () => calm.matches || scene.off.has('motion');
  const leader = () => scene.crew.find((c) => c.lead);
  /** Where to look when nothing else was asked for. */
  const center = () => leader()?.stop ?? (scene.gone >= 0 ? scene.gone : Math.max(0, scene.picked));

  // Players on their way
  const crafts = new Map<string, { at: number; from: number; to: number; t: number; time: number; squash: number }>();
  const goal = (stop: number) => scene.atlas.trip.stops[stop] ?? 0;
  const keyOf = (id: string) => `${of} ${id} ${scene.atlas.name}`;
  const holding = () => landing !== null;
  const crewChanged = () => {
    for (const { id, stop } of scene.crew) {
      const to = goal(stop);
      const now = crafts.get(id);
      if (!now) {
        const start = calmly() ? to : landing ? 0 : Math.min(scene.atlas.trip.length, before.get(keyOf(id)) ?? to);
        crafts.set(id, { at: start, from: start, to, t: start === to ? 1 : 0, time: sailTime(to - start), squash: 0 });
      } else if (now.to !== to) Object.assign(now, { from: now.at, to, t: calmly() ? 1 : 0, time: sailTime(to - now.at), at: calmly() ? to : now.at });
      before.set(keyOf(id), to);
    }
    for (const id of crafts.keys()) if (!scene.crew.some((c) => c.id === id)) crafts.delete(id);
  };

  const stopGlide = () => {
    const { done } = glide ?? {};
    glide = slide = null;
    done?.();
  };
  const fly = (to: Camera, ms: number, ease: Ease = inOut): Promise<void> => {
    stopGlide();
    if (calmly()) {
      view.cam = to;
      stale = true;
      wake();
      return Promise.resolve();
    }
    return new Promise((done) => {
      glide = { from: view.cam, to, t: 0, time: ms / 1000, ease, done };
      wake();
    });
  };
  const edge = () => scene.atlas.edge;
  const whereNow = (): Camera => overview(edge(), view.width, view.height, scene.atlas.stops[center()]?.at ?? [0, 0]);
  const everything = (): Camera => clampTo(edge(), view.width, view.height, { x: NaN, y: NaN, scale: 0, tilt: TILT, turn: 0 });
  const toStop = (index: number): Camera | null => {
    const stop = scene.atlas.stops[index];
    if (!stop) return null;
    const usual = overview(edge(), view.width, view.height, stop.at);
    return clampTo(edge(), view.width, view.height, { ...usual, x: stop.at[0], y: stop.at[1], turn: view.cam.turn, scale: Math.max(view.cam.scale, usual.scale) });
  };

  const size = () => {
    const [frameBox, freeBox] = [root.getBoundingClientRect(), free.getBoundingClientRect()];
    const [left, top, width, height] = [freeBox.left - frameBox.left, freeBox.top - frameBox.top, Math.max(1, freeBox.width), Math.max(1, freeBox.height)];
    const wide = Math.max(1, root.clientWidth);
    const tall = Math.max(1, Math.round(full ? Math.max(innerHeight, top + height) : Math.min(root.clientHeight, top + height + UNDER)));
    const sharp = Math.min(SHARPEST, devicePixelRatio || 1);
    for (const canvas of [ground, live]) {
      const [w, h] = [Math.round(wide * sharp), Math.round(tall * sharp)];
      if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
      Object.assign(canvas.style, { width: `${wide}px`, height: `${tall}px` });
      canvas.getContext('2d')?.setTransform(sharp, 0, 0, sharp, 0, 0);
    }
    for (const layer of [soft, glass]) Object.assign(layer.style, { width: `${wide}px`, height: `${tall}px` });
    view = { ...view, left, top, width, height, wide, tall };
    controls = [...free.children].map((control) => {
      const box = control.getBoundingClientRect();
      return { left: box.left - freeBox.left - 4, top: box.top - freeBox.top - 4, right: box.right - freeBox.left + 4, bottom: box.bottom - freeBox.top + 4 };
    });
    stale = true;
  };
  const measure = () => {
    sizes = buttons().map((button) => {
      const tag = button?.querySelector<HTMLElement>('.map-tag');
      return { width: tag?.offsetWidth ?? 0, height: tag?.offsetHeight ?? 0 };
    });
    stale = true;
  };

  /** What a name belongs to in the list of things to show. */
  const LAYER = { gym: 'towns', town: 'towns', place: 'places', route: 'routes' } as const;
  const RANK = { gym: 40, town: 30, place: 20, route: 10 };
  const tags = () => {
    const at = project(view.cam, view.width, view.height);
    const crew = new Set(scene.off.has('player') ? [] : scene.crew.map((c) => c.stop));
    const all = [...scene.atlas.stops, ...scene.atlas.sights].map((place: Sight, i): Tag => {
      const [x, y] = at(place.at[0], 0, place.at[1]);
      const rank = i === scene.picked ? 100 : i === scene.here ? 90 : crew.has(i) ? 80 : RANK[place.kind];
      return { x, y, ...(sizes[i] ?? { width: 0, height: 0 }), rank, apart: place.main || rank > 70 ? 14 : 9 };
    });
    const named = all.map((tag, i) => (tag.rank < 70 && scene.off.has(LAYER[(scene.atlas.stops[i] ?? scene.atlas.sights[i - scene.atlas.stops.length]!).kind]) ? { ...tag, x: NaN } : tag));
    // The players float over their stops, and no name goes over them.
    const saucers = [...crew].flatMap((stop): Area[] => {
      const spot = all[stop];
      return spot ? [{ left: spot.x - 22, top: spot.y - 38, right: spot.x + 22, bottom: spot.y - 14 }] : [];
    });
    const sides = placeLabels(named, view.width, view.height, innerWidth < 900 ? 16 : 44, [...controls, ...saucers]);
    buttons().forEach((button, i) => {
      const spot = all[i];
      if (!button || !spot) return;
      const outside = !(spot.x >= 0 && spot.x <= view.width && spot.y >= 0 && spot.y <= view.height);
      button.style.transform = `translate(${(view.left + spot.x).toFixed(1)}px, ${(view.top + spot.y).toFixed(1)}px)`;
      button.classList.toggle('map-away', outside);
      button.dataset.side = sides[i] ?? 'none';
    });
  };
  /** How far a landmark has come up out of the ground. It goes a little past and settles back. */
  const risen = (at: Spot): number => {
    if (born > RISING + 1 || calmly()) return 1;
    const { left, right } = edge();
    const from = scene.atlas.stops[center()]?.at ?? at;
    const far = Math.min(1, Math.hypot(at[0] - from[0], at[1] - from[1]) / (right - left));
    const t = Math.min(1, Math.max(0, (born - far * (RISING - 0.6)) / 0.6));
    return t === 0 ? 0 : settle(t);
  };
  const draw = () => {
    if (stale && groundPen) {
      drawGround(groundPen, scene.atlas, view, ink, scene.off);
      blur(groundPen, view.wide, view.tall, ink.glows);
      // It fades out where the list lies over it.
      const under = view.tall - view.top - view.height;
      if (!full && under > 0) fadeOut(groundPen, view, ink, under);
      tags();
      stale = false;
    }
    if (!livePen) return;
    const beside = new Map<number, number>();
    const shown = scene.crew.map(({ id, stop, tag }): Craft => {
      const craft = crafts.get(id)!;
      const n = craft.t < 1 ? 0 : (beside.get(stop) ?? 0);
      if (craft.t === 1) beside.set(stop, n + 1);
      // One in the middle, then one on each side
      const aside = n === 0 ? 0 : n % 2 ? (n + 1) / 2 : -n / 2;
      return { at: along(scene.atlas.trip, craft.at), tag, aside, speed: craft.t < 1 ? Math.sin(Math.PI * craft.t) : 0, squash: craft.squash };
    });
    const first = leader();
    const mine = first && crafts.get(first.id);
    const still = calmly();
    drawLive(livePen, scene.atlas, view, ink, {
      trip: scene.atlas.trip,
      gone: mine && (scene.here >= 0 || mine.t !== 1) ? mine.at : scene.gone >= 0 ? goal(scene.gone) : null,
      here: mine && mine.t < 1 ? -1 : scene.here,
      picked: scene.picked,
      next: scene.next,
      door: center(),
      lead: mine ? along(scene.atlas.trip, mine.at) : null,
      crafts: shown,
      time: still ? null : time,
      growth: { time: still ? 1 : time, risen, most: still ? Infinity : holding() ? 2 : born < 1 ? 8 : moving() ? 1 : innerWidth < 900 ? 3 : 6, clear: 1 },
      off: scene.off,
    });
    // It's drawn small whatever the screen, and made large again by the page.
    soften(live, { red: ink.softRed, blue: ink.softBlue, glows: ink.glows }, view.wide / 2, view.tall / 2, 0.6, SPREAD);
    glass.classList.toggle('map-still', still);
  };

  const step = (seconds: number) => {
    time += seconds;
    if (glide) {
      const { from, to, ease } = glide;
      glide.t = Math.min(1, glide.t + seconds / glide.time);
      view.cam = mix(from, to, glide.t === 1 ? 1 : ease(glide.t));
      stale = true;
      if (glide.t === 1) stopGlide();
    } else if (slide && seconds > 0) {
      const middle: Point = [view.width / 2, view.height / 2];
      const next = clampTo(edge(), view.width, view.height, dragged(view.cam, view.width, view.height, middle, [middle[0] + slide.x * seconds, middle[1] + slide.y * seconds]));
      const slower = Math.exp(-4.2 * seconds);
      slide = Math.hypot(slide.x, slide.y) < 12 || (next.x === view.cam.x && next.y === view.cam.y) ? null : { x: slide.x * slower, y: slide.y * slower };
      view.cam = next;
      stale = true;
    }
    // The landmarks rise and the players set off once the whole map is in view.
    if (!holding()) {
      born += seconds;
      for (const craft of crafts.values()) {
        craft.squash = Math.max(0, craft.squash - seconds / 0.42);
        if (craft.t === 1) continue;
        craft.t = craft.time > 0 ? Math.min(1, craft.t + seconds / craft.time) : 1;
        craft.at = craft.t === 1 ? craft.to : craft.from + (craft.to - craft.from) * inOut(craft.t);
        if (craft.t === 1) craft.squash = 1;
      }
    }
    draw();
  };
  const moving = () => glide !== null || slide !== null || fingers.size > 0 || (!holding() && [...crafts.values()].some((c) => c.t < 1 || c.squash > 0));
  const run = (now: number) => {
    frame = 0;
    step(last ? Math.min(0.25, Math.max(0, (now - last) / 1000)) : 0);
    last = now;
    if (moving() && seen) frame = requestAnimationFrame(run);
    else idle();
  };
  /** While nobody touches it, everything on it moves at the pace of the app's other pictures. */
  const idle = () => {
    last = 0;
    if (!rest && seen && !calmly()) rest = onTick(step, true);
  };
  const wake = () => {
    if (!seen) return;
    rest?.();
    rest = null;
    if (calmly() && !glide) {
      for (const craft of crafts.values()) Object.assign(craft, { at: craft.to, t: 1, squash: 0 });
      draw();
      return;
    }
    if (!frame) frame = requestAnimationFrame(run);
  };

  // Fingers, mouse and wheel
  const fingers = new Map<number, { x: number; y: number }>();
  let began: Point = [0, 0];
  let moved = false;
  let trail: { x: number; y: number; at: number }[] = [];
  const placeOf = (event: { clientX: number; clientY: number }): Point => {
    const box = root.getBoundingClientRect();
    return [event.clientX - box.left - view.left, event.clientY - box.top - view.top];
  };
  const down = (event: PointerEvent) => {
    if (event.button !== 0 || holding() || (event.target as Element).closest('.map-controls')) return;
    const [x, y] = placeOf(event);
    if (fingers.size === 0) {
      began = [x, y];
      moved = false;
    }
    if (fingers.size >= 2) return;
    fingers.set(event.pointerId, { x, y });
    trail = [{ x, y, at: event.timeStamp }];
    if (glide || slide) stopGlide();
  };
  const move = (event: PointerEvent) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    const [x, y] = placeOf(event);
    if (!moved && fingers.size === 1 && Math.hypot(x - began[0], y - began[1]) < SLOP) return;
    if (!moved) {
      moved = true;
      root.classList.add('map-held');
      try {
        root.setPointerCapture(event.pointerId);
      } catch {
        // The finger has gone already.
      }
    }
    const { width, height } = view;
    const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const [was, now] = [Math.hypot(finger.x - other.x, finger.y - other.y), Math.hypot(x - other.x, y - other.y)];
      const twist = Math.atan2(y - other.y, x - other.x) - Math.atan2(finger.y - other.y, finger.x - other.x);
      const [from, to]: [Point, Point] = [[(finger.x + other.x) / 2, (finger.y + other.y) / 2], [(x + other.x) / 2, (y + other.y) / 2]];
      const shifted = dragged(view.cam, width, height, from, to);
      const zoomed = was > 12 && now > 12 ? zoomedAt(edge(), shifted, width, height, now / was, to) : shifted;
      // The ground turns with the fingers, whichever way round the angle is counted.
      view.cam = clampTo(edge(), width, height, was > 12 && now > 12 ? turnedAt(zoomed, width, height, Math.atan2(Math.sin(twist), Math.cos(twist)), to) : zoomed);
    } else {
      view.cam = clampTo(edge(), width, height, dragged(view.cam, width, height, [finger.x, finger.y], [x, y]));
      trail = [...trail.filter((p) => event.timeStamp - p.at < 140), { x, y, at: event.timeStamp }];
    }
    Object.assign(finger, { x, y });
    stale = true;
    wake();
  };
  const up = (event: PointerEvent) => {
    if (!fingers.delete(event.pointerId)) return;
    if (fingers.size > 0) {
      trail = [];
      return;
    }
    root.classList.remove('map-held');
    const [a, b] = [trail[0], trail.at(-1)];
    // Let go while still moving, it carries on by itself.
    if (moved && a && b && b.at > a.at && event.timeStamp - b.at < 100 && !calmly()) {
      const pace = 1000 / Math.max(16, b.at - a.at);
      const [x, y] = [(b.x - a.x) * pace, (b.y - a.y) * pace];
      const k = Math.min(1, 2600 / Math.max(1, Math.hypot(x, y)));
      slide = { x: x * k, y: y * k };
    }
    wake();
  };
  const click = (event: MouseEvent) => {
    if ((event.target as Element).closest('.map-controls')) return;
    if (moved) {
      moved = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if ((event.target as Element).closest('.map-stop')) return;
    const [x, y] = placeOf(event);
    const at = project(view.cam, view.width, view.height);
    let [best, least] = [-1, NEAR];
    scene.atlas.stops.forEach((stop, i) => {
      const [sx, sy] = at(stop.at[0], 0, stop.at[1]);
      const far = Math.hypot(sx - x, sy - y);
      if (far < least) [best, least] = [i, far];
    });
    if (best >= 0) onPick(best);
  };
  const wheel = (event: WheelEvent) => {
    if (holding() || (event.target as Element).closest('.map-controls')) return;
    // Where the page itself scrolls, the wheel is for that. Two fingers on a trackpad come with ctrl.
    if (!event.ctrlKey && document.documentElement.scrollHeight > innerHeight + 1) return;
    event.preventDefault();
    stopGlide();
    const lines = event.deltaMode === 1 ? 16 : 1;
    const by = Math.max(-240, Math.min(240, event.deltaY * lines));
    view.cam = clampTo(edge(), view.width, view.height, zoomedAt(edge(), view.cam, view.width, view.height, Math.exp(-by * (event.ctrlKey ? 0.01 : 0.0012)), placeOf(event)));
    stale = true;
    wake();
  };
  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('click', click, true);
  root.addEventListener('wheel', wheel, { passive: false });

  const refit = () => {
    const at = view.cam;
    size();
    if (!glide && !holding()) view.cam = clampTo(edge(), view.width, view.height, at);
    if (seen) draw();
  };
  const resized = new ResizeObserver(refit);
  resized.observe(free);
  resized.observe(root);
  const recolored = new MutationObserver(() => {
    ink = inksOf(root);
    stale = true;
    if (seen) draw();
  });
  recolored.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  const watch = new IntersectionObserver((entries) => {
    seen = entries.at(-1)!.isIntersecting;
    if (seen) wake();
    else {
      rest?.();
      rest = null;
    }
  });
  watch.observe(ground);
  const calmChanged = () => {
    rest?.();
    rest = null;
    wake();
  };
  calm.addEventListener('change', calmChanged);
  let gone = false;
  // The names are wider once their own lettering has loaded.
  void document.fonts?.ready.then(() => {
    if (gone) return;
    measure();
    if (seen) draw();
  });

  size();
  measure();
  crewChanged();
  view.cam = whereNow();
  const start = scene.atlas.stops[center()];
  const inFree = (at: Landing): Landing => ({ ...at, x: at.x - view.left, y: at.y - view.top });
  if (landing && start) view.cam = landedAt(start, view.width, view.height, inFree(landing));
  draw();
  wake();

  return {
    set(next: Scene) {
      const was = scene;
      scene = next;
      const another = next.atlas !== was.atlas;
      if (another) crafts.clear();
      crewChanged();
      measure();
      if (another) {
        stopGlide();
        born = 0;
        view.cam = whereNow();
        wake();
        return;
      }
      // Somewhere else on the map now, so look there.
      if (next.here !== was.here && next.here >= 0 && !holding()) {
        const to = toStop(next.here);
        if (to) void fly(to, 900);
      }
      wake();
    },
    goTo(stop: number) {
      const to = toStop(stop);
      if (to && !holding()) void fly(to, 900);
    },
    home() {
      const { turn } = view.cam;
      if (!holding()) void fly(clampTo(edge(), view.width, view.height, { ...whereNow(), turn }), 900);
    },
    /** All of it, with north at the top. */
    whole() {
      if (!holding()) void fly(everything(), 900);
    },
    turn(by: number) {
      if (holding()) return;
      const from = glide?.to ?? view.cam;
      void fly(clampTo(edge(), view.width, view.height, turnedAt(from, view.width, view.height, by, [view.width / 2, view.height / 2])), 520, settle);
    },
    zoom(k: number) {
      if (holding()) return;
      const from = glide?.to ?? view.cam;
      void fly(clampTo(edge(), view.width, view.height, zoomedAt(edge(), from, view.width, view.height, k, [view.width / 2, view.height / 2])), 420, settle);
    },
    /** Draws back from the place the glass showed, until the region is in view. */
    async arrive(shown: () => Promise<void>) {
      await shown();
      if (gone) return;
      await fly(whereNow(), 1050, inOut);
      landing = null;
      full = false;
      if (gone) return;
      refit();
      wake();
    },
    async leave(to: Landing): Promise<HTMLElement> {
      full = true;
      size();
      const stop = scene.atlas.stops[center()];
      if (stop) await fly(landedAt(stop, view.width, view.height, inFree(to)), 680, inOut);
      const picture = document.createElement('canvas');
      [picture.width, picture.height] = [ground.width, ground.height];
      const pen = picture.getContext('2d');
      for (const canvas of [ground, soft, live]) pen?.drawImage(canvas, 0, 0, picture.width, picture.height);
      const box = ground.getBoundingClientRect();
      const whole = document.createElement('div');
      Object.assign(whole.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
      whole.append(picture, glass.cloneNode());
      return whole;
    },
    seen: () => seen && free.getBoundingClientRect().bottom > 80,
    stop() {
      gone = true;
      stopGlide();
      cancelAnimationFrame(frame);
      rest?.();
      rest = null;
      seen = false;
      resized.disconnect();
      recolored.disconnect();
      watch.disconnect();
      calm.removeEventListener('change', calmChanged);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      root.removeEventListener('click', click, true);
      root.removeEventListener('wheel', wheel);
    },
  };
}
export type Engine = ReturnType<typeof startMap>;
