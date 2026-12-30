import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ButtonLink } from '../components/Button';
import { Icon } from '../components/icons';
import { Failed, Waiting } from '../components/pieces';
import { store } from '../data/store';
import type { AttemptDetails, Run, RunRule } from '../data/store';
import { messageOf } from '../data/useAction';
import { loadGameOf } from '../game/games';
import type { Game } from '../game/games';
import { beatenIn, nextGym } from '../game/progress';
import type { Gym } from '../game/progress';

interface RunData {
  run: Run;
  rules: RunRule[];
  /** Oldest first. */
  attempts: AttemptDetails[];
  /** The attempt being played. */
  open: AttemptDetails;
  game: Game;
}

interface RunValue extends RunData {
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

async function loadRun(id: string): Promise<RunData> {
  const { run, rules, attempts } = await store.getRun(id);
  const [game, details] = await Promise.all([loadGameOf(run), Promise.all(attempts.map((a) => store.getAttempt(a.id)))]);
  return { run, rules, game, attempts: details, open: details.find((d) => d.attempt.ended_at === null) ?? details.at(-1)! };
}

export function RunFrame({ id, children }: { id: string; children: ReactNode }) {
  const [data, setData] = useState<RunData | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await loadRun(id));
      setFailure(null);
    } catch (error) {
      const message = error instanceof Error && error.name !== 'StoreError' ? "This run's game couldn't be opened." : messageOf(error);
      setFailure(message);
    }
  }, [id]);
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

  const value = useMemo((): RunValue | null => {
    if (!data) return null;
    const beaten = beatenIn(data.open);
    return { ...data, beaten, next: nextGym(data.game, beaten), spot: spotOf(data.open), act };
  }, [data, act]);

  if (!value) {
    return (
      <main className="page">
        {failure ? (
          <div className="note">
            <Failed title="This run didn't open" message={failure} onRetry={() => void load()} />
            <ButtonLink to="/" kind="outline">
              Your games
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
