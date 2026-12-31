import type { Place } from '../art/places';
import { loadAhead } from '../data/ahead';
import { store } from '../data/store';
import type { Preferences, Profile, RunSummary } from '../data/store';
import { loadGameOf, regionOfRun } from '../game/games';
import type { Game } from '../game/games';
import { landmarkOf } from '../game/landmarks';
import { badgeGyms, countBadges, plural, routeDone, stopName } from '../game/progress';

export interface Card extends RunSummary {
  place: string;
  landmark: Place;
  badgeCount?: string;
  /** How far along the route it is, from 0 to 1. Missing when its game won't load. */
  done?: number;
}
export interface Home {
  profile: Profile;
  preferences: Preferences;
  cards: Card[];
}

async function fetchHome(): Promise<Home> {
  const [profile, preferences, runs] = await Promise.all([store.getProfile(), store.getPreferences(), store.listRuns()]);
  const cards = await Promise.all(
    runs.map(async (summary): Promise<Card> => {
      // A game that won't load shouldn't hide the run, so it can still be renamed or deleted.
      const game: Game | null = await loadGameOf(summary.run).catch(() => null);
      const over = summary.run.finished_at !== null;
      if (!game) return { ...summary, place: "This run's game couldn't be loaded", landmark: landmarkOf(undefined, over) };
      const beaten = new Set(summary.badges);
      const at = summary.position?.location_id ?? null;
      return {
        ...summary,
        place: over ? 'Champion' : at ? stopName(game, at) : 'Just started',
        landmark: landmarkOf(at ? (game.stops.find((stop) => stop.id === at) ?? game.stops[0]) : undefined, over, regionOfRun(summary.run)),
        badgeCount: `${countBadges(game, beaten)} of ${plural(badgeGyms(game).length, 'badge')}`,
        done: routeDone(game, at, beaten, over),
      };
    }),
  );
  return { profile, preferences, cards };
}

const ahead = loadAhead<Home>();
/** For someone on their way home. */
export const prepareHome = () => ahead.start('home', fetchHome);
/** What was loaded on the way, the first time. If that failed, it's tried again here. */
export const loadHome = (): Promise<Home> => ahead.take('home')?.catch(fetchHome) ?? fetchHome();
