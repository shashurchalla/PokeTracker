import { useMemo, useState } from 'react';
import { ScreenArt } from '../art/ScreenArt';
import { Button, ButtonLink } from '../components/Button';
import { Field } from '../components/Field';
import { Lamps } from '../components/instruments';
import { Sheet } from '../components/Sheet';
import { LIMITS, store } from '../data/store';
import { linkTotals } from '../game/groupStats';
import { badgeGyms, beatenIn, countBadges, isCatch, routeDone, stopName } from '../game/progress';
import { atlasesFor } from '../map/atlas';
import { navigate } from '../router';
import { Layout } from './Layout';
import { spotOf, useRun } from './RunContext';
import './AttemptsPage.css';

export function AttemptsPage() {
  const { run, attempts, everyone, open, game, maps, act, base, isCreator, canEdit, together, players } = useRun();
  const [starting, setStarting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const newest = open.attempt.number + 1;
  const total = badgeGyms(game).length;
  const stops = useMemo(() => atlasesFor(game, maps).flatMap((a) => a.stops), [game, maps]);
  return (
    <Layout
      title="Attempts"
      section="attempts"
      aside={isCreator && canEdit ? (
        <section className="card">
          <h2>Ready to go again?</h2>
          <p>Your rules and thumbnail carry over. This attempt moves to the history{together && ' for everyone'}.</p>
          <Button onClick={() => setStarting(true)}>Start attempt {newest}</Button>
        </section>
      ) : undefined}
    >
      <ol className="attempts" reversed>
        {[...attempts].reverse().map((a) => {
          const { attempt, encounters } = a;
          const beaten = beatenIn(a);
          const badges = countBadges(game, beaten);
          const spot = spotOf(a);
          const isOpen = attempt.ended_at === null;
          const links = run.play_style === 'linklock' ? linkTotals(game, players, everyone.find((e) => e.attempt.id === attempt.id) ?? a) : null;
          const facts = links
            ? ([['Links', links.links], ['Links lost', links.lost]] as const)
            : ([['Caught', encounters.filter(isCatch).length], ['Lost', encounters.filter((e) => e.state === 'lost').length]] as const);
          const place = (stops.find((s) => s.id === spot) ?? stops[0])?.mark.place ?? 'town';
          return (
            <li key={attempt.id} className="attempt">
              <span className="tube attempt-screen">
                <ScreenArt of={attempt.id} place={place} done={routeDone(game, spot, beaten)} players={isOpen ? players.length : 1} still={!isOpen} />
              </span>
              <div className="attempt-text">
                <div className="attempt-top">
                  <h2>Attempt {attempt.number}</h2>
                  {isOpen ? (
                    <span className="tag tag-gold">Now</span>
                  ) : (
                    <ButtonLink to={`${base}/attempt/${attempt.id}`} kind="outline" small>
                      Look back<span className="hidden-text"> at attempt {attempt.number}</span>
                    </ButtonLink>
                  )}
                </div>
                <p>
                  <strong>{spot ? stopName(game, spot) : 'Just started'}</strong>
                  <span>{isOpen ? (run.finished_at ? 'Finished' : 'In progress') : (attempt.end_note ?? 'Ended')}</span>
                </p>
                {total > 0 && <Lamps lit={badges} of={total} />}
              </div>
              <dl>
                {[['Badges', badges] as const, ...facts].map(([label, value]) => (
                  <div key={label} className="well">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ol>
      {starting && (
        <Sheet
          title={`Start attempt ${newest}`}
          onClose={() => setStarting(false)}
          actions={
            <>
              <Button kind="outline" onClick={() => setStarting(false)}>
                Cancel
              </Button>
              <Button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const done = await act(() => store.startAttempt(run.id, note));
                  setBusy(false);
                  setStarting(false);
                  if (done) navigate(base);
                }}
              >
                Start
              </Button>
            </>
          }
        >
          <p>Attempt {open.attempt.number} ends here{together && ' for every player'}. You can look back at it, but not change it.</p>
          <Field label="How did it end? (optional)" placeholder="For example, wiped at Norman" maxLength={LIMITS.endNote} value={note} onValue={setNote} />
        </Sheet>
      )}
    </Layout>
  );
}
