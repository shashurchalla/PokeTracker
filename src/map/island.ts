// The automatic island: a winding road that passes every stop, with a coast around it.
import type { Game } from '../game/games';
import type { Edge, Spot } from './atlas';
import { hill } from './shapes';

/** The same numbers every time for the same words. */
function dice(words: string) {
  let seed = 2166136261;
  for (let i = 0; i < words.length; i++) seed = Math.imul(seed ^ words.charCodeAt(i), 16777619);
  return () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    return ((seed ^= seed >>> 16) >>> 0) / 4294967296;
  };
}

const ROW = 1.15;

export function islandFor(game: Game): { spots: Spot[]; land: Spot[][]; hills: Spot[][]; waves: Spot[]; edge: Edge } {
  const roll = dice(`${game.id} ${game.name}`);
  const count = game.stops.length;
  const columns = Math.max(1, Math.min(count, Math.ceil(Math.sqrt(count * 1.7))));
  const rows = Math.max(1, Math.ceil(count / columns));
  const [halfWide, halfTall] = [(columns - 1) / 2, ((rows - 1) * ROW) / 2];
  const sway = roll() * 6;
  const spots = game.stops.map((_, i): Spot => {
    const row = Math.floor(i / columns);
    const step = i % columns;
    const column = row % 2 === 0 ? step : columns - 1 - step;
    return [column - halfWide + (roll() - 0.5) * 0.3, row * ROW - halfTall + Math.sin(column * 1.1 + sway + row) * 0.24 + (roll() - 0.5) * 0.16];
  });
  // Wide enough at the corners for the first and last stop of every row.
  const [wide, tall] = [halfWide * 1.22 + 1.3, halfTall * 1.22 + 1.3];
  const [a, b] = [roll() * 6, roll() * 6];
  const coast = Array.from({ length: 96 }, (_, i): Spot => {
    const t = (i / 96) * Math.PI * 2;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const reach = (c ** 4 + s ** 4) ** -0.25 * (1.03 + 0.03 * Math.sin(t * 5 + a) + 0.025 * Math.sin(t * 9 + b));
    return [c * wide * reach, s * tall * reach];
  });
  const edge: Edge = { left: -wide - 2, right: wide + 2, top: -tall - 2, bottom: tall + 2 };
  const waves = Array.from({ length: 14 }, (_, i): Spot => {
    const t = ((i + roll() * 0.6) / 14) * Math.PI * 2;
    return [Math.cos(t) * (wide + 1.5), Math.sin(t) * (tall + 1.4)];
  });
  const hills = Array.from({ length: Math.min(5, 1 + Math.floor(count / 14)) }, (_, i) => hill((roll() - 0.5) * wide * 1.4, (roll() - 0.5) * tall * 1.4, 0.7 + roll() * 0.6, 0.5 + roll() * 0.4, i + a)).flat();
  return { spots, land: [coast], hills, waves, edge };
}
