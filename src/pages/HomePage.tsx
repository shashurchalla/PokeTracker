import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FocusEvent, MouseEvent, PointerEvent } from 'react';
import type { Place } from '../art/places';
import { Button, ButtonLink } from '../components/Button';
import { Cartridge } from '../components/Cartridge';
import { Field, SelectField } from '../components/Field';
import { Handheld } from '../components/Handheld';
import { Icon } from '../components/icons';
import { Avatar, Failed, Thumbnail, Waiting } from '../components/pieces';
import { PillGroup } from '../components/PillGroup';
import { Pointer } from '../components/Pointer';
import { RunMenu } from '../components/RunMenu';
import { SearchTags } from '../components/SearchTags';
import { Title } from '../components/Title';
import { InvitesSheet } from '../components/Together';
import { useCarry } from '../components/useCarry';
import { useSlot } from '../components/useSlot';
import { useWhenBack } from '../data/useWhenBack';
import { BringOver } from '../components/BringOver';
import { hasServer, store } from '../data/store';
import type { PlayStyle, RunSummary, SortBy } from '../data/store';
import { messageOf } from '../data/useAction';
import { useLoad } from '../data/useLoad';
import { useMedia } from '../data/useMedia';
import { loadGameOf, regionOfRun } from '../game/games';
import type { Game } from '../game/games';
import { RUN_TAGS, searchRuns } from '../game/search';
import { landmarkOf } from '../game/landmarks';
import { badgeGyms, countBadges, plural, routeDone, stopName } from '../game/progress';
import { nextOnShelf } from '../game/shelf';
import type { Way } from '../game/shelf';
import { diveIn, emerge } from '../map/dive';
import { Link, navigate } from '../router';
import { prepareRun } from '../tracker/RunContext';
import './HomePage.css';

const STYLES: { value: PlayStyle | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'normal', label: 'Normal' },
  { value: 'nuzlocke', label: 'Nuzlocke' },
  ...(hasServer ? [{ value: 'linklock', label: 'Linklock' } as const] : []),
  { value: 'custom', label: 'Custom' },
];
const SORTS: { value: SortBy; label: string }[] = [
  { value: 'recent', label: 'Most recent' },
  { value: 'name', label: 'A to Z' },
  { value: 'own', label: 'My order' },
];

const runAddress = (id: string) => `/run/${id}`;

interface Card extends RunSummary {
  place: string;
  landmark: Place;
  badgeCount?: string;
  /** How far along the route it is, from 0 to 1. Missing when its game won't load. */
  done?: number;
}

async function loadHome() {
  const [profile, preferences, runs] = await Promise.all([store.getProfile(), store.getPreferences(), store.listRuns()]);
  const cards = await Promise.all(
    runs.map(async (summary): Promise<Card> => {
      // A game that won't load shouldn't hide the run, so it can still be renamed or deleted.
      const game: Game | null = await loadGameOf(summary.run).catch(() => null);
      const over = summary.run.finished_at !== null;
      if (!game) return { ...summary, place: "This run's game couldn't be loaded", landmark: landmarkOf(undefined, over) };
      const beaten = new Set(summary.badges);
      const at = summary.position?.location_id ?? null;
      return {
        ...summary,
        place: over ? 'Champion' : at ? stopName(game, at) : 'Just started',
        landmark: landmarkOf(at ? (game.stops.find((stop) => stop.id === at) ?? game.stops[0]) : undefined, over, regionOfRun(summary.run)),
        badgeCount: `${countBadges(game, beaten)} of ${plural(badgeGyms(game).length, 'badge')}`,
        done: routeDone(game, at, beaten, over),
      };
    }),
  );
  return { profile, preferences, cards };
}

function arrange(cards: Card[], sort: SortBy): Card[] {
  if (sort === 'name') return [...cards].sort((a, b) => a.run.name.localeCompare(b.run.name));
  if (sort === 'own') return [...cards].sort((a, b) => a.member.sort_order - b.member.sort_order);
  return cards;
}

