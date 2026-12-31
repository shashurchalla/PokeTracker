import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { PlaceArt } from '../art/PlaceArt';
import { Button, ButtonLink } from '../components/Button';
import { Icon, ShapeIcon, TypeIcon } from '../components/icons';
import type { PokemonType } from '../components/icons';
import { TypeTags, typeColors } from '../components/pieces';
import { Sheet } from '../components/Sheet';
import { store } from '../data/store';
import type { AttemptDetails, Encounter } from '../data/store';
import { useMedia } from '../data/useMedia';
import type { Stop } from '../game/games';
import { nameOf, pokedexNo } from '../game/pokemon';
import { badgeGyms, beatenIn, isAlive, isCatch, isLeague, leaderOf, nextGym, shownAt, stopName } from '../game/progress';
import type { Gym } from '../game/progress';
import { atlasesFor } from '../map/atlas';
import { RouteMap } from '../map/RouteMap';
import type { StopName } from '../map/RouteMap';
import { Link, navigate, useAddress } from '../router';
import { CapPill, Layout } from './Layout';
import { MapLayers, useMapLayers } from './MapLayers';
import { AlsoHere, Art, callName, DeathSheet, GymSheet, Hero, levelText, monOf, useBeatGym, useHere, useLogMore } from './parts';
import { EveryoneAt, playerColors, useOthersAt } from './players';
import { spotOf, useRun } from './RunContext';
import './MapPage.css';

interface CardLook {
  title: string;
  lost?: boolean;
  text: ReactNode;
  art: ReactNode;
  type?: PokemonType;
  kind: 'caught' | 'gone' | 'open' | 'gym' | 'beaten';
}

function lookOfStop(stop: Stop, here: Encounter[], attempt: AttemptDetails, beaten: ReadonlySet<string>, readOnly: boolean, linked: boolean): CardLook {
  if (stop.kind === 'gym') {
    const won = beaten.has(stop.id);
    return {
      title: leaderOf(stop),
      text: won ? `Beaten, cap was ${stop.cap}` : `Level cap ${stop.cap}`,
      art: <ShapeIcon name={isLeague(stop) ? 'trophy' : 'nut'} size={34} />,
      kind: won ? 'beaten' : 'gym',
    };
  }
  const { main, more: others } = shownAt(here, stop.id);
  if (!main) return { title: 'No encounter', text: readOnly ? (attempt.attempt.ended_at ? 'Nothing logged' : 'Not logged yet') : 'Select to log', art: readOnly ? null : <Icon name="plus" size={30} />, kind: 'open' };
  const more = others > 0 && <span className="stop-more"> and {others} more</span>;
  if (!isCatch(main)) return { title: 'Missed', text: <>{linked ? 'Lost for everyone' : 'Nothing caught'}{more}</>, art: <Icon name="close" size={30} />, kind: 'gone' };
  if (isAlive(main)) {
    const mon = monOf(main);
    return { title: callName(main), text: <>{<TypeTags mon={mon} small />}{more}</>, art: <Art mon={mon} size={64} />, type: mon?.types[0], kind: 'caught' };
  }
  if (main.state === 'released') {
    return { title: callName(main), lost: true, text: <>{`${nameOf(main.species)}, released`}{more}</>, art: <Icon name="close" size={30} />, kind: 'gone' };
  }
  const foe = attempt.deaths.find((d) => d.id === main.death_id)?.foe;
  return {
    title: callName(main),
    lost: true,
    text: <>{`${nameOf(main.species)}, lost${foe ? ` to ${foe}` : main.level ? ` at level ${main.level}` : ''}`}{more}</>,
    art: <Icon name="close" size={30} />,
    kind: 'gone',
  };
}

