import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Button, ButtonLink } from '../components/Button';
import { Icon, ShapeIcon } from '../components/icons';
import { TypeTags, typeColors } from '../components/pieces';
import { Sheet } from '../components/Sheet';
import { store } from '../data/store';
import type { AttemptDetails, Encounter } from '../data/store';
import { useMedia } from '../data/useMedia';
import type { Stop } from '../game/games';
import { nameOf, pokedexNo } from '../game/pokemon';
import { beatenIn, isAlive, isCatch, isLeague, leaderOf, shownAt, stopName } from '../game/progress';
import type { Gym } from '../game/progress';
import { Link, navigate, useAddress } from '../router';
import { CapPill, Layout } from './Layout';
import { AlsoHere, Art, callName, DeathSheet, GymSheet, Hero, levelText, monOf, useBeatGym, useHere, useLogMore } from './parts';
import { EveryoneAt, playerColors, useOthersAt } from './players';
import { spotOf, useRun } from './RunContext';
import './MapPage.css';

const COLUMNS = 4;

interface CardLook {
  title: string;
  lost?: boolean;
  text: ReactNode;
  art: ReactNode;
  type?: string;
  kind: 'caught' | 'gone' | 'open' | 'gym' | 'beaten';
}

function lookOfStop(stop: Stop, here: Encounter[], attempt: AttemptDetails, beaten: ReadonlySet<string>, readOnly: boolean, linked: boolean): CardLook {
  if (stop.kind === 'gym') {
    const won = beaten.has(stop.id);
    return {
      title: leaderOf(stop),
      text: won ? `Beaten, cap was ${stop.cap}` : `Level cap ${stop.cap}`,
      art: <ShapeIcon name={isLeague(stop) ? 'trophy' : 'nut'} size={52} />,
      kind: won ? 'beaten' : 'gym',
    };
  }
  const { main, more: others } = shownAt(here, stop.id);
  if (!main) return { title: 'No encounter', text: readOnly ? (attempt.attempt.ended_at ? 'Nothing logged' : 'Not logged yet') : 'Select to log', art: readOnly ? null : <Icon name="plus" size={48} />, kind: 'open' };
  const more = others > 0 && <span className="stop-more"> and {others} more</span>;
  if (!isCatch(main)) return { title: 'Missed', text: <>{linked ? 'Lost for everyone' : 'Nothing caught'}{more}</>, art: <Icon name="close" size={48} />, kind: 'gone' };
  if (isAlive(main)) {
    const mon = monOf(main);
    return { title: callName(main), text: <>{<TypeTags mon={mon} small />}{more}</>, art: <Art mon={mon} size={84} />, type: mon?.types[0], kind: 'caught' };
  }
  if (main.state === 'released') {
    return { title: callName(main), lost: true, text: <>{`${nameOf(main.species)}, released`}{more}</>, art: <Icon name="close" size={48} />, kind: 'gone' };
  }
  const foe = attempt.deaths.find((d) => d.id === main.death_id)?.foe;
  return {
    title: callName(main),
    lost: true,
    text: <>{`${nameOf(main.species)}, lost${foe ? ` to ${foe}` : main.level ? ` at level ${main.level}` : ''}`}{more}</>,
    art: <Icon name="close" size={48} />,
    kind: 'gone',
  };
}

