import { useState } from 'react';
import { Button } from '../components/Button';
import { Icon } from '../components/icons';
import { PillGroup } from '../components/PillGroup';
import { TypeTags, typeColors } from '../components/pieces';
import { LIMITS, store } from '../data/store';
import type { Encounter } from '../data/store';
import { nameOf } from '../game/pokemon';
import { stopName } from '../game/progress';
import { Link } from '../router';
import { Layout } from './Layout';
import { Art, callName, levelText, monOf } from './parts';
import { useRun } from './RunContext';
import './TeamPage.css';

type Tab = 'team' | 'box' | 'lost' | 'released';

export function TeamPage() {
  const { open, next, act, game, base, canEdit, me, viewing, who, everyone, linked } = useRun();
  const [picked, setTab] = useState<Tab>('team');
  const of = (state: string) => open.encounters.filter((e) => e.state === state);
  const [team, box, lost, released] = [of('team'), of('box'), of('lost'), of('released')];
  // Only a linklock can release a catch, so nobody else needs the list.
  const hasReleased = linked || released.length > 0;
  const tab = picked === 'released' && !hasReleased ? 'team' : picked;
  const all = everyone.find((a) => a.attempt.id === open.attempt.id)?.encounters ?? [];
  const full = team.length >= LIMITS.teamSize;
  const move = (e: Encounter, state: 'team' | 'box') => void act(() => store.updateEncounter(e.id, { state }));
  const entry = (e: Encounter) => `${base}/pokemon/${e.id}`;

  const boxList = (
    <ul className="team-list">
      {box.map((e) => (
        <li key={e.id} className="team-row" style={typeColors(monOf(e)?.types[0])}>
          <Art mon={monOf(e)} size={64} />
          <span className="team-row-text">
            <Link to={entry(e)}>{callName(e)}</Link>
            <span>
              {nameOf(e.species)}
              {levelText(e.level)}
            </span>
          </span>
          {canEdit && (
            <Button small kind="picked" disabled={full} aria-label={`Add ${callName(e)} to team`} onClick={() => move(e, 'team')}>
              Add to team
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
  const graveList = (
    <ul className="team-list">
      {lost.map((e) => {
        const death = open.deaths.find((d) => d.id === e.death_id);
        return (
          <li key={e.id} className="team-row team-row-lost">
            <Art mon={monOf(e)} size={64} lost />
            <span className="team-row-text">
              <Link to={entry(e)}>{callName(e)}</Link>
              <span>
                {nameOf(e.species)}
                {levelText(e.level)}
              </span>
              {death && (
                <span className="team-row-how">
                  {death.foe ? `Lost to ${death.foe}, ` : 'Lost at '}
                  {stopName(game, death.died_at)}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
  const releasedList = (
    <ul className="team-list">
      {released.map((e) => {
        const missedBy = all.find((o) => o.id === e.released_by)?.user_id;
        return (
          <li key={e.id} className="team-row team-row-lost">
            <Art mon={monOf(e)} size={64} lost />
            <span className="team-row-text">
              <Link to={entry(e)}>{callName(e)}</Link>
              <span>
                {nameOf(e.species)}
                {levelText(e.level)}
              </span>
              <span className="team-row-how">
                {stopName(game, e.location_id)}
                {missedBy !== undefined && `, missed by ${who(missedBy) === 'You' ? 'you' : who(missedBy)}`}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
  const tabs: { value: Tab; label: string }[] = [
    { value: 'team', label: `Team ${team.length}` },
    { value: 'box', label: `Box ${box.length}` },
    { value: 'lost', label: `Graveyard ${lost.length}` },
    ...(hasReleased ? [{ value: 'released' as const, label: `Released ${released.length}` }] : []),
  ];

  return (
    <Layout
      title={canEdit || me === null ? 'Team' : `${viewing.display_name}'s team`}
      section="team"
      pill={
        <>
          <span>
            {team.length} of {LIMITS.teamSize} slots filled
          </span>
          {next && (
            <span className="tracker-cap">
              Level cap <strong>{next.cap}</strong>
            </span>
          )}
        </>
      }
      aside={
        <div className="team-aside" data-tab={tab}>
          <section className="team-box">
            <h2>Box</h2>
            {box.length === 0 ? <p className="muted">{canEdit ? 'Your box is empty.' : 'The box is empty.'}</p> : boxList}
            {canEdit && box.length > 0 && full && <p className="muted">Your team is full. Move someone to the box first.</p>}
          </section>
          <section className="team-graves">
            <h2>Graveyard</h2>
            {lost.length === 0 ? <p className="muted">Nobody has been lost.</p> : graveList}
          </section>
          {hasReleased && (
            <section className="team-released">
              <h2>Released</h2>
              {released.length === 0 ? <p className="muted">Nobody has been released.</p> : releasedList}
            </section>
          )}
        </div>
      }
    >
      <div className="team-tabs">
        <PillGroup label="Show" options={tabs} value={tab} onValue={setTab} />
      </div>
      <ul className="team-grid" data-tab={tab}>
        {team.map((e) => (
          <li key={e.id} className="mon-card" style={typeColors(monOf(e)?.types[0])}>
            <Art mon={monOf(e)} size={120} />
            <div className="mon-card-text">
              <div>
                <Link to={entry(e)}>{callName(e)}</Link>
                {e.level !== null && (
                  <span className={next && e.level > next.cap ? 'mon-over' : undefined}>
                    Lv. {e.level}
                    {next && e.level > next.cap && <span className="hidden-text"> over the cap</span>}
                  </span>
                )}
              </div>
              <span className="muted">{nameOf(e.species)}</span>
              <TypeTags mon={monOf(e)} small />
            </div>
            {canEdit && (
              <button type="button" className="mon-box" aria-label={`Move ${callName(e)} to box`} onClick={() => move(e, 'box')}>
                <span>
                  <Icon name="box" size={18} />
                </span>
              </button>
            )}
          </li>
        ))}
        {Array.from({ length: LIMITS.teamSize - team.length }, (_, i) => (
          <li key={i} className="dashed mon-empty">
            Empty slot
          </li>
        ))}
      </ul>
    </Layout>
  );
}