export function MapPage({ attempt: past }: { attempt?: AttemptDetails }) {
  const { run, open, game, maps, spot: openSpot, base, canEdit, me, viewing, players, together, linked, who, everyone } = useRun();
  const attempt = past ?? open;
  const isPast = past !== undefined;
  const readOnly = isPast || !canEdit;
  const spot = isPast ? spotOf(attempt) : openSpot;
  const positions = everyone.find((a) => a.attempt.id === attempt.attempt.id)?.positions ?? [];
  const beaten = beatenIn(attempt);
  const wide = useMedia('(min-width: 1200px)');
  const { query } = useAddress();
  const indexOf = (id: string | null) => game.stops.findIndex((s) => s.id === id);
  const here = indexOf(spot);
  const [picked, setPickedStop] = useState(() => Math.max(0, [indexOf(query.get('at')), here].find((i) => i >= 0) ?? 0));
  const [gym, setGym] = useState<Gym | null>(null);
  const [missed, setMissed] = useState<Encounter | null>(null);
  const gyms = useBeatGym();
  const layers = useMapLayers();
  const [choosing, setChoosing] = useState(false);

  // A game can have more than one map. Stops are counted through the whole game here, and along its own map on each.
  const atlases = useMemo(() => atlasesFor(game, maps), [game, maps]);
  const mapWith = (index: number) => Math.max(0, atlases.findIndex((a) => a.stops.some((s) => s.index === index)));
  const [mapNo, setMapNo] = useState(() => mapWith(picked));
  const atlas = atlases[mapNo] ?? atlases[0]!;
  const onMap = (index: number) => atlas.stops.findIndex((s) => s.index === index);
  const setPicked = (index: number) => {
    setPickedStop(index);
    setMapNo(mapWith(index));
  };
  // They moved on, so the map goes along.
  const wasHere = useRef(here);
  useEffect(() => {
    if (here === wasHere.current) return;
    wasHere.current = here;
    if (here >= 0) setMapNo(mapWith(here));
  });

  const standing = (stop: Stop) => players.filter((p) => positions.some((x) => x.user_id === p.id && x.location_id === stop.id));
  const nowHere = (id: string) => `${who(id)} ${who(id) === 'You' ? 'are' : 'is'} here`;
  const looks = game.stops.map((stop) => {
    const all = attempt.encounters.filter((e) => e.location_id === stop.id);
    return { stop, here: all, look: lookOfStop(stop, all, attempt, beaten, readOnly, linked) };
  });
  const badges = badgeGyms(game);
  const names = atlas.stops.map(({ index }): StopName => {
    const { stop, look } = looks[index]!;
    const gym = badges.findIndex((g) => g.id === stop.id);
    return {
      title: look.title,
      lost: look.lost,
      icon: look.type ? <TypeIcon type={look.type} size={15} /> : look.kind === 'gone' ? <Icon name="close" size={15} /> : undefined,
      gym: gym < 0 ? undefined : gym + 1,
      beaten: look.kind === 'beaten',
      who: standing(stop).map((p) => nowHere(p.id)).join(', '),
    };
  });
  // Whoever is being looked at leads. Someone who hasn't said where they are is at the start.
  const crew = [viewing, ...players.filter((p) => p.id !== viewing.id)].flatMap((p) => {
    const at = indexOf(positions.find((x) => x.user_id === p.id)?.location_id ?? null);
    const lead = p.id === viewing.id;
    const stop = at < 0 && !lead ? -1 : onMap(Math.max(0, at));
    return stop < 0 ? [] : [{ id: p.id, stop, tag: Math.max(0, players.findIndex((x) => x.id === p.id)), lead }];
  });
  const next = isPast ? null : nextGym(game, beaten);
  const openMap = (map: number) => {
    // Something on the map that opens is picked, so what's said beside it fits.
    const stops = atlases[map]!.stops;
    const best = stops.find((s) => s.index === here) ?? stops.filter((s) => s.index <= here).at(-1) ?? stops[0];
    if (best) setPickedStop(best.index);
    setMapNo(map);
  };

  const card = ({ stop, here: all, look }: (typeof looks)[number], index: number) => {
    const { main } = shownAt(all, stop.id);
    const classes = `stop stop-${look.kind}${index === here ? ' stop-spot' : ''}${index === picked ? ' stop-picked' : ''}`;
    const inside = (
      <>
        <span className="stop-art">{look.art}</span>
        <span className="stop-text">
          <span className="stop-place">{stop.name}</span>
          <strong className={look.lost ? 'stop-lost' : undefined}>
            {look.title}
            {look.lost && <span className="hidden-text"> (lost)</span>}
          </strong>
          <span className="stop-info">{look.text}</span>
        </span>
      </>
    );
    const style = typeColors(look.type);
    let control: ReactNode;
    if (main && isCatch(main)) {
      control = (
        <Link
          to={`${base}/pokemon/${main.id}`}
          className={classes}
          style={style}
          onClick={(event) => {
            if (!wide || event.metaKey || event.ctrlKey) return;
            event.preventDefault();
            setPicked(index);
          }}
        >
          {inside}
        </Link>
      );
    } else if (readOnly) {
      control = (
        <div className={classes} style={style}>
          {inside}
        </div>
      );
    } else if (stop.kind === 'gym' || main) {
      control = (
        <button type="button" className={classes} style={style} onClick={() => (main ? setMissed(main) : setGym(stop as Gym))}>
          {inside}
        </button>
      );
    } else {
      control = (
        <Link to={`${base}/log/${stop.id}`} className={classes} style={style}>
          {inside}
        </Link>
      );
    }
    const there = standing(stop);
    return (
      <li key={stop.id} className={[index <= here && 'done', index === here && 'now', stop.kind === 'gym' && 'square'].filter(Boolean).join(' ') || undefined}>
        <span className="stop-dot" aria-hidden="true" />
        {index < game.stops.length - 1 && <span className={index < here ? 'stop-line stop-line-done' : 'stop-line'} aria-hidden="true" />}
        {control}
        {there.length > 0 && (
          <span className="stop-tags">
            {there.map((p) => (
              <span key={p.id} className="stop-you" style={playerColors(players, p.id)}>
                {who(p.id)}
                <span className="hidden-text"> {who(p.id) === 'You' ? 'are' : 'is'} here</span>
              </span>
            ))}
          </span>
        )}
      </li>
    );
  };
  const list = (
    <ol className={together ? 'route route-together' : 'route'}>
      {looks.map(card)}
    </ol>
  );

  const at = looks[picked];
  const main = at && shownAt(at.here, at.stop.id).main;
  const actions = at && (
    <StopActions
      stop={at.stop}
      main={main}
      here={picked === here}
      readOnly={readOnly}
      onGym={() => setGym(at.stop as Gym)}
      onMissed={() => main && setMissed(main)}
    />
  );
  return (
    <Layout
      title={isPast ? `Attempt ${attempt.attempt.number}` : canEdit || me === null ? run.name : `${viewing.display_name}'s tracker`}
      sub={isPast ? `${run.name}, looking back` : me === null ? `${run.game_name}, view only` : !canEdit ? `${run.name}, view only` : `${run.game_name.replace(/^Pokémon /, '')} ${run.play_style}, attempt ${attempt.attempt.number}`}
      section={isPast ? 'attempts' : 'map'}
      back={isPast ? `${base}/attempts` : undefined}
      menu={!readOnly}
      mapped
      pill={isPast ? <span>{attempt.attempt.end_note ?? 'This attempt is over. Nothing here can be changed.'}</span> : <CapPill />}
      aside={
        wide && at ? (
          <>
            <div className="stop-details" key={at.stop.id}>
              {main && isCatch(main) ? (
                <Picked encounter={main} attempt={attempt} readOnly={readOnly} />
              ) : (
                <>
                  <span className="tube stop-tube">
                    <PlaceArt place={atlases[mapWith(picked)]!.stops.find((s) => s.index === picked)!.mark.place} tinted />
                  </span>
                  <div>
                    <h2 className="picked-name">{at.look.title}</h2>
                    <span className="muted">{at.stop.name}</span>
                  </div>
                  <p className="picked-status">{SAID[at.look.kind](readOnly, at.look.text)}</p>
                  {actions}
                </>
              )}
            </div>
            <h2>All stops</h2>
            {list}
          </>
        ) : undefined
      }
    >
      <RouteMap
        of={`${attempt.attempt.id} ${viewing.id}`}
        run={canEdit && !isPast ? run.id : null}
        atlas={atlas}
        names={names}
        crew={crew}
        here={onMap(here)}
        gone={atlas.stops.filter((s) => s.index <= here).length - 1}
        picked={onMap(picked)}
        next={next ? onMap(indexOf(next.id)) : -1}
        off={layers.off}
        onPick={(stop) => setPicked(atlas.stops[stop]!.index)}
        onLayers={() => setChoosing(true)}
      >
        {atlases.length > 1 ? (
          <div className="map-tabs map-controls" role="group" aria-label="Regions">
            {atlases.map(({ name }, i) => (
              <button key={name} type="button" aria-pressed={name === atlas.name} onClick={() => openMap(i)}>
                {name}
              </button>
            ))}
          </div>
        ) : (
          atlas.drawn && <p className="map-region">{atlas.name}</p>
        )}
      </RouteMap>
      {choosing && <MapLayers layers={layers} onClose={() => setChoosing(false)} />}
      {game.stops.length === 0 && <p className="dashed">This game has no stops.</p>}
      {!wide && at && (
        <section className="map-picked" aria-label="Picked stop">
          <p>
            <span className="stop-place">{at.stop.name}</span>
            <strong className={at.look.lost ? 'stop-lost' : undefined}>{at.look.title}</strong>
          </p>
          {actions}
        </section>
      )}
      {!wide && looks.length > 0 && list}
      {gym && <GymSheet gym={gym} beaten={beaten.has(gym.id)} onClose={() => setGym(null)} beat={gyms.beat} unbeat={gyms.unbeat} />}
      {gyms.offer}
      {missed && <MissedSheet encounter={missed} onClose={() => setMissed(null)} />}
    </Layout>
  );
}

