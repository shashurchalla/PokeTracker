// Searching with tags, such as `type: fire`. What's typed is only ever compared with other text.
import { LIMITS } from '../data/store';
import type { RunSummary } from '../data/store';

export interface Tag<T> {
  /** The word before the colon. */
  name: string;
  /** Another word that means the same. */
  also?: string;
  /** Everything it can be, to suggest. Left out when a value can be any words, and then it's only for typing. */
  values?: readonly string[];
  /** How many times it can help in one search. */
  most?: number;
  of: (item: T) => readonly string[];
}

export interface Search<T> {
  /** What's left outside the tags. */
  text: string;
  filters: { tag: Tag<T>; value: string }[];
}

const squash = (text: string) => text.toLowerCase().replace(/\s+/g, '');
const isTag = (tag: Tag<never>, word: string) => tag.name === word || tag.also === word;

function split<T>(typed: string, tags: readonly Tag<T>[]) {
  const found = [...typed.matchAll(/(?<![^\s,])([a-z]+)\s*:/gi)].flatMap((m) => {
    const tag = tags.find((t) => isTag(t, m[1]!.toLowerCase()));
    return tag ? [{ tag, start: m.index, end: m.index + m[0].length }] : [];
  });
  return found.map((f, i) => ({ ...f, rest: typed.slice(f.end, found[i + 1]?.start) }));
}

/** Case and spaces don't matter. A tag without a value yet is left out. */
export function readSearch<T>(typed: string, tags: readonly Tag<T>[]): Search<T> {
  const parts = split(typed, tags);
  const text = [typed.slice(0, parts[0]?.start)];
  const filters: Search<T>['filters'] = [];
  for (const { tag, rest } of parts) {
    // One word, or for a tag that can be any words, everything up to a comma.
    const [, value, after] = (tag.values ? /^\s*([^\s,]*)(.*)$/s : /^([^,]*)(.*)$/s).exec(rest)!;
    if (squash(value!)) filters.push({ tag, value: squash(value!) });
    text.push(after!);
  }
  return { text: text.join(' ').replace(/[\s,]+/g, ' ').trim(), filters };
}

export const fits = <T>(item: T, filters: Search<T>['filters']) =>
  filters.every(({ tag, value }) => tag.of(item).some((v) => (tag.values ? squash(v).startsWith(value) : squash(v).includes(value))));

/** What could be picked next: the values of an unfinished tag, or else the tags themselves. */
export function suggest<T>(typed: string, tags: readonly Tag<T>[]): { label: string; typed: string }[] {
  const parts = split(typed, tags);
  const last = parts.at(-1);
  const part = last && /^\s*(\S*)$/.exec(last.rest)?.[1]!.toLowerCase();
  if (last && part !== undefined && !(last.tag.values?.includes(part) ?? part !== '')) {
    const before = `${typed.slice(0, last.start)}${last.tag.name}: `;
    return keep((last.tag.values ?? []).filter((v) => v.startsWith(part)).map((v) => ({ label: /^\d/.test(v) ? `${first(last.tag.name)} ${v}` : first(v), typed: `${before}${v} ` })));
  }
  const before = typed.trim() ? `${typed.trimEnd()} ` : '';
  return keep(tags.filter((t) => t.values && parts.filter((p) => p.tag === t).length < (t.most ?? 1)).map((t) => ({ label: first(t.name), typed: `${before}${t.name}: ` })));
}
const first = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const keep = (all: { label: string; typed: string }[]) => all.filter((s) => s.typed.length <= LIMITS.search);

export const RUN_TAGS: Tag<RunSummary>[] = [
  { name: 'style', values: ['normal', 'nuzlocke', 'linklock', 'custom'], of: ({ run }) => [run.play_style] },
  { name: 'status', values: ['playing', 'finished'], of: ({ run }) => [run.finished_at === null ? 'playing' : 'finished'] },
  { name: 'game', of: ({ run }) => [run.game_name] },
];

export function searchRuns<R extends RunSummary>(runs: readonly R[], typed: string): R[] {
  const { text, filters } = readSearch(typed, RUN_TAGS);
  const q = text.toLowerCase();
  return runs.filter((r) => fits(r as RunSummary, filters) && `${r.run.name} ${r.run.game_name} ${r.run.play_style}`.toLowerCase().includes(q));
}
