import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Button, ButtonLink } from '../components/Button';
import { Field, SelectField } from '../components/Field';
import { Icon } from '../components/icons';
import { Avatar, Failed, Thumbnail, Waiting } from '../components/pieces';
import { PillGroup } from '../components/PillGroup';
import { RunCard, runAddress } from '../components/RunCard';
import { RunMenu } from '../components/RunMenu';
import { SearchTags } from '../components/SearchTags';
import { Title } from '../components/Title';
import { InvitesSheet } from '../components/Together';
import { useWhenBack } from '../data/useWhenBack';
import { BringOver } from '../components/BringOver';
import { hasServer, store } from '../data/store';
import type { PlayStyle, RunSummary, SortBy } from '../data/store';
import { messageOf } from '../data/useAction';
import { useLoad } from '../data/useLoad';
import { loadGameOf } from '../game/games';
import type { Game } from '../game/games';
import { RUN_TAGS, searchRuns } from '../game/search';
import { countBadges, plural, stopName } from '../game/progress';
import { Link } from '../router';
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

interface Card extends RunSummary {
  place: string;
}

async function loadHome() {
  const [profile, preferences, runs] = await Promise.all([store.getProfile(), store.getPreferences(), store.listRuns()]);
  const cards = await Promise.all(
    runs.map(async (summary): Promise<Card> => {
      // A game that won't load shouldn't hide the run, so it can still be renamed or deleted.
      const game: Game | null = await loadGameOf(summary.run).catch(() => null);
      if (!game) return { ...summary, place: "This run's game couldn't be loaded" };
      const badges = plural(countBadges(game, new Set(summary.badges)), 'badge');
      const spot = summary.run.finished_at ? 'Champion' : summary.position ? stopName(game, summary.position.location_id) : 'Just started';
      return { ...summary, place: `${spot}, ${badges}` };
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
  useEffect(() => setOrder(null), [data]);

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

  const dragging = useRef<string[] | null>(null);
  const drag = (event: ReactPointerEvent, id: string) => {
    if (event.button !== 0) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).focus();
    dragging.current = ids;
    const over = (e: PointerEvent) => {
      const card = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-run]')?.dataset.run;
      const now = dragging.current!;
      if (!card || card === id) return;
      const next = now.filter((x) => x !== id);
      next.splice(now.indexOf(card), 0, id);
      dragging.current = next;
      setOrder(next);
    };
    const stop = () => {
      window.removeEventListener('pointermove', over);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      if (dragging.current && dragging.current !== ids) void saveOrder(dragging.current);
    };
    window.addEventListener('pointermove', over);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };

  const changeSort = (next: SortBy) => {
    setSort(next);
    store.updatePreferences({ sort: next }).catch((error: unknown) => setProblem(messageOf(error)));
  };
  const menuCard = data?.cards.find((c) => c.run.id === menuFor);

  return (
    <div className="page home">
      <header className="top home-top">
        <Title>Your games</Title>
        <div className="home-search">
          <Field
            label="Search your games"
            hideLabel
            type="search"
            icon="search"
            placeholder="Search name, game or style"
            value={search}
            onValue={setSearch}
            onFocus={() => setSearching(true)}
          />
        </div>
        <div className="home-new-top">
          <ButtonLink to="/new" kind="quiet">
            Start a new game
          </ButtonLink>
        </div>
        {hasServer && (
          <button
            type="button"
            className="home-bell"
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
      <main className="page-main" aria-busy={home.status === 'waiting'}>
        {data && data.cards.length > 0 && searching && <SearchTags tags={RUN_TAGS} value={search} onValue={setSearch} />}
        {data && data.cards.length > 0 && (
          <div className="home-filters">
            <div className="home-pills">
              <PillGroup label="Play style" options={STYLES} value={style} onValue={setStyle} />
            </div>
            <div className="home-select home-style">
              <SelectField
                label="Play style"
                hideLabel
                value={style}
                options={STYLES.map((s) => (s.value === 'all' ? { ...s, label: 'All styles' } : s))}
                onValue={setStyle}
              />
            </div>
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
        <ul className="home-runs">
          {shown.map(({ run, place, players }) => (
            <li key={run.id} data-run={run.id}>
              <RunCard
                name={run.name}
                gameName={run.game_name}
                style={run.play_style}
                look={run.thumbnail}
                picture={<Thumbnail thumbnail={run.thumbnail} />}
                finished={run.finished_at !== null}
                players={players}
                place={place}
                to={runAddress(run)}
              >
                <button type="button" className="run-card-button" aria-label={`Options for ${run.name}`} onClick={() => setMenuFor(run.id)}>
                  <span>
                    <Icon name="more" size={20} />
                  </span>
                </button>
                {canMove && (
                  <button
                    type="button"
                    className="run-card-button run-card-handle"
                    aria-label={`Move ${run.name}. Drag, or use the up and down arrow keys.`}
                    onPointerDown={(event) => drag(event, run.id)}
                    onKeyDown={(event) => {
                      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                      event.preventDefault();
                      move(run.id, event.key === 'ArrowUp' ? -1 : 1);
                    }}
                  >
                    <span>
                      <Icon name="drag" size={20} />
                    </span>
                  </button>
                )}
              </RunCard>
            </li>
          ))}
        </ul>
        <p className="hidden-text" role="status">
          {said}
        </p>
      </main>
      <div className="bottom-bar home-new-bottom">
        <ButtonLink to="/new">Start a new game</ButtonLink>
      </div>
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
          onClose={() => setMenuFor(null)}
          onChanged={home.reload}
          onDeleted={home.reload}
          onMove={canMove ? (by) => move(menuCard.run.id, by) : undefined}
        />
      )}
    </div>
  );
}
