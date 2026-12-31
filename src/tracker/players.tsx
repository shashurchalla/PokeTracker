// Pieces for runs with more than one player.
import type { CSSProperties } from 'react';
import { Button, ButtonLink } from '../components/Button';
import { Icon } from '../components/icons';
import { Lamp } from '../components/instruments';
import { store } from '../data/store';
import type { Encounter, Player } from '../data/store';
import { listNames, monName } from '../game/groupStats';
import { nameOf } from '../game/pokemon';
import { isCatch, stopName } from '../game/progress';
import { Link } from '../router';
import { Art, levelText, monOf } from './parts';
import { useRun } from './RunContext';
import './players.css';

/** A player's color, by the order they joined. */
export function playerColors(players: readonly Player[], id: string): CSSProperties {
  const n = Math.max(0, players.findIndex((p) => p.id === id)) + 1;
  return { '--tag': `var(--player-${n}-tag)`, '--chart': `var(--player-${n}-chart)` } as CSSProperties;
}

export function PlayerTag({ id }: { id: string }) {
  const { players, who } = useRun();
  return (
    <span className="player-tag" style={playerColors(players, id)}>
      {who(id)}
    </span>
  );
}

/** Whose tracker this is, for someone who can only look. */
export function LookingAround() {
  const { me, viewing, home, canEdit } = useRun();
  if (me === null || canEdit) return null;
  return (
    <div className="looking">
      <p>You can look around, but only {viewing.display_name} can make changes.</p>
      <ButtonLink to={home} kind="picked" small>
        My tracker
      </ButtonLink>
    </div>
  );
}

const STATE = { team: '', box: '', lost: ', lost', released: ', released', missed: ', missed' };

/** Everyone else's first encounter at the same place in the same attempt. */
export function useOthersAt(encounter: Pick<Encounter, 'attempt_id' | 'location_id' | 'user_id'>): Encounter[] {
  const { everyone, players } = useRun();
  const all = everyone.find((a) => a.attempt.id === encounter.attempt_id)?.encounters ?? [];
  return players.flatMap((p) => (p.id === encounter.user_id ? [] : (all.find((e) => e.user_id === p.id && e.location_id === encounter.location_id && !e.is_extra) ?? [])));
}

/** Who a Pokémon on the team is linked with. Only for linklocks. */
export function LinkedWith({ encounter }: { encounter: Encounter }) {
  const { linked } = useRun();
  const others = useOthersAt(encounter).filter(isCatch);
  if (!linked || encounter.is_extra) return null;
  return <span className="mon-linked">{others.length > 0 ? `Linked with ${listNames(others.map(monName))}` : 'Not linked yet'}</span>;
}

/** The Pokémon this one is linked to, on its entry. */
export function LinkedPokemon({ encounter }: { encounter: Encounter }) {
  const { run, trackerOf } = useRun();
  const others = useOthersAt(encounter);
  if (run.play_style !== 'linklock' || encounter.is_extra) return null;
  return (
    <section className="linked">
      <h2>Linked Pokémon</h2>
      {others.length === 0 && <p className="muted">Nobody else has logged this location yet.</p>}
      {others.map((e) => {
        const inside = (
          <>
            <Art mon={monOf(e)} size={52} lost={!isCatch(e) || e.state === 'lost'} />
            <span className="linked-text">
              <strong>{isCatch(e) ? monName(e) : 'Missed'}</strong>
              <span>
                {isCatch(e) ? nameOf(e.species) : 'Nothing caught'}
                {isCatch(e) && levelText(e.level)}
                {isCatch(e) && STATE[e.state]}
              </span>
            </span>
            <PlayerTag id={e.user_id} />
          </>
        );
        return isCatch(e) ? (
          <Link key={e.id} className="linked-row" to={`${trackerOf(e.user_id)}/pokemon/${e.id}`}>
            {inside}
          </Link>
        ) : (
          <div key={e.id} className="linked-row">
            {inside}
          </div>
        );
      })}
    </section>
  );
}

/** What each player has at a place, beside the map on a computer. */
export function EveryoneAt({ encounter }: { encounter: Encounter }) {
  const { players, game, everyone, together } = useRun();
  if (!together) return null;
  const all = everyone.find((a) => a.attempt.id === encounter.attempt_id)?.encounters ?? [];
  return (
    <section className="well everyone">
      <h3>Everyone at {stopName(game, encounter.location_id)}</h3>
      <ul>
        {players.map((p) => {
          const e = all.find((x) => x.user_id === p.id && x.location_id === encounter.location_id && !x.is_extra);
          return (
            <li key={p.id}>
              <PlayerTag id={p.id} />
              <span>{!e ? 'Not logged' : !isCatch(e) ? 'Missed' : `${e.nickname ? `${e.nickname} the ` : ''}${nameOf(e.species)}${STATE[e.state]}`}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Broken rules of the current attempt, one line each. */
export function BreakList({ ruleKey }: { ruleKey: string }) {
  const { everyoneOpen, game, me, act } = useRun();
  const breaks = everyoneOpen.breaks.filter((b) => b.rule_key === ruleKey);
  if (breaks.length === 0) return <p className="muted">Nobody has broken this rule in this attempt.</p>;
  return (
    <ul className="breaks">
      {breaks.map((b) => (
        <li key={b.id} className="well">
          <Lamp on="broken" />
          <PlayerTag id={b.offender_id} />
          <span>{[b.location_id && stopName(game, b.location_id), b.note].filter(Boolean).join(': ') || 'Reported by a player'}</span>
          {me !== null && b.reported_by === me && (
            <Button kind="quiet" small aria-label="Take back this report" onClick={() => void act(() => store.deleteBreak(b.id))}>
              <Icon name="close" size={16} />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
