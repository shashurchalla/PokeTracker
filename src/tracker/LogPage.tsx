import { useState } from 'react';
import { Button, ButtonLink } from '../components/Button';
import { Field } from '../components/Field';
import { Icon } from '../components/icons';
import { PillGroup } from '../components/PillGroup';
import { Switch } from '../components/Switch';
import { LIMITS, secondCatch, store } from '../data/store';
import type { LivingState } from '../data/store';
import type { Stop } from '../game/games';
import { pokedexNo } from '../game/pokemon';
import type { Pokemon } from '../game/pokemon';
import { isAlive } from '../game/progress';
import { brokenRules } from '../game/rules';
import { navigate } from '../router';
import { TypeTags } from '../components/pieces';
import { Layout } from './Layout';
import { callName, Hero, LevelField, noteBreaks, PickedCard, PokemonSearch, readLevel, RuleNotes } from './parts';
import { PlayerTag, useOthersAt } from './players';
import { useRun } from './RunContext';
import './LogPage.css';

const PLACES: { value: LivingState; label: string }[] = [
  { value: 'team', label: 'Team' },
  { value: 'box', label: 'Box' },
];

export function LogPage({ stop }: { stop: Stop }) {
  const { open, rules, next, game, spot, act, base, me, together, linked, who } = useRun();
  const others = useOthersAt({ attempt_id: open.attempt.id, location_id: stop.id, user_id: me! });
  const [here] = useState(() => open.encounters.filter((e) => e.location_id === stop.id));
  const isExtra = here.length > 0;
  const allowed = secondCatch(rules, here);
  const [teamFull] = useState(() => open.encounters.filter((e) => e.state === 'team').length >= LIMITS.teamSize);
  const [mon, setMon] = useState<Pokemon>();
  const [nickname, setNickname] = useState('');
  const [level, setLevel] = useState('');
  const [place, setPlace] = useState<LivingState>(teamFull ? 'box' : 'team');
  const [shiny, setShiny] = useState(allowed === 'shiny');
  const [isNull, setNull] = useState(false);
  const [moveSpot, setMoveSpot] = useState(() => {
    const order = game.stops.map((s) => s.id);
    return stop.id !== spot && (spot === null || order.indexOf(stop.id) > order.indexOf(spot));
  });
  const [busy, setBusy] = useState(false);
  const back = `${base}?at=${stop.id}`;
  // What logging here does to a link, or what already happened to it.
  const releases = linked && !isExtra ? others.filter(isAlive) : [];
  const missedBy = linked && !isExtra ? others.find((e) => e.state === 'missed') : undefined;
  const lostWith = linked && !isExtra && !missedBy ? others.find((e) => e.state === 'lost' && e.death_id !== null) : undefined;
  const typed = readLevel(level);
  const broken = mon
    ? brokenRules(
        { location_id: stop.id, species: mon.id, nickname, level: typed.level, is_shiny: shiny, is_extra: isExtra },
        open.encounters,
        rules,
        next?.cap ?? null,
      )
    : [];

  const save = async () => {
    setBusy(true);
    const attempt_id = open.attempt.id;
    const done = await act(async () => {
      if (isNull) await store.recordMiss(attempt_id, stop.id);
      else {
        await store.addEncounter({
          attempt_id,
          location_id: stop.id,
          species: mon!.id,
          nickname: nickname.trim() || null,
          level: typed.level,
          is_shiny: shiny,
          is_extra: isExtra,
          state: place,
        });
        if (together) await noteBreaks(broken.map((b) => b.key), { attempt_id, offender_id: me!, location_id: stop.id });
      }
      if (moveSpot) await store.setPosition(attempt_id, stop.id);
    });
    setBusy(false);
    if (done) navigate(back, { replace: true });
  };

  if (allowed === 'none') {
    return (
      <Layout title={stop.name} sub="Log an encounter" section="map" back={back}>
        <div className="note">
          <p>You already had your encounter at {stop.name}, and "First encounter" allows one for each location.</p>
          <ButtonLink to={back} kind="outline">
            Back to the map
          </ButtonLink>
        </div>
      </Layout>
    );
  }
  return (
    <Layout
      title={stop.name}
      sub={isExtra ? allowed === 'shiny' ? 'Log a shiny' : 'Log another Pokémon' : 'Log an encounter'}
      section="map"
      back={back}
      gray={isNull}
      bar
      aside={
        <>
          <div className="wide-only">
            <Hero mon={mon} />
            <h2 className="log-name">{mon ? mon.name : 'No Pokémon yet'}</h2>
            <p className="muted">{mon ? pokedexNo(mon) : 'Search to pick one'}</p>
            <TypeTags mon={mon} />
          </div>
          <fieldset className="log-fields" disabled={isNull}>
            <div className="two-fields">
              <Field label="Nickname" placeholder="Give it a name" maxLength={LIMITS.nickname} value={nickname} onValue={setNickname} />
              <LevelField value={level} onValue={setLevel} />
            </div>
            <div className="log-row">
              {teamFull ? (
                <p className="muted">Your team is full, so this goes to your box.</p>
              ) : (
                <PillGroup label="Put it in" options={PLACES} value={place} onValue={setPlace} />
              )}
              {allowed !== 'shiny' && (
                <div className="log-shiny">
                  <Switch label="Shiny" checked={shiny} onChecked={setShiny} />
                </div>
              )}
            </div>
            {allowed === 'shiny' && (
              <p className="log-only-shiny">
                <Icon name="sparkle" /> You already had your encounter here, so only a shiny can be added.
              </p>
            )}
            {stop.id !== spot && <Switch label="Move my spot here" checked={moveSpot} onChecked={setMoveSpot} />}
            {(missedBy ?? lostWith) && (
              <p className="warning">
                <Icon name="link" />
                <span>{missedBy ? `${who(missedBy.user_id)} missed the encounter here, so this catch will be released.` : 'This link was already lost, so this catch goes to the graveyard.'}</span>
              </p>
            )}
            <RuleNotes broken={isNull ? [] : broken} />
          </fieldset>
          <div className="tracker-bar">
            {!mon && !isNull && <p>{isExtra ? 'Pick a Pokémon.' : 'Pick a Pokémon, or mark it as a null encounter.'}</p>}
            <div className="button-row">
              {!isExtra && (
                <Button kind={isNull ? 'picked' : 'outline'} aria-pressed={isNull} onClick={() => setNull(!isNull)}>
                  Null encounter
                </Button>
              )}
              <Button disabled={busy || (!isNull && (!mon || typed.error !== undefined))} onClick={() => void save()}>
                {isNull ? 'Save' : 'Save catch'}
              </Button>
            </div>
          </div>
        </>
      }
    >
      <fieldset className="log-fields" disabled={isNull}>
        <PokemonSearch onPick={setMon}>
          <div className="not-wide">
            <PickedCard mon={mon} />
          </div>
          <p className="dashed wide-only log-empty">{mon ? `${mon.name} is picked. Type a name to change it.` : 'Type a name to find the Pokémon you caught.'}</p>
        </PokemonSearch>
      </fieldset>
      <div className="null-note" role="status">
        {isNull && (
          <div>
            <span>
              <Icon name="close" size={28} />
            </span>
            <h2>Null encounter</h2>
            <p>Nothing was caught at {stop.name}.</p>
            {linked && <p>{releases.length > 0 ? 'These linked catches will be released:' : 'Nobody can keep a catch here in this attempt.'}</p>}
            {releases.map((e) => (
              <p key={e.id} className="null-friend">
                <PlayerTag id={e.user_id} /> {callName(e)}
              </p>
            ))}
            <p className="muted">Select "Null encounter" again to undo.</p>
          </div>
        )}
      </div>
    </Layout>
  );
}
