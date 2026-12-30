import { LIMITS } from '../data/store';
import { MAX_STOPS } from './checkGame';
import type { Stop } from './checkGame';

/** An id made from a name: lowercase letters, numbers and dashes. */
export function idFrom(name: string, taken: ReadonlySet<string>): string {
  const base =
    name
      .normalize('NFD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 50)
      .replace(/^-+|-+$/g, '') || 'stop';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

export interface PastedList {
  stops: Stop[];
  /** Written for players. When there are any, nothing should be added. */
  problems: string[];
}

/** One stop per line. A level after a comma makes it a gym. */
export function readList(text: string, existing: readonly Stop[]): PastedList {
  const taken = new Set(existing.map((s) => s.id));
  const stops: Stop[] = [];
  const problems: string[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.replaceAll('\t', ' ').trim();
    if (!line) return;
    const where = `Line ${index + 1}`;
    // Control characters and broken text are what a file that isn't text looks like.
    if (/[\p{Cc}\ufffd]/u.test(line)) return void problems.push(`${where} has something in it that isn't text.`);
    const comma = line.lastIndexOf(',');
    const after = comma === -1 ? '' : line.slice(comma + 1).trim();
    const isGym = comma > 0 && /^\d+$/.test(after);
    const name = (isGym ? line.slice(0, comma) : line).trim();
    if (!name) return void problems.push(`${where} has no name.`);
    if (Array.from(name).length > LIMITS.stopName) return void problems.push(`${where} is longer than 60 characters.`);
    const cap = Number(after);
    if (isGym && (cap < 1 || cap > 100)) return void problems.push(`${where}: levels go from 1 to 100.`);
    const id = idFrom(name, taken);
    taken.add(id);
    stops.push(isGym ? { id, name, kind: 'gym', cap } : { id, name, kind: 'location' });
  });
  if (existing.length + stops.length > MAX_STOPS) problems.push(`A route can have up to ${MAX_STOPS} stops.`);
  return { stops, problems };
}
