import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ButtonLink } from '../components/Button';
import { Icon } from '../components/icons';
import { Failed, Waiting } from '../components/pieces';
import { store } from '../data/store';
import type { AttemptDetails, CartridgeColor, Player, Run, RunDetails, RunRule } from '../data/store';
import { messageOf } from '../data/useAction';
import { useWhenBack } from '../data/useWhenBack';
import { loadGameOf } from '../game/games';
import type { Game } from '../game/games';
import { giveUp } from '../map/dive';
import { loadMaps } from '../map/world';
import type { Sheet } from '../map/world';
import { beatenIn, nextGym } from '../game/progress';
import type { Gym } from '../game/progress';

/** A run the player is in, or one opened from its view link. */
export type Source = { run: string } | { token: string };

interface RunData {
  details: RunDetails;
  /** Everyone's, oldest first. */
  attempts: AttemptDetails[];
  game: Game;
  maps: Sheet[];
}

interface RunValue {
  run: Run;
  rules: RunRule[];
  game: Game;
  /** Its regions. None for a custom game, which gets an island. */
  maps: Sheet[];
  /** Oldest first, with only what belongs to the player being looked at. */
  attempts: AttemptDetails[];
  /** The attempt being played, for the player being looked at. */
  open: AttemptDetails;
  /** The same two, with everyone's. */
  everyone: AttemptDetails[];
  everyoneOpen: AttemptDetails;

  /** In the order they joined. */
  players: Player[];
  /** Null for a viewer. */
  me: string | null;
  /** Whose tracker this is. */
  viewing: Player;
  /** Only on the player's own tracker. The server decides what is really allowed. */
  canEdit: boolean;
  isCreator: boolean;
  /** The color this player picked for the cartridge. */
  color: CartridgeColor | null;
  /** More than one player. */
  together: boolean;
  /** Linked Pokémon share what happens to them. */
  linked: boolean;
  /** "You", or a display name. Never "You" for a viewer. */
  who: (playerId: string) => string;
  /** The start of this tracker's addresses, and of any player's. */
  base: string;
  /** The start of the player's own, or of the shared page. */
  home: string;
  trackerOf: (playerId: string) => string;

  /** The first gym that isn't beaten. Its cap is the current cap. */
  next: Gym | null;
  beaten: ReadonlySet<string>;
  /** Where the player said they are. */
  spot: string | null;
  /** Saves something, then shows the result. False when it failed; the player has been told. */
  act: (work: () => Promise<unknown>) => Promise<boolean>;
}

const RunContext = createContext<RunValue | null>(null);

export function useRun(): RunValue {
  const value = useContext(RunContext);
  if (!value) throw new Error('Only for screens inside a run.');
  return value;
}

export const spotOf = (attempt: AttemptDetails) => attempt.positions[0]?.location_id ?? null;

/** What belongs to one player: their own, and the deaths that took their Pokémon. */
function only(attempt: AttemptDetails, playerId: string): AttemptDetails {
  const encounters = attempt.encounters.filter((e) => e.user_id === playerId);
  const took = new Set(encounters.map((e) => e.death_id));
  return {
    attempt: attempt.attempt,
    encounters,
    deaths: attempt.deaths.filter((d) => took.has(d.id)),
    badges: attempt.badges.filter((b) => b.user_id === playerId),
    positions: attempt.positions.filter((p) => p.user_id === playerId),
    breaks: attempt.breaks.filter((b) => b.offender_id === playerId),
  };
}

const openOf = (attempts: AttemptDetails[]) => attempts.find((d) => d.attempt.ended_at === null) ?? attempts.at(-1)!;
const NO_LINK = 'no link';

let prepared: { id: string; at: number; loading: Promise<RunData> } | null = null;
/** Starts loading a run that's about to be opened. */
export function prepareRun(id: string) {
  const loading = loadRun({ run: id }, null);
  // If it fails, opening it tries again and says what's wrong.
  loading.catch(() => {});
  prepared = { id, at: Date.now(), loading };
}
/** What was loaded ahead, once, and only while it's fresh. */
function takePrepared(id: string): Promise<RunData> | null {
  const ready = prepared?.id === id && Date.now() - prepared.at < 5000 ? prepared.loading : null;
  prepared = null;
  return ready;
}

/** A map that won't load doesn't keep the run closed. */
const mapsOf = (run: Run): Promise<Sheet[]> => (run.game_data === null ? loadMaps(run.game_id).catch(() => []) : Promise.resolve([]));

async function loadRun(source: Source, before: RunData | null): Promise<RunData> {
  if ('token' in source) {
    const shared = await store.viewShared(source.token);
    if (!shared) throw new Error(NO_LINK);
    const [game, maps] = await Promise.all([before?.game ?? loadGameOf(shared.details.run), before?.maps ?? mapsOf(shared.details.run)]);
    return { ...shared, game, maps };
  }
  const details = await store.getRun(source.run);
  // Attempts that were over already can't have changed, unless someone left.
  const same = before !== null && before.details.players.map((p) => p.id).join() === details.players.map((p) => p.id).join();
  const [game, maps, attempts] = await Promise.all([
    before?.game ?? loadGameOf(details.run),
    before?.maps ?? mapsOf(details.run),
    Promise.all(details.attempts.map((a) => (same && before.attempts.find((b) => b.attempt.id === a.id && b.attempt.ended_at !== null)) || store.getAttempt(a.id))),
  ]);
  return { details, attempts, game, maps };
}

