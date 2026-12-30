import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Icon } from '../components/icons';
import { TypeTags } from '../components/pieces';
import { Sheet } from '../components/Sheet';
import { Switch } from '../components/Switch';
import { LIMITS, secondCatch, store } from '../data/store';
import type { AttemptDetails, Encounter } from '../data/store';
import { evolutionsOf, findPokemon, nameOf, pokedexNo } from '../game/pokemon';
import { isAlive, stopName } from '../game/progress';
import { brokenRules } from '../game/rules';
import { navigate } from '../router';
import { Layout } from './Layout';
import { AlsoHere, Art, callName, DeathSheet, Hero, LevelField, monOf, PickedCard, PokemonSearch, readLevel, RuleNotes, useHere } from './parts';
import { useRun } from './RunContext';
import './PokemonPage.css';

const TAGS = { team: 'On your team', box: 'In your box', lost: 'Lost', released: 'Released', missed: 'Missed' };

export function PokemonPage({ encounter, attempt }: { encounter: Encounter; attempt: AttemptDetails }) {
  const { run, game, next, rules, act } = useRun();
  const here = useHere();
  const [sheet, setSheet] = useState<'edit' | 'death' | 'evolve' | null>(null);
  const mon = monOf(encounter);
  const readOnly = attempt.attempt.ended_at !== null;
  const alive = isAlive(encounter);
  const canChange = alive && !readOnly;
  const place = stopName(game, encounter.location_id);
  const death = attempt.deaths.find((d) => d.id === encounter.death_id);
  const evolutions = mon ? evolutionsOf(mon) : [];
  const teamFull = attempt.encounters.filter((e) => e.state === 'team').length >= LIMITS.teamSize;
  const cap = next?.cap ?? null;
  const broken = canChange ? brokenRules(encounter, attempt.encounters, rules, cap).filter((b) => b.key === 'cap') : [];

  // Counts quick presses from the last one, not from the last save.
  const level = useRef(encounter.level);
  const saving = useRef(0);
  useEffect(() => {
    if (saving.current === 0) level.current = encounter.level;
  });
  // What's in the box while it's being typed in. A level is saved as soon as it's a real one.
  const [typing, setTyping] = useState<string | null>(null);
  const setTo = (to: number | null) => {
    if (to === level.current) return;
    level.current = to;
    saving.current++;
    void act(() => store.updateEncounter(encounter.id, { level: to })).then((done) => {
      saving.current--;
      if (!done) level.current = encounter.level;
    });
  };

  const step = (by: -1 | 1) => {
    setTyping(null);
    setTo(Math.min(LIMITS.maxLevel, Math.max(LIMITS.minLevel, (level.current ?? 0) + by)));
  };
  const typeLevel = (typed: string) => {
    setTyping(typed);
    const read = readLevel(typed);
    if (!read.error) setTo(read.level);
  };
  // Shows the newest press or typing, even while it's still being saved.
  const shown = saving.current > 0 ? level.current : encounter.level;

  // The same for its name.
  const name = useRef(encounter.nickname);
  const naming = useRef(0);
  const [typingName, setTypingName] = useState<string | null>(null);
  const typeName = (typed: string) => {
    setTypingName(typed);
    const to = typed.trim() || null;
    if (to === (naming.current > 0 ? name.current : encounter.nickname)) return;
    name.current = to;
    naming.current++;
    void act(() => store.updateEncounter(encounter.id, { nickname: to })).then(() => naming.current--);
  };
  const shownName = (naming.current > 0 ? name.current : encounter.nickname) ?? '';

  const back = readOnly ? `/run/${run.id}/attempt/${attempt.attempt.id}?at=${encounter.location_id}` : `/run/${run.id}?at=${encounter.location_id}`;
  const top = cap ?? LIMITS.maxLevel;
  const bar = canChange ? (
    <div className="button-row">
      <Button
        kind="outline"
        disabled={encounter.state === 'box' && teamFull}
        onClick={() => void act(() => store.updateEncounter(encounter.id, { state: encounter.state === 'team' ? 'box' : 'team' }))}
      >
        {encounter.state === 'team' ? 'Move to box' : teamFull ? 'Team is full' : 'Add to team'}
      </Button>
      <Button onClick={() => setSheet('death')}>Record a death</Button>
    </div>
  ) : !readOnly && death ? (
    <Button kind="outline" wide onClick={() => void act(() => store.undoDeath(death.id))}>
      Undo this death
    </Button>
  ) : undefined;

  return (
    <Layout
      title={callName(encounter)}
      sub={`${nameOf(encounter.species)}${mon ? `, ${pokedexNo(mon)}` : ''}`}
      section={readOnly ? 'attempts' : 'map'}
      back={back}
      bar={bar}
      action={
        canChange && (
          <button type="button" className="icon-button" aria-label="Edit this Pokémon" onClick={() => setSheet('edit')}>
            <Icon name="pencil" size={24} />
          </button>
        )
      }
    >
      <div className="entry">
        <Hero mon={mon} lost={!alive} />
        <div className="entry-tags">
          <TypeTags mon={mon} />
          <span className="tags">
            {encounter.is_shiny && (
              <span className="tag tag-gold">
                <Icon name="sparkle" size={16} /> Shiny
              </span>
            )}
            <span className={encounter.state === 'team' ? 'tag tag-good' : 'tag tag-plain'}>{TAGS[encounter.state]}</span>
          </span>
        </div>
        {death && (
          <p className="warning">
            <Icon name="grave" />
            <span>
              Lost at {stopName(game, death.died_at)}
              {death.foe && ` to ${death.foe}`}.
            </span>
          </p>
        )}
        <div className="entry-facts">
          <div>
            <span className="muted">Met at</span>
            <span className="entry-fact">{place}</span>
          </div>
          <div>
            <span className="muted">Evolves into</span>
            {evolutions.length === 0 || !canChange ? (
              <span className="entry-fact">{evolutions.length === 0 ? "Doesn't evolve" : evolutions.length === 1 ? evolutions[0]!.name : `${evolutions.length} Pokémon`}</span>
            ) : (
              <button type="button" className="entry-fact entry-evolve" onClick={() => setSheet('evolve')}>
                {evolutions.length === 1 ? evolutions[0]!.name : `${evolutions.length} choices`} <Icon name="next" size={18} />
              </button>
            )}
          </div>
        </div>
        {canChange && (
          <div onBlur={() => setTypingName(null)}>
            <Field label="Nickname" placeholder="Give it a name" maxLength={LIMITS.nickname} value={typingName ?? shownName} onValue={typeName} />
          </div>
        )}
        <div className="entry-level">
          {canChange && (
            <button type="button" className="entry-step" aria-label="Level down" disabled={shown === null || shown <= LIMITS.minLevel} onClick={() => step(-1)}>
              <span aria-hidden="true">−</span>
            </button>
          )}
          <div>
            {canChange && (
              <div onBlur={() => setTyping(null)}>
                <LevelField value={typing ?? (shown === null ? '' : String(shown))} onValue={typeLevel} />
              </div>
            )}
            <p>
              <span role="status" className={canChange ? 'hidden-text' : 'entry-level-now'}>
                {shown === null ? 'No level yet' : `Level ${shown}`}
              </span>
              {cap !== null && !readOnly && <span className={shown !== null && shown > cap ? 'entry-over' : 'muted'}>Cap {cap}</span>}
            </p>
            <span className="track">
              <span
                className={shown !== null && shown > top ? 'track-over' : undefined}
                style={{ width: `${Math.min(100, ((shown ?? 0) / top) * 100)}%` }}
              />
            </span>
          </div>
          {canChange && (
            <button type="button" className="entry-step" aria-label="Level up" disabled={shown === LIMITS.maxLevel} onClick={() => step(1)}>
              <span aria-hidden="true">+</span>
            </button>
          )}
        </div>
        <RuleNotes broken={broken} />
        {!readOnly && (
          <div>
            <button type="button" className="list-row" onClick={() => void here(encounter.location_id)}>
              <Icon name="here" /> I'm at {place} now
            </button>
          </div>
        )}
        <AlsoHere encounter={encounter} attempt={attempt} readOnly={readOnly} />
      </div>
      {sheet === 'death' && <DeathSheet encounter={encounter} onClose={() => setSheet(null)} />}
      {sheet === 'edit' && <EditSheet encounter={encounter} onClose={() => setSheet(null)} onRemoved={() => navigate(back, { replace: true })} />}
      {sheet === 'evolve' && (
        <Sheet title={`Evolve ${callName(encounter)}`} onClose={() => setSheet(null)}>
          <p>Pick what it evolved into.</p>
          <div className="matches">
            {evolutions.map((to) => (
              <button
                key={to.id}
                type="button"
                className="match"
                onClick={() => {
                  void act(() => store.updateEncounter(encounter.id, { species: to.id }));
                  setSheet(null);
                }}
              >
                <Art mon={to} size={48} />
                <span className="match-text">
                  <strong>{to.name}</strong>
                </span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </Layout>
  );
}

function EditSheet({ encounter, onClose, onRemoved }: { encounter: Encounter; onClose: () => void; onRemoved: () => void }) {
  const { act, open, rules, next } = useRun();
  const [species, setSpecies] = useState(encounter.species);
  const [nickname, setNickname] = useState(encounter.nickname ?? '');
  const [level, setLevel] = useState(encounter.level === null ? '' : String(encounter.level));
  const [shiny, setShiny] = useState(encounter.is_shiny);
  const [removing, setRemoving] = useState(false);
  // A shiny next to an ordinary encounter has to stay shiny.
  const staysShiny =
    encounter.is_shiny &&
    secondCatch(rules, open.encounters.filter((e) => e.location_id === encounter.location_id && e.id !== encounter.id)) === 'shiny';
  const typed = readLevel(level);
  const changed = { species, nickname: nickname.trim() || null, level: typed.level, is_shiny: shiny };
  const broken = brokenRules({ ...encounter, ...changed }, open.encounters, rules, next?.cap ?? null);

  if (removing) {
    return (
      <Sheet
        key="remove"
        title="Remove this catch"
        onClose={onClose}
        actions={
          <>
            <Button kind="outline" onClick={() => setRemoving(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                onClose();
                // Leave first, because the entry is about to be gone.
                onRemoved();
                await act(() => store.deleteEncounter(encounter.id));
              }}
            >
              Remove catch
            </Button>
          </>
        }
      >
        <p>
          <strong>{callName(encounter)}</strong> will be taken out of this run, as if it was never logged. To record that it fainted, use "Record a
          death" instead.
        </p>
      </Sheet>
    );
  }
  return (
    <Sheet
      key="edit"
      title="Edit Pokémon"
      onClose={onClose}
      actions={
        <>
          <Button kind="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={typed.error !== undefined}
            onClick={async () => {
              if (await act(() => store.updateEncounter(encounter.id, { ...changed, species: species ?? undefined }))) onClose();
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <PokemonSearch onPick={(mon) => setSpecies(mon.id)}>
        <PickedCard mon={findPokemon(species)} />
      </PokemonSearch>
      <div className="two-fields">
        <Field label="Nickname" placeholder="Give it a name" maxLength={LIMITS.nickname} value={nickname} onValue={setNickname} />
        <LevelField value={level} onValue={setLevel} />
      </div>
      {!staysShiny && <Switch label="Shiny" checked={shiny} onChecked={setShiny} />}
      <RuleNotes broken={broken} />
      <button type="button" className="list-row list-row-danger" onClick={() => setRemoving(true)}>
        <Icon name="trash" /> Remove this catch
      </button>
    </Sheet>
  );
}
