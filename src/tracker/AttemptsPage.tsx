import { useState } from 'react';
import { Button, ButtonLink } from '../components/Button';
import { Field } from '../components/Field';
import { Sheet } from '../components/Sheet';
import { LIMITS, store } from '../data/store';
import { badgeGyms, beatenIn, countBadges, isCatch, stopName } from '../game/progress';
import { navigate } from '../router';
import { Layout } from './Layout';
import { spotOf, useRun } from './RunContext';
import './AttemptsPage.css';

export function AttemptsPage() {
  const { run, attempts, open, game, act, base, isCreator, canEdit, together } = useRun();
  const [starting, setStarting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const newest = open.attempt.number + 1;
  const total = badgeGyms(game).length;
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
          const badges = countBadges(game, beatenIn(a));
          const spot = spotOf(a);
          const isOpen = attempt.ended_at === null;
          return (
            <li key={attempt.id} className="card">
              <div className="attempt-top">
                <h2>Attempt {attempt.number}</h2>
                {isOpen ? (
                  <span className="tag tag-good">Now</span>
                ) : (
                  <ButtonLink to={`${base}/attempt/${attempt.id}`} kind="quiet" small>
                    Look back<span className="hidden-text"> at attempt {attempt.number}</span>
                  </ButtonLink>
                )}
              </div>
              <div>
                <strong>{spot ? stopName(game, spot) : 'Just started'}</strong>
                <p className="attempt-note">{isOpen ? (run.finished_at ? 'Finished' : 'In progress') : (attempt.end_note ?? 'Ended')}</p>
              </div>
              {total > 0 && (
                <div className="badge-bar" aria-hidden="true">
                  {Array.from({ length: total }, (_, i) => (
                    <span key={i} className={i < badges ? 'on' : undefined} />
                  ))}
                </div>
              )}
              <dl className="attempt-facts">
                <div>
                  <dt>Badges</dt>
                  <dd>{badges}</dd>
                </div>
                <div>
                  <dt>Caught</dt>
                  <dd>{encounters.filter(isCatch).length}</dd>
                </div>
                <div>
                  <dt>Lost</dt>
                  <dd>{encounters.filter((e) => e.state === 'lost').length}</dd>
                </div>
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
