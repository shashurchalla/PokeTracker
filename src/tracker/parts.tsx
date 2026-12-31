// Pieces shared by the tracker's screens.
import { useId, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Button } from '../components/Button';
import { Field, SelectField } from '../components/Field';
import { Icon, ShapeIcon } from '../components/icons';
import { Rings } from '../components/instruments';
import { capital, PokemonPicture, typeColors, TypeTags } from '../components/pieces';
import { SearchTags } from '../components/SearchTags';
import { Sheet } from '../components/Sheet';
import { LIMITS, secondCatch, store } from '../data/store';
import type { AttemptDetails, Encounter, NewRuleBreak } from '../data/store';
import { findPokemon, gapUnder, nameOf, pokedexNo, POKEMON_TAGS, searchPokemon, stageOf } from '../game/pokemon';
import type { Pokemon } from '../game/pokemon';
import { isAlive, isCatch, isLastBattle, stopName, leaderOf } from '../game/progress';
import type { Gym } from '../game/progress';
import type { Stop } from '../game/games';
import { Link } from '../router';
import { PlayerTag, useOthersAt } from './players';
import { useRun } from './RunContext';
import './parts.css';

export const callName = (e: Pick<Encounter, 'nickname' | 'species'>) => e.nickname ?? nameOf(e.species);
export const levelText = (level: number | null) => (level === null ? '' : `, level ${level}`);

/** A little screen with the Pokémon on it, or a cross once it's lost. */
export function Art({ mon, size, lost }: { mon: Pokemon | undefined; size: number; lost?: boolean }) {
  return (
    <span className={lost ? 'art art-lost' : 'art'} style={{ ...typeColors(lost ? undefined : mon?.types[0]), '--size': `${size}px` } as CSSProperties} aria-hidden="true">
      <Rings />
      {lost || !mon ? <Icon name={lost ? 'close' : 'plus'} size={Math.round(size * 0.6)} /> : <PokemonPicture mon={mon} size={size} />}
    </span>
  );
}

/** The large picture of a Pokémon on a screen. It stands out over the edge of the glass. The framed one has the handheld's own shell around it. */
export function Hero({ mon, lost, framed }: { mon: Pokemon | undefined; lost?: boolean; framed?: boolean }) {
  const size = framed ? 224 : 150;
  const glass = (
    <span className="tube hero-glass">
      <Rings />
    </span>
  );
  return (
    <div className={`hero${framed ? ' hero-framed' : ''}${lost ? ' hero-lost' : ''}`} style={{ ...typeColors(lost ? undefined : mon?.types[0]), '--gap': `${mon ? gapUnder(mon) : 0}%` } as CSSProperties} aria-hidden="true">
      {framed ? <span className="hero-bezel">{glass}</span> : glass}
      {mon ? <PokemonPicture mon={mon} size={size} /> : <Icon name="plus" size={Math.round(size / 2)} />}
    </div>
  );
}

