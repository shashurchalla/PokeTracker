import { useCallback, useState } from 'react';
import { Button } from '../components/Button';
import { AreaField, Field } from '../components/Field';
import { Icon } from '../components/icons';
import { Failed, TopBar, Waiting } from '../components/pieces';
import { Sheet } from '../components/Sheet';
import { newId } from '../data/ids';
import { LIMITS, store } from '../data/store';
import type { CustomGame } from '../data/store';
import { useAction } from '../data/useAction';
import { useLoad } from '../data/useLoad';
import { checkGame } from '../game/checkGame';
import type { Stop } from '../game/checkGame';
import { readList } from '../game/pasteList';
import { plural } from '../game/progress';
import { navigate } from '../router';
import { PlainRoute } from './SharedGame';
import './CustomGamePage.css';

export function CustomGamePage({ id }: { id: string | null }) {
  const load = useCallback(async () => {
    if (id === null) return null;
    const [games, profile] = await Promise.all([store.listCustomGames(), store.getProfile()]);
    const found = games.find((g) => g.id === id);
    return found ? { ...found, mine: found.owner_id === profile.id } : 'missing';
  }, [id]);
  const game = useLoad(load);
  if (game.status === 'ready' && game.data !== 'missing' && game.data?.mine === false) return <PlainRoute game={game.data} />;
  if (game.status === 'ready' && game.data !== 'missing') return <Editor saved={game.data} />;
  return (
    <div className="page page-medium">
      <TopBar title="Custom game" back="/library" />
      <main className="page-main">
        {game.status === 'waiting' && <Waiting what="your game" />}
        {game.status === 'failed' && <Failed title="Your game didn't load" message={game.message} onRetry={game.retry} />}
        {game.status === 'ready' && <Failed title="Game not found" message="That game isn't in your library anymore." />}
      </main>
    </div>
  );
}

export const stopsOf = (saved: CustomGame | null): Stop[] => {
  if (!saved) return [];
  const { source_id: _source, ...data } = saved.data;
  return checkGame(data).stops;
};