export function MapPage({ attempt: past }: { attempt?: AttemptDetails }) {
  const { run, open, game, spot: openSpot, base, canEdit, me, viewing, players, together, linked, who, everyone } = useRun();
  const attempt = past ?? open;
  const isPast = past !== undefined;
  const readOnly = isPast || !canEdit;
  const spot = isPast ? spotOf(attempt) : openSpot;
  const positions = everyone.find((a) => a.attempt.id === attempt.attempt.id)?.positions ?? [];
  const beaten = beatenIn(attempt);
  const wide = useMedia('(min-width: 1200px)');
  const { query } = useAddress();
  const [selected, setSelected] = useState<string | null>(() => {
    const at = query.get('at');
    return (attempt.encounters.filter((e) => e.location_id === at && isCatch(e)).at(-1) ?? attempt.encounters.filter(isAlive).at(-1))?.id ?? null;
  });
  const [gym, setGym] = useState<Gym | null>(null);
  const [missed, setMissed] = useState<Encounter | null>(null);
  const gyms = useBeatGym();
  const spotIndex = game.stops.findIndex((s) => s.id === spot);

  // Start where the player left off.
  const list = useRef<HTMLOListElement>(null);
  const goTo = query.get('at') ?? spot;
  useEffect(() => {
    const index = game.stops.findIndex((s) => s.id === goTo);
    if (index > 1) list.current?.children[index]?.scrollIntoView({ block: 'center' });
  }, []);

  const picked = attempt.encounters.find((e) => e.id === selected && isCatch(e));

  const card = (stop: Stop, index: number) => {
    const here = attempt.encounters.filter((e) => e.location_id === stop.id);
    const look = lookOfStop(stop, here, attempt, beaten, readOnly, linked);
    const standing = players.filter((p) => positions.some((x) => x.user_id === p.id && x.location_id === stop.id));
    const { main } = shownAt(here, stop.id);
    const isSpot = stop.id === spot;
    const classes = `stop stop-${look.kind}${isSpot ? ' stop-spot' : ''}${wide && picked && main?.id === picked.id ? ' stop-picked' : ''}`;
    const inside = (
      <>
        <span className="stop-text">
          <span className="stop-place">{stop.name}</span>
          <strong className={look.lost ? 'stop-lost' : undefined}>
            {look.title}
            {look.lost && <span className="hidden-text"> (lost)</span>}
          </strong>
          <span className="stop-info">{look.text}</span>
        </span>
        <span className="stop-art">{look.art}</span>
      </>
    );
    const style = typeColors(look.type);
    const row = Math.floor(index / COLUMNS);
    const place = { '--row': row + 1, '--column': row % 2 === 0 ? (index % COLUMNS) + 1 : COLUMNS - (index % COLUMNS) } as CSSProperties;
    const turn = index % COLUMNS === COLUMNS - 1 ? 'turn' : 'straight';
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
            setSelected(main.id);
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
    return (
      <li key={stop.id} style={place} className={index <= spotIndex ? 'done' : undefined}>
        <span className="stop-dot" aria-hidden="true" />
        {index < game.stops.length - 1 && (
          <span className={`stop-line stop-line-${turn} stop-line-${row % 2 === 0 ? 'right' : 'left'}${index < spotIndex ? ' stop-line-done' : ''}`} aria-hidden="true" />
        )}
        {control}
        {standing.length > 0 && (
          <span className="stop-tags">
            {standing.map((p) => (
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

  return (
    <Layout
      title={isPast ? `Attempt ${attempt.attempt.number}` : canEdit || me === null ? run.name : `${viewing.display_name}'s tracker`}
      sub={isPast ? `${run.name}, looking back` : me === null ? `${run.game_name}, view only` : !canEdit ? `${run.name}, view only` : `${run.game_name.replace(/^Pokémon /, '')} ${run.play_style}, attempt ${attempt.attempt.number}`}
      section={isPast ? 'attempts' : 'map'}
      back={isPast ? `${base}/attempts` : undefined}
      menu={!readOnly}
      pill={isPast ? <span>{attempt.attempt.end_note ?? 'This attempt is over. Nothing here can be changed.'}</span> : <CapPill />}
      aside={wide ? <Picked encounter={picked} attempt={attempt} readOnly={readOnly} /> : undefined}
    >
      {game.stops.length === 0 && <p className="dashed">This game has no stops.</p>}
      <ol className={together ? 'route route-together' : 'route'} ref={list}>
        {game.stops.map(card)}
      </ol>
      {gym && <GymSheet gym={gym} beaten={beaten.has(gym.id)} onClose={() => setGym(null)} beat={gyms.beat} unbeat={gyms.unbeat} />}
      {gyms.offer}
      {missed && <MissedSheet encounter={missed} onClose={() => setMissed(null)} />}
    </Layout>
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

function Picked({ encounter, attempt, readOnly }: { encounter: Encounter | undefined; attempt: AttemptDetails; readOnly: boolean }) {
  const { game, base, canEdit, linked } = useRun();
  const here = useHere();
  const [death, setDeath] = useState(false);
  if (!encounter) {
    return (
      <>
        <Hero mon={undefined} />
        <h2>No Pokémon yet</h2>
        <p className="muted">{readOnly ? 'Nothing has been caught in this attempt.' : 'Select a stop on the map to log what you catch there.'}</p>
      </>
    );
  }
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
            <Button kind="outline" onClick={() => void here(encounter.location_id)}>
              I'm here now
            </Button>
          </div>
        </div>
      )}
      {death && <DeathSheet encounter={encounter} onClose={() => setDeath(false)} />}
    </>
  );
}