/** Points out rules that saving would break. Never in the way of saving. */
export function RuleNotes({ broken }: { broken: { key: string; reason: string }[] }) {
  return (
    <div role="status">
      {broken.length > 0 && (
        <div className="warning">
          <Icon name="alert" />
          <div>
            <strong>Breaks a rule</strong>
            <ul>
              {broken.map((b) => (
                <li key={b.key}>{b.reason}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

interface SearchProps {
  onPick: (mon: Pokemon) => void;
  /** Shown before anything is typed. */
  children?: ReactNode;
}

/** Finds a Pokémon by name or tag. A phone shows 6 matches and a computer 24. */
export function PokemonSearch({ onPick, children }: SearchProps) {
  const [typed, setTyped] = useState('');
  const [all, setAll] = useState(false);
  const list = useId();
  const few = matchMedia('(min-width: 900px)').matches ? 24 : 6;
  const matches = searchPokemon(typed);
  const limit = all ? matches.length : few;
  const more = matches.length - limit;
  const search = (text: string) => {
    setTyped(text);
    setAll(false);
  };
  return (
    <>
      <Field label="Pokémon" type="search" placeholder="Search by name, or type: fire" value={typed} onValue={search} aria-controls={list} />
      <SearchTags tags={POKEMON_TAGS} value={typed} onValue={search} />
      <div id={list} className="matches-box">
        {typed.trim() === '' ? (
          children
        ) : (
          <>
            <ul className="matches">
              {matches.slice(0, limit).map((mon) => (
                <li key={mon.id}>
                  <button
                    type="button"
                    className="match"
                    onClick={() => {
                      onPick(mon);
                      search('');
                    }}
                  >
                    <Art mon={mon} size={44} />
                    <span className="match-text">
                      <strong>{mon.name}</strong>
                      <small>{mon.types.map(capital).join(' and ')}, Stage {stageOf(mon)}, Gen {mon.generation}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="muted" role="status">
              {matches.length === 0 ? 'No Pokémon match.' : more > 0 ? `${more} more. Keep typing to narrow it down.` : `${matches.length} found.`}
            </p>
            {more > 0 && (
              <Button kind="outline" onClick={() => setAll(true)}>
                Show all {matches.length}
              </Button>
            )}
          </>
        )}
      </div>
    </>
  );
}

export function PickedCard({ mon }: { mon: Pokemon | undefined }) {
  return (
    <div className="picked">
      <Art mon={mon} size={62} />
      <div>
        <strong>{mon ? mon.name : 'No Pokémon yet'}</strong>
        <span className="picked-facts">
          {mon ? pokedexNo(mon) : 'Search to pick one'}
          <TypeTags mon={mon} small />
        </span>
      </div>
    </div>
  );
}

/** Reads a level field. Empty is allowed, because not everyone tracks levels. */
export function readLevel(typed: string): { level: number | null; error?: string } {
  if (typed === '') return { level: null };
  const level = Number(typed);
  return level >= LIMITS.minLevel && level <= LIMITS.maxLevel ? { level } : { level: null, error: 'From 1 to 100' };
}

export const LevelField = ({ value, onValue }: { value: string; onValue: (value: string) => void }) => (
  <Field label="Level" inputMode="numeric" value={value} error={readLevel(value).error} onValue={(v) => onValue(v.replace(/\D/g, '').slice(0, 3))} />
);

/** Saves which rules the player just broke, where friends can see it. The catch itself is saved already, so a failure here isn't worth stopping for. */
export async function noteBreaks(keys: readonly string[], broken: Omit<NewRuleBreak, 'rule_key' | 'found_by_app'>) {
  for (const rule_key of keys) await store.reportBreak({ ...broken, rule_key, found_by_app: true }).catch(() => {});
}

export function DeathSheet({ encounter, onClose }: { encounter: Encounter; onClose: () => void }) {
  const { game, spot, act, linked } = useRun();
  const others = useOthersAt(encounter).filter(isAlive);
  const partners = linked && !encounter.is_extra ? others : [];
  const [foe, setFoe] = useState('');
  const [place, setPlace] = useState(spot ?? encounter.location_id);
  const [busy, setBusy] = useState(false);
  const name = callName(encounter);
  return (
    <Sheet
      title="Record a death"
      onClose={onClose}
      actions={
        <>
          <Button kind="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await act(() => store.recordDeath(encounter.id, place, foe));
              onClose();
            }}
          >
            {partners.length > 0 ? 'Mark all as lost' : 'Mark as lost'}
          </Button>
        </>
      }
    >
      <Field label="What knocked it out?" placeholder="For example, Brawly's Makuhita" maxLength={LIMITS.foe} value={foe} onValue={setFoe} />
      <SelectField label="Where?" value={place} options={game.stops.map((s) => ({ value: s.id, label: s.name }))} onValue={setPlace} />
      {partners.length > 0 && (
        <section className="linked">
          <h3>Everyone loses their link</h3>
          {[encounter, ...partners].map((e) => (
            <div key={e.id} className="linked-row">
              <Art mon={monOf(e)} size={54} />
              <span className="linked-text">
                <span>
                  <strong>{callName(e)}</strong> {e === encounter ? 'fainted' : 'lost with it'}
                </span>
              </span>
              <PlayerTag id={e.user_id} />
            </div>
          ))}
        </section>
      )}
      <p>
        <strong>{name}</strong> {partners.length > 0 ? 'and its links move' : 'moves'} to the graveyard. You can undo this from its entry.
      </p>
    </Sheet>
  );
}

/** What else can be done at a place that already has its encounter. Null when the rules leave no room. */
export function useLogMore(locationId: string): string | null {
  const { rules, open } = useRun();
  const allowed = secondCatch(rules, open.encounters.filter((e) => e.location_id === locationId));
  return allowed === 'any' ? 'Log another Pokémon' : allowed === 'shiny' ? 'Log a shiny' : null;
}

/** The rest of what happened where this Pokémon was caught, since the map only shows the first catch. */
export function AlsoHere({ encounter, attempt, readOnly }: { encounter: Encounter; attempt: AttemptDetails; readOnly: boolean }) {
  const { game, act, base } = useRun();
  const logMore = useLogMore(encounter.location_id);
  const others = attempt.encounters.filter((e) => e.location_id === encounter.location_id && e.id !== encounter.id);
  const catches = others.filter(isCatch);
  const miss = readOnly ? undefined : others.find((e) => !isCatch(e));
  const more = readOnly ? null : logMore;
  if (catches.length === 0 && !more && !miss) return null;
  return (
    <section className="also">
      {catches.length > 0 && <h2>Also caught here</h2>}
      {catches.map((e) => (
        <Link key={e.id} className="list-row" to={`${base}/pokemon/${e.id}`}>
          {callName(e)} {e.nickname && <span className="muted">{nameOf(e.species)}</span>}
        </Link>
      ))}
      {more && (
        <Link to={`${base}/log/${encounter.location_id}`} className="list-row">
          <Icon name="plus" /> {more} at {stopName(game, encounter.location_id)}
        </Link>
      )}
      {miss && (
        <button type="button" className="list-row" onClick={() => void act(() => store.undoMiss(miss.id))}>
          <Icon name="history" /> Undo the null encounter
        </button>
      )}
    </section>
  );
}

export function useHere() {
  const { open, act } = useRun();
  return (stopId: string) => act(() => store.setPosition(open.attempt.id, stopId));
}

/** Marks a gym beaten, and offers to finish the run after the last battle. */
export function useBeatGym() {
  const { open, act, game, run, isCreator } = useRun();
  const [offer, setOffer] = useState(false);
  return {
    beat: async (gym: Gym) => {
      const done = await act(() => store.addBadge(open.attempt.id, gym.id));
      if (done && isLastBattle(game, gym) && isCreator && run.finished_at === null) setOffer(true);
      return done;
    },
    unbeat: (gym: Gym) => act(() => store.removeBadge(open.attempt.id, gym.id)),
    offer: offer && <FinishSheet onClose={() => setOffer(false)} />,
  };
}

function FinishSheet({ onClose }: { onClose: () => void }) {
  const { run, open, act } = useRun();
  return (
    <Sheet
      title="You beat the last battle!"
      onClose={onClose}
      actions={
        <>
          <Button kind="outline" onClick={onClose}>
            Not yet
          </Button>
          <Button
            onClick={async () => {
              await act(() => store.updateRun(run.id, { finished_at: new Date().toISOString() }));
              onClose();
            }}
          >
            Mark as finished
          </Button>
        </>
      }
    >
      <div className="finish">
        <ShapeIcon name="trophy" size={64} />
      </div>
      <p>
        {open.encounters.filter(isAlive).length} of your Pokémon made it. Mark <strong>{run.name}</strong> as finished? You can undo it from the
        run menu.
      </p>
    </Sheet>
  );
}

export function GymSheet({ gym, beaten, onClose, beat, unbeat }: { gym: Gym; beaten: boolean; onClose: () => void } & Pick<ReturnType<typeof useBeatGym>, 'beat' | 'unbeat'>) {
  const here = useHere();
  return (
    <Sheet
      title={leaderOf(gym)}
      onClose={onClose}
      actions={
        <>
          <Button
            kind="outline"
            onClick={() => {
              void here(gym.id);
              onClose();
            }}
          >
            I'm here now
          </Button>
          <Button
            kind={beaten ? 'quiet' : 'main'}
            onClick={() => {
              void (beaten ? unbeat(gym) : beat(gym));
              onClose();
            }}
          >
            {beaten ? 'Not beaten yet' : 'Mark as beaten'}
          </Button>
        </>
      }
    >
      <p>{[gym.name, gym.town, gymType(gym), gym.badge].filter((x, i, all) => x && x !== leaderOf(gym) && all.indexOf(x) === i).join(', ')}</p>
      <p>
        Level cap <strong>{gym.cap}</strong>
      </p>
    </Sheet>
  );
}

export const gymType = (stop: Stop) => (stop.type === 'league' ? 'Final battle' : stop.type ? capital(stop.type) : undefined);

/** Pictures and names for a lost or boxed Pokémon in a list. */
export const monOf = (e: Encounter) => findPokemon(e.species);