function Editor({ saved }: { saved: CustomGame | null }) {
  const [name, setName] = useState(saved?.name ?? '');
  const [stops, setStops] = useState<Stop[]>(() => {
    try {
      return stopsOf(saved);
    } catch {
      return [];
    }
  });
  const [pasted, setPasted] = useState('');
  const [editing, setEditing] = useState<Stop | null>(null);
  const [removing, setRemoving] = useState(false);
  const [said, setSaid] = useState('');
  const { busy, error, act } = useAction();
  const list = readList(pasted, stops);
  const gyms = stops.filter((s) => s.kind === 'gym').length;

  const move = (index: number, by: -1 | 1) => {
    const next = [...stops];
    const [stop] = next.splice(index, 1);
    next.splice(index + by, 0, stop!);
    setStops(next);
    setSaid(`${stop!.name} is now stop ${index + by + 1}`);
  };
  const save = async () => {
    const title = name.trim();
    const done = await act(async () => {
      const data = { id: typeof saved?.data.id === 'string' ? saved.data.id : `custom-${newId().slice(0, 8)}`, name: title, stops };
      if (saved) await store.updateCustomGame(saved.id, { name: title, data });
      else await store.createCustomGame(title, data);
    });
    if (done) navigate('/library', { replace: true });
  };
  const missing = !name.trim() ? 'Name the game to save it.' : stops.length === 0 ? 'Add at least one stop to save it.' : null;

  return (
    <div className="page page-medium">
      <TopBar title="Custom game" back="/library" />
      <main className="page-main">
        <Field label="Game name" placeholder="For example, Pokémon Sunset" maxLength={LIMITS.customGameName} value={name} onValue={setName} />
        <section className="card">
          <h2>Paste a list to fill it fast</h2>
          <p>One stop per line, in order. Add a level after a comma to make it a gym.</p>
          <AreaField label="List of stops" placeholder={'Coral Path\nEmber Gym, 21'} maxLength={LIMITS.pastedList} value={pasted} onValue={setPasted} />
          {list.problems.length > 0 && (
            <div className="warning" role="alert">
              <Icon name="alert" />
              <ul>
                {list.problems.slice(0, 5).map((p) => (
                  <li key={p}>{p}</li>
                ))}
                {list.problems.length > 5 && <li>And {list.problems.length - 5} more.</li>}
              </ul>
            </div>
          )}
          <Button
            kind="outline"
            disabled={list.stops.length === 0 || list.problems.length > 0}
            onClick={() => {
              setStops([...stops, ...list.stops]);
              setSaid(`${plural(list.stops.length, 'stop')} added`);
              setPasted('');
            }}
          >
            {list.stops.length === 0 ? 'Add to the route' : `Add ${plural(list.stops.length, 'stop')} to the route`}
          </Button>
        </section>
        <div className="stops-head">
          <h2>Route</h2>
          <span className="muted">
            {plural(stops.length - gyms, 'location')}, {plural(gyms, 'gym')}
          </span>
        </div>
        {stops.length === 0 && <p className="dashed-note">Your route is empty. Paste a list above to start.</p>}
        <ol className="stops">
          {stops.map((stop, i) => (
            <li key={stop.id} className={stop.kind === 'gym' ? 'stops-gym' : undefined}>
              <span className="stops-mark" aria-hidden="true" />
              <button type="button" className="stops-name" aria-label={`Edit ${stop.name}`} onClick={() => setEditing(stop)}>
                <span>{stop.name}</span>
                {stop.kind === 'gym' && <small>Gym, level cap {stop.cap}</small>}
              </button>
              <button type="button" className="icon-button" aria-label={`Move ${stop.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                <Icon name="up" size={20} />
              </button>
              <button type="button" className="icon-button" aria-label={`Move ${stop.name} down`} disabled={i === stops.length - 1} onClick={() => move(i, 1)}>
                <Icon name="down" size={20} />
              </button>
              <button type="button" className="icon-button" aria-label={`Remove ${stop.name}`} onClick={() => setStops(stops.filter((s) => s.id !== stop.id))}>
                <Icon name="close" size={18} />
              </button>
            </li>
          ))}
        </ol>
        <p className="hidden-text" role="status">
          {said}
        </p>
        {error && (
          <p className="warning" role="alert">
            <Icon name="alert" /> {error}
          </p>
        )}
        {missing && <p className="muted">{missing}</p>}
        <div className="button-row">
          <Button kind="outline" onClick={() => navigate('/library')}>
            Cancel
          </Button>
          <Button disabled={busy || missing !== null} onClick={() => void save()}>
            Save game
          </Button>
        </div>
        <p className="muted">Runs you've already started keep the route they started with.</p>
        {saved && (
          <button type="button" className="list-row list-row-danger" onClick={() => setRemoving(true)}>
            <Icon name="trash" /> Delete this game
          </button>
        )}
      </main>
      {editing && (
        <StopSheet
          stop={editing}
          onClose={() => setEditing(null)}
          onSave={(stop) => {
            setStops(stops.map((s) => (s.id === stop.id ? stop : s)));
            setEditing(null);
          }}
        />
      )}
      {removing && saved && (
        <Sheet
          title="Delete this game"
          onClose={() => setRemoving(false)}
          actions={
            <>
              <Button kind="outline" onClick={() => setRemoving(false)}>
                Cancel
              </Button>
              <Button
                disabled={busy}
                onClick={async () => {
                  if (await act(() => store.deleteCustomGame(saved.id))) navigate('/library', { replace: true });
                  else setRemoving(false);
                }}
              >
                Delete game
              </Button>
            </>
          }
        >
          <p>
            <strong>{saved.name}</strong> leaves your library. Runs already started on it keep working.
          </p>
        </Sheet>
      )}
    </div>
  );
}

function StopSheet({ stop, onClose, onSave }: { stop: Stop; onClose: () => void; onSave: (stop: Stop) => void }) {
  const [name, setName] = useState(stop.name);
  const [level, setLevel] = useState(stop.cap === undefined ? '' : String(stop.cap));
  const cap = Number(level);
  const wrong = level !== '' && (cap < LIMITS.minLevel || cap > LIMITS.maxLevel);
  return (
    <Sheet
      title="Edit stop"
      onClose={onClose}
      actions={
        <>
          <Button kind="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!name.trim() || wrong}
            onClick={() => {
              const { cap: _cap, ...rest } = stop;
              onSave(level === '' ? { ...rest, name: name.trim(), kind: 'location' } : { ...rest, name: name.trim(), kind: 'gym', cap });
            }}
          >
            Done
          </Button>
        </>
      }
    >
      <Field label="Name" maxLength={LIMITS.stopName} value={name} onValue={setName} />
      <Field
        label="Level cap"
        inputMode="numeric"
        hint="Only for a gym. Leave it empty for a location."
        error={wrong ? 'Levels go from 1 to 100.' : undefined}
        value={level}
        onValue={(v) => setLevel(v.replace(/\D/g, '').slice(0, 3))}
      />
    </Sheet>
  );
}