const SAID: Record<CardLook['kind'], (readOnly: boolean, text: ReactNode) => ReactNode> = {
  open: (readOnly) => (readOnly ? 'Nothing is logged here.' : 'Nothing is logged here yet.'),
  gone: () => 'Marked as a null encounter.',
  gym: (_, text) => text,
  beaten: (_, text) => text,
  caught: () => null,
};

/** What can be done at the stop that's picked. */
function StopActions({ stop, main, here, readOnly, onGym, onMissed }: { stop: Stop; main: Encounter | undefined; here: boolean; readOnly: boolean; onGym: () => void; onMissed: () => void }) {
  const { base } = useRun();
  const moveHere = useHere();
  const caught = main && isCatch(main);
  if (readOnly && !caught) return null;
  return (
    <div className="button-row">
      {caught ? (
        <ButtonLink to={`${base}/pokemon/${main.id}`} small>
          Open entry
        </ButtonLink>
      ) : main ? (
        <Button small onClick={onMissed}>
          Undo or log more
        </Button>
      ) : stop.kind === 'gym' ? (
        <Button small onClick={onGym}>
          Open gym
        </Button>
      ) : (
        <ButtonLink to={`${base}/log/${stop.id}`} small>
          Log encounter
        </ButtonLink>
      )}
      {!readOnly && !here && (
        <Button kind="outline" small onClick={() => void moveHere(stop.id)}>
          I'm here now
        </Button>
      )}
    </div>
  );
}

