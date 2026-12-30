import { useState } from 'react';
import { Button } from '../components/Button';
import { Icon } from '../components/icons';
import { TopBar } from '../components/pieces';
import { Sheet } from '../components/Sheet';
import { store } from '../data/store';
import type { CustomGame } from '../data/store';
import { useAction } from '../data/useAction';
import type { Stop } from '../game/checkGame';
import { plural } from '../game/progress';
import { navigate } from '../router';
import { stopsOf } from './CustomGamePage';

/** A friend's custom game. Only its maker can change it. */
export function PlainRoute({ game }: { game: CustomGame }) {
  const [stops] = useState((): Stop[] | null => {
    try {
      return stopsOf(game);
    } catch {
      return null;
    }
  });
  const [removing, setRemoving] = useState(false);
  const { busy, error, act } = useAction();
  return (
    <div className="page page-medium">
      <TopBar title={game.name} sub="Shared with you, view only" back="/library" />
      <main className="page-main">
        <p className="muted">A friend made this game. You can start runs on it, but only they can change it.</p>
        {stops === null ? (
          <p className="warning">
            <Icon name="alert" /> This game's route can't be shown.
          </p>
        ) : (
          <>
            <h2>Route, {plural(stops.length, 'stop')}</h2>
            <ol className="stops">
              {stops.map((stop) => (
                <li key={stop.id} className={stop.kind === 'gym' ? 'stops-gym' : undefined}>
                  <span className="stops-mark" aria-hidden="true" />
                  <span className="stops-name">
                    <span>{stop.name}</span>
                    {stop.kind === 'gym' && <small>Gym, level cap {stop.cap}</small>}
                  </span>
                </li>
              ))}
            </ol>
          </>
        )}
        <button type="button" className="list-row list-row-danger" onClick={() => setRemoving(true)}>
          <Icon name="trash" /> Remove from your library
        </button>
      </main>
      {removing && (
        <Sheet
          title="Remove from your library"
          onClose={() => setRemoving(false)}
          actions={
            <>
              <Button kind="outline" onClick={() => setRemoving(false)}>
                Cancel
              </Button>
              <Button disabled={busy} onClick={async () => (await act(() => store.deleteCustomGame(game.id))) && navigate('/library', { replace: true })}>
                Remove game
              </Button>
            </>
          }
        >
          <p>
            <strong>{game.name}</strong> leaves your library. Your friend keeps it, and runs already started on it keep working.
          </p>
          {error && (
            <p className="warning" role="alert">
              <Icon name="alert" /> {error}
            </p>
          )}
        </Sheet>
      )}
    </div>
  );
}
