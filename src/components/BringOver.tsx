import { useState } from 'react';
import { bringOver, dontAsk, findLeftOver } from '../data/bringOver';
import { useAction } from '../data/useAction';
import { useLoad } from '../data/useLoad';
import { Button } from './Button';
import { Icon } from './icons';
import './BringOver.css';

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

/** Offers to add the runs saved only on this device to the player's account. */
export function BringOver({ always, onDone }: { always?: boolean; onDone?: () => void }) {
  const left = useLoad(findLeftOver);
  const { busy, error, act } = useAction();
  const [said, setSaid] = useState('');
  if (said) return <p role="status">{said}</p>;
  if (!left.data || (!always && !left.data.ask)) return null;
  const { runs, games } = left.data;
  const what = [runs && count(runs, 'run'), games && count(games, 'custom game')].filter(Boolean).join(' and ');
  const one = runs + games === 1;
  return (
    <section className="card bring">
      <h2>Bring your runs over</h2>
      <p>
        {what} {one ? 'is' : 'are'} saved on this device only. Add {one ? 'it' : 'them'} to your account to play on any device.
      </p>
      {error && (
        <p className="warning" role="alert">
          <Icon name="alert" /> {error}
        </p>
      )}
      <div className="button-row">
        <Button
          disabled={busy}
          onClick={async () => {
            if (!(await act(bringOver))) return;
            setSaid(`Done. ${what} ${one ? 'is' : 'are'} in your account.`);
            onDone?.();
          }}
        >
          {busy ? 'Adding…' : 'Add to my account'}
        </Button>
        {!always && (
          <Button kind="outline" disabled={busy} onClick={() => void act(dontAsk).then(left.reload)}>
            Not now
          </Button>
        )}
      </div>
    </section>
  );
}