interface FrameProps {
  source: Source;
  /** Whose tracker to show. Left out for the player's own, and for the first player on a shared page. */
  playerId?: string;
  children: ReactNode;
}

export function RunFrame({ source, playerId, children }: FrameProps) {
  const [data, setData] = useState<RunData | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [stopped, setStopped] = useState(false);
  const latest = useRef<RunData | null>(null);
  const turn = useRef(0);
  const shared = 'token' in source;
  const id = shared ? source.token : source.run;

  const load = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const ahead = shared || latest.current ? null : takePrepared(id);
      const loaded = (await ahead?.catch(() => null)) ?? (await loadRun(shared ? { token: id } : { run: id }, latest.current));
      // An answer that was overtaken by a newer one is out of date.
      if (mine !== turn.current) return;
      latest.current = loaded;
      setData(loaded);
      setFailure(null);
      // A friend may have done something since it was loaded ahead.
      if (ahead && loaded.details.players.length > 1) again.current();
    } catch (error) {
      if (mine !== turn.current) return;
      if (error instanceof Error && error.message === NO_LINK) setStopped(true);
      else setFailure(error instanceof Error && error.name !== 'StoreError' ? "This run's game couldn't be opened." : messageOf(error));
    }
  }, [id, shared]);
  useEffect(() => void load(), [load]);

  // One at a time, so quick presses can't overtake each other.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const act = useCallback(
    (work: () => Promise<unknown>) => {
      const step = queue.current.then(async () => {
        try {
          await work();
          setProblem(null);
          await load();
          return true;
        } catch (error) {
          setProblem(messageOf(error));
          await load();
          return false;
        }
      });
      queue.current = step;
      return step;
    },
    [load],
  );

  const again = useRef(() => {});
  // Other players' changes. Several at once are loaded together, after anything being saved here.
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refresh = useCallback(() => {
    clearTimeout(soon.current);
    soon.current = setTimeout(() => {
      queue.current = queue.current.then(load);
    }, 150);
  }, [load]);
  again.current = refresh;
  useEffect(() => () => clearTimeout(soon.current), []);
  const together = (data?.details.players.length ?? 0) > 1;
  useEffect(() => (shared || !data ? undefined : store.watchRun(id, refresh)), [id, shared, refresh, data === null]);
  useWhenBack(refresh, together || shared);
  // Viewers aren't connected live, so they look again every half minute.
  useEffect(() => {
    if (!shared || stopped) return;
    const timer = setInterval(() => document.visibilityState === 'visible' && refresh(), 30_000);
    return () => clearInterval(timer);
  }, [shared, stopped, refresh]);

  const value = useMemo((): RunValue | null => {
    if (!data) return null;
    const { run, rules, players, me } = data.details;
    const viewing = players.find((p) => p.id === (playerId ?? me ?? players[0]!.id));
    if (!viewing) return null;
    const attempts = players.length > 1 ? data.attempts.map((a) => only(a, viewing.id)) : data.attempts;
    const open = openOf(attempts);
    const beaten = beatenIn(open);
    const home = shared ? `/view/${id}` : `/run/${run.id}`;
    const trackerOf = (player: string) => (player === (me ?? players[0]!.id) ? home : `${home}/with/${player}`);
    return {
      run, rules, players, me, viewing, attempts, open, beaten, home, trackerOf, act,
      game: data.game,
      maps: data.maps,
      everyone: data.attempts,
      everyoneOpen: openOf(data.attempts),
      canEdit: viewing.id === me,
      isCreator: me !== null && run.creator_id === me,
      color: data.details.members.find((m) => m.user_id === me)?.cartridge ?? null,
      together: players.length > 1,
      linked: run.play_style === 'linklock' && rules.some((r) => r.rule_key === 'link' && r.enabled),
      who: (player) => (player === me ? 'You' : (players.find((p) => p.id === player)?.display_name ?? 'Someone who left')),
      base: trackerOf(viewing.id),
      next: nextGym(data.game, beaten),
      spot: spotOf(open),
    };
  }, [data, act, playerId, shared, id]);

  const shut = stopped || (value === null && (failure !== null || data !== null));
  useEffect(() => {
    if (shut) giveUp();
  }, [shut]);
  if (!value || stopped) {
    return (
      <main className="page">
        {stopped ? (
          <div className="note" role="alert">
            <h2>This link doesn't work anymore</h2>
            <p>Ask the person who sent it for a new one.</p>
            <ButtonLink to="/" kind="outline">
              Open PokéTracker
            </ButtonLink>
          </div>
        ) : failure || data ? (
          <div className="note">
            {data ? <Failed title="Player not found" message="They aren't in this run." /> : <Failed title="This run didn't open" message={failure!} onRetry={() => void load()} />}
            <ButtonLink to="/" kind="outline">
              {shared ? 'Open PokéTracker' : 'Your games'}
            </ButtonLink>
          </div>
        ) : (
          <Waiting what="this run" />
        )}
      </main>
    );
  }
  return (
    <RunContext.Provider value={value}>
      {children}
      {(problem ?? failure) && (
        <div className="toast" role="alert">
          <Icon name="alert" />
          <p>{problem ?? failure}</p>
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss"
            onClick={() => {
              setProblem(null);
              setFailure(null);
            }}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
    </RunContext.Provider>
  );
}
