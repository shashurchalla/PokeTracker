import type { IconName } from '../components/icons';
import { secondCatch } from '../data/store';
import type { Encounter, PlayStyle, RunRule } from '../data/store';
import { isCatch } from './progress';
import { findPokemon } from './pokemon';

export type RuleKind = 'Linking' | 'Catching' | 'Battling' | 'Own';

export interface RuleInfo {
  key: string;
  name: string;
  kind: RuleKind;
  text: string;
  icon: IconName;
  /** Whether the app can point out that it's about to be broken. */
  found: boolean;
}

/** All are reminders apart from "First encounter", which the store holds players to (see `secondCatch`), and "Linked fates", which it carries out. */
export const RULES: RuleInfo[] = [
  { key: 'link', name: 'Linked fates', kind: 'Linking', text: "Linked Pokémon live and die together. If one is lost or missed, so is everyone's.", icon: 'link', found: false },
  { key: 'first', name: 'First encounter', kind: 'Catching', text: 'You get one catch at each location. The app holds you to this one.', icon: 'pin', found: true },
  { key: 'dupes', name: 'Skip duplicates', kind: 'Catching', text: 'Already own it? Try that location again.', icon: 'copy', found: true },
  { key: 'shiny', name: 'Shinies exempt', kind: 'Catching', text: "You can always catch a shiny. It doesn't use up your encounter.", icon: 'sparkle', found: false },
  { key: 'nick', name: 'Nicknames', kind: 'Catching', text: 'Every catch gets a name.', icon: 'tag', found: true },
  { key: 'faint', name: 'Fainted is lost', kind: 'Battling', text: 'A fainted Pokémon goes to the graveyard.', icon: 'grave', found: false },
  { key: 'cap', name: 'Level caps', kind: 'Battling', text: "Stay at or under the next gym leader's top level.", icon: 'levelCap', found: true },
  { key: 'items', name: 'No battle items', kind: 'Battling', text: 'Held items would still be fine.', icon: 'noItems', found: false },
  { key: 'set', name: 'Set style', kind: 'Battling', text: 'No free switch after a knockout.', icon: 'swap', found: false },
];

/** Only a linklock has links. */
export const rulesFor = (style: PlayStyle): RuleInfo[] => RULES.filter((r) => r.key !== 'link' || style === 'linklock');

const NUZLOCKE = ['first', 'faint', 'nick', 'dupes', 'shiny', 'cap'];

/** The rules that start on. */
export const startingRules = (style: PlayStyle): string[] => (style === 'nuzlocke' ? [...NUZLOCKE] : style === 'linklock' ? ['link', ...NUZLOCKE] : []);

export interface Catch {
  /** Set when changing a Pokémon that's already saved. */
  id?: string;
  location_id: string;
  species: string | null;
  nickname: string | null;
  level: number | null;
  is_shiny: boolean;
  is_extra: boolean;
}

/** The rules that saving this would break, with a reason for each. It never stops the player. */
export function brokenRules(mon: Catch, encounters: readonly Encounter[], rules: readonly RunRule[], cap: number | null) {
  const on = new Set(rules.filter((r) => r.enabled).map((r) => r.rule_key));
  const exempt = mon.is_shiny && on.has('shiny');
  const found: { key: string; reason: string }[] = [];
  const here = encounters.filter((e) => e.location_id === mon.location_id && e.id !== mon.id);
  if (mon.is_extra && !exempt && secondCatch(rules, here) !== 'any') {
    found.push({ key: 'first', reason: 'This is a second catch at one location.' });
  }
  if (on.has('dupes') && mon.species !== null && !exempt) {
    const family = findPokemon(mon.species)?.family;
    const owned = encounters.find(
      (e) => e.id !== mon.id && isCatch(e) && (e.species === mon.species || (family !== undefined && findPokemon(e.species)?.family === family)),
    );
    if (owned) {
      const name = owned.nickname ?? findPokemon(owned.species)?.name ?? 'one';
      found.push({ key: 'dupes', reason: `You already caught ${name} from the same family.` });
    }
  }
  if (on.has('nick') && !mon.nickname?.trim()) found.push({ key: 'nick', reason: "This catch doesn't have a nickname." });
  if (on.has('cap') && mon.level !== null && cap !== null && mon.level > cap) {
    found.push({ key: 'cap', reason: `Level ${mon.level} is above the current cap of ${cap}.` });
  }
  return found;
}