export function HomePage() {
  const home = useLoad(loadHome);
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [style, setStyle] = useState<PlayStyle | 'all'>('all');
  const [sort, setSort] = useState<SortBy | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const data = home.data;
  const invites = useLoad(useCallback(() => store.listInvites(), []));
  const [reading, setReading] = useState(false);
  const lookAgain = useCallback(() => {
    home.reload();
    invites.reload();
  }, [home.reload, invites.reload]);
  useEffect(() => store.watchInvites(invites.reload), [invites.reload]);
  useWhenBack(lookAgain, hasServer);
  const waiting = invites.data?.length ?? 0;
  // A card in the player's hand keeps its new place, even if the list loads again meanwhile.
  const isHeld = useRef<() => boolean>(() => false);
  useEffect(() => {
    if (!isHeld.current()) setOrder(null);
  }, [data]);

  const sortBy = sort ?? data?.preferences.sort ?? 'recent';
  const all = data ? arrange(data.cards, sortBy) : [];
  const ordered = order && sortBy === 'own' ? order.flatMap((id) => all.find((c) => c.run.id === id) ?? []) : all;
  const typed = search.trim();
  const shown = searchRuns(ordered, search).filter(({ run }) => style === 'all' || run.play_style === style);
  const canMove = sortBy === 'own' && typed === '' && style === 'all' && shown.length > 1;

  const saveOrder = useCallback(
    async (ids: string[]) => {
      try {
        await store.setRunOrder(ids);
      } catch (error) {
        setProblem(messageOf(error));
      }
      home.reload();
    },
    [home.reload],
  );
  const ids = shown.map((c) => c.run.id);
  const move = (id: string, by: -1 | 1) => {
    const from = ids.indexOf(id);
    const to = from + by;
    if (to < 0 || to >= ids.length) return;
    const next = ids.filter((x) => x !== id);
    next.splice(to, 0, id);
    setOrder(next);
    setSaid(`Moved to ${to + 1} of ${ids.length}`);
    void saveOrder(next);
  };

  const carrying = useCarry(ids, setOrder, (next) => void saveOrder(next));
  isHeld.current = carrying.isHeld;

  const changeSort = (next: SortBy) => {
    setSort(next);
    store.updatePreferences({ sort: next }).catch((error: unknown) => setProblem(messageOf(error)));
  };
  /** The bay the mouse or the keyboard is on. Without one, the selector is at the run that's picked. */
  const [pointed, setPointed] = useState<string | null>(null);
  const wide = useMedia('(min-width: 900px)');
  const open = useCallback((id: string) => void diveIn(id, () => navigate(runAddress(id)), () => prepareRun(id)), []);
  const slotted = useSlot(data ? data.cards.map((c) => c.run.id) : null, open);
  // Coming back out of a run, once there's a handheld to come out of.
  const ready = home.status === 'failed' || slotted.loaded !== null || data?.cards.length === 0;
  useLayoutEffect(() => {
    if (ready) void emerge();
  }, [ready]);
  const byId = (id: string | null) => data?.cards.find((c) => c.run.id === id);
  const pick = (card: Card | undefined, thenOpen: boolean) => {
    if (!card) return;
    setSaid(`${card.run.name}. ${card.place}.`);
    void slotted.pick(card.run.id, thenOpen);
  };
  const step = (way: Way) => {
    const bays = [...(carrying.list.current?.querySelectorAll<HTMLElement>('[data-run]') ?? [])];
    const columns = bays.filter((bay) => bay.offsetTop === bays[0]!.offsetTop).length;
    setPointed(null);
    const next = shown[nextOnShelf(ids.indexOf(slotted.picked ?? ''), way, columns, ids.length)];
    if (next?.run.id !== slotted.picked) pick(next, false);
  };
  const press = (event: MouseEvent, card: Card) => {
    // Opening a run in a new tab is the browser's business.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    pick(card, true);
  };
  const loaded = byId(slotted.loaded);
  const seen = byId(slotted.shown);
  const menuCard = data?.cards.find((c) => c.run.id === menuFor);

  const find = (
    <div className="home-search">
      <Field
        label="Search your games"
        hideLabel
        type="search"
        icon="search"
        placeholder={wide ? 'Name, game or style' : 'Search name, game or style'}
        value={search}
        onValue={setSearch}
        onFocus={() => setSearching(true)}
      />
    </div>
  );
  const top = (
    <header className="home-top">
      <Title>Your games</Title>
      {wide && find}
      {hasServer && (
        <button
          type="button"
          className="icon-button home-bell"
          aria-label={waiting === 0 ? 'Notifications' : `Notifications, ${plural(waiting, 'invite')} waiting`}
          onClick={() => {
            invites.reload();
            setReading(true);
          }}
        >
          <Icon name="bell" size={24} />
          {waiting > 0 && <span className="home-dot" />}
        </button>
      )}
      <Link to="/settings" className="home-profile" aria-label="Settings">
        {data ? <Avatar profile={data.profile} size={44} /> : <Icon name="sliders" size={26} />}
      </Link>
    </header>
  );

  return (
    <div className="page home">
      {!wide && top}
      <div className="home-air" ref={slotted.air} aria-hidden="true" inert />
      <Handheld
        slot={slotted.slot}
        body={slotted.body}
        off={data?.cards.length === 0}
        run={seen && { id: seen.run.id, name: seen.run.name, place: seen.place, badges: seen.badgeCount, landmark: seen.landmark, done: seen.done, players: seen.players }}
        onStep={step}
        onSelect={() => slotted.picked && open(slotted.picked)}
      >
        {loaded && (
          <Cartridge
            key={loaded.run.id}
            name={loaded.run.name}
            gameName={loaded.run.game_name}
            style={loaded.run.play_style}
            color={loaded.member.cartridge}
            picture={<Thumbnail thumbnail={loaded.run.thumbnail} region={regionOfRun(loaded.run)} of={loaded.run.id} still />}
            finished={loaded.run.finished_at !== null}
            players={loaded.players}
          />
        )}
      </Handheld>
      <main className="home-rack" aria-busy={home.status === 'waiting'}>
        {wide ? top : find}
        {data && data.cards.length > 0 && searching && <SearchTags tags={RUN_TAGS} value={search} onValue={setSearch} />}
        {data && data.cards.length > 0 && (
          <div className="home-filters">
            {wide ? (
              <PillGroup label="Play style" options={STYLES} value={style} onValue={setStyle} />
            ) : (
              <div className="home-select">
                <SelectField
                  label="Play style"
                  hideLabel
                  value={style}
                  options={STYLES.map((s) => (s.value === 'all' ? { ...s, label: 'All styles' } : s))}
                  onValue={setStyle}
                />
              </div>
            )}
            <div className="home-select">
              <SelectField label="Sort by" hideLabel value={sortBy} options={SORTS} onValue={changeSort} />
            </div>
          </div>
        )}
        {problem && (
          <p className="warning" role="alert">
            <Icon name="alert" /> {problem}
          </p>
        )}
        {hasServer && <BringOver onDone={home.reload} />}
        {!data && home.status === 'waiting' && <Waiting what="your games" />}
        {home.status === 'failed' && <Failed title="Your games didn't load" message={home.message} onRetry={home.retry} />}
        {data && data.cards.length === 0 && (
          <div className="note">
            <h2>No games yet</h2>
            <p>Start your first run and it will show up here. {hasServer ? 'Everything is saved in your account.' : 'Everything is saved on this device.'}</p>
          </div>
        )}
        {data && data.cards.length > 0 && shown.length === 0 && (
          <div className="note">
            <p>No games match. Clear the search or pick another play style.</p>
            <Button
              kind="outline"
              onClick={() => {
                setSearch('');
                setStyle('all');
              }}
            >
              Show all games
            </Button>
          </div>
        )}
        <div className="home-shelf">
          <Pointer list={carrying.list} at={pointed && ids.includes(pointed) ? pointed : slotted.picked} order={ids} />
          <ul className="home-runs" ref={carrying.list}>
            {shown.map((card) => {
              const { run, place, players, done } = card;
              const inside = slotted.picked === run.id;
              // Its cartridge is in the handheld or in the air, so its bay is empty.
              const out = inside || slotted.flying.includes(run.id);
              const state = [canMove && 'can-carry', inside && 'picked-run', out && 'out'].filter(Boolean).join(' ');
              return (
                <li
                  key={run.id}
                  data-run={run.id}
                  className={state || undefined}
                  onPointerEnter={(event: PointerEvent) => event.pointerType === 'mouse' && setPointed(run.id)}
                  onPointerLeave={() => setPointed(null)}
                  onFocus={(event: FocusEvent) => event.target.matches(':focus-visible') && setPointed(run.id)}
                  onBlur={() => setPointed(null)}
                  onPointerDown={canMove ? (event) => carrying.press(event, run.id) : undefined}
                  // The browser's own way of dragging a link would get in the way.
                  onDragStart={canMove ? (event) => event.preventDefault() : undefined}
                >
                  <Cartridge
                    name={run.name}
                    gameName={run.game_name}
                    style={run.play_style}
                    color={card.member.cartridge}
                    picture={<Thumbnail thumbnail={run.thumbnail} region={regionOfRun(run)} of={run.id} still={out} />}
                    finished={run.finished_at !== null}
                    players={players}
                    place={place}
                    done={done}
                    link={{ to: runAddress(run.id), onClick: (event) => press(event, card), current: inside }}
                    onPicture={
                      canMove && (
                        <button
                          type="button"
                          className="cartridge-button cartridge-handle"
                          aria-label={`Move ${run.name}. Drag, or use the arrow keys.`}
                          onPointerDown={(event) => carrying.start(event, run.id)}
                          onKeyDown={(event) => {
                            const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key] as -1 | 1 | undefined;
                            if (!by) return;
                            event.preventDefault();
                            move(run.id, by);
                          }}
                        >
                          <span>
                            <Icon name="drag" size={18} />
                          </span>
                        </button>
                      )
                    }
                  >
                    {inside && <span className="bay-note">In the handheld</span>}
                    <button type="button" className="cartridge-button" aria-label={`Options for ${run.name}`} onClick={() => setMenuFor(run.id)}>
                      <span>
                        <Icon name="more" size={22} />
                      </span>
                    </button>
                  </Cartridge>
                </li>
              );
            })}
            {data && typed === '' && style === 'all' && (
              <li>
                <Link to="/new" className="home-empty" aria-label="Empty slot. Start a run.">
                  <Icon name="plus" size={28} />
                  Empty slot
                </Link>
              </li>
            )}
          </ul>
        </div>
        <div className="home-new">
          <ButtonLink to="/new" wide>
            Start a new game
          </ButtonLink>
        </div>
        <p className="hidden-text" role="status">
          {said}
        </p>
      </main>
      {reading && (
        <InvitesSheet
          invites={invites.data ?? []}
          onClose={() => setReading(false)}
          onAnswered={(joined) => {
            lookAgain();
            if (joined && waiting <= 1) setReading(false);
          }}
        />
      )}
      {menuCard && (
        <RunMenu
          run={menuCard.run}
          isCreator={menuCard.run.creator_id === menuCard.member.user_id}
          players={menuCard.players}
          color={menuCard.member.cartridge}
          onClose={() => setMenuFor(null)}
          onChanged={home.reload}
          onDeleted={home.reload}
          onMove={canMove ? (by) => move(menuCard.run.id, by) : undefined}
        />
      )}
    </div>
  );
}
