import type { Place } from '../art/places';
import type { Stop } from './checkGame';
import { isLeague } from './progress';

/** Tried in order, so a cave by the sea is still a cave. */
const KINDS: [RegExp, Place][] = [
  [/\b(league|indigo plateau)\b/i, 'trophy'],
  [/\b(town|village|starter|ranch|house|chateau|mansion|school)\b/i, 'town'],
  [/\b(city|sewers|corp|complex|hq|laboratory|megalopolis|expressway|megamart|warehouse|power plant)\b/i, 'city'],
  [/\b(volcano|volcanic|magma|ember|chimney|fiery|crater|kindle|wela|sandsear)\b/i, 'volcano'],
  [/\b(caves?|cavern|tunnel|mine|den|chasm|well|hole|hideout|underground|underpass|passage|victory road|ice path)\b/i, 'cave'],
  [/\b(woods?|forest|grove|jungle|park|gardens?|meadow|safari|tangle|fields?|weald)\b/i, 'forest'],
  [/\b(tower|pillar|spire|temple|ruins|altar|shrine|tomb|castle|palace|cemetery|observatory)\b/i, 'tower'],
  [/\b(ship|anne|tidal|sea|bay|lake|lakefront|beach|coast|islands?|isle|shore|falls|harbou?r|port|lagoon|marsh|bog)\b/i, 'harbour'],
  [/\b(mt|mount|mountain|peak|pass|hills?|cliffs?|canyon|slope|highlands|weather)\b/i, 'peak'],
];

/** The place the handheld draws for where a run is now. Always one of the app's own drawings, whatever the stop is called. */
export function landmarkOf(stop: Stop | undefined, finished = false): Place {
  if (finished) return 'trophy';
  if (!stop) return 'town';
  if (stop.kind === 'gym') return isLeague(stop) ? 'trophy' : 'dome';
  return KINDS.find(([words]) => words.test(stop.name))?.[1] ?? 'forest';
}