function MissedSheet({ encounter, onClose }: { encounter: Encounter; onClose: () => void }) {
  const { game, act, base, linked } = useRun();
  const here = useHere();
  const freed = useOthersAt(encounter).filter((e) => e.released_by === encounter.id);
  const logMore = useLogMore(encounter.location_id);
  const place = stopName(game, encounter.location_id);
  return (
    <Sheet title={place} onClose={onClose}>
      <p>You marked this as a null encounter. Nothing was caught here.{linked && freed.length > 0 && ' Your friends’ linked catches were released. Undoing it brings them back to their boxes.'}</p>
      <div>
        <button
          type="button"
          className="list-row"
          onClick={() => {
            void act(() => store.undoMiss(encounter.id));
            onClose();
          }}
        >
          <Icon name="history" /> Undo the null encounter
        </button>
        {logMore && (
          <button type="button" className="list-row" onClick={() => navigate(`${base}/log/${encounter.location_id}`)}>
            <Icon name="plus" /> {logMore}
          </button>
        )}
        <button
          type="button"
          className="list-row"
          onClick={() => {
            void here(encounter.location_id);
            onClose();
          }}
        >
          <Icon name="here" /> I'm here now
        </button>
      </div>
    </Sheet>
  );
}

const STATUS = { team: 'On the team.', box: 'In the box.', lost: 'In the graveyard.', released: 'Released.', missed: 'Missed.' };

function Picked({ encounter, attempt, readOnly }: { encounter: Encounter; attempt: AttemptDetails; readOnly: boolean }) {
  const { game, base, canEdit, linked, spot } = useRun();
  const here = useHere();
  const [death, setDeath] = useState(false);
  const mon = monOf(encounter);
  const alive = isAlive(encounter);
  return (
    <>
      <Hero mon={mon} lost={!alive} />
      <div>
        <h2 className="picked-name">{callName(encounter)}</h2>
        <span className="muted">
          {nameOf(encounter.species)}
          {mon && `, ${pokedexNo(mon)}`}
          {levelText(encounter.level)}
        </span>
      </div>
      <TypeTags mon={mon} />
      <p className="picked-status">
        {canEdit && alive ? (encounter.state === 'team' ? 'On your team.' : 'In your box.') : STATUS[encounter.state]}{linked && alive && !encounter.is_extra && ' If one linked Pokémon faints, all of them are lost.'} Met at {stopName(game, encounter.location_id)}.
      </p>
      <ButtonLink to={`${base}/pokemon/${encounter.id}`} kind="quiet">
        Open entry
      </ButtonLink>
      <EveryoneAt encounter={encounter} />
      <AlsoHere encounter={encounter} attempt={attempt} readOnly={readOnly} />
      {!readOnly && (
        <div className="tracker-bar">
          <div className="button-row">
            {alive && <Button onClick={() => setDeath(true)}>Record a death</Button>}
            {spot !== encounter.location_id && (
              <Button kind="outline" onClick={() => void here(encounter.location_id)}>
                I'm here now
              </Button>
            )}
          </div>
        </div>
      )}
      {death && <DeathSheet encounter={encounter} onClose={() => setDeath(false)} />}
    </>
  );
}

