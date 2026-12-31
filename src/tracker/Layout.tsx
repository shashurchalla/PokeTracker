import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '../components/icons';
import type { IconName } from '../components/icons';
import { RunMenu } from '../components/RunMenu';
import { Title } from '../components/Title';
import { leaderOf } from '../game/progress';
import { account } from '../data/account';
import { comingOut } from '../map/dive';
import { Link, navigate, useAddress } from '../router';
import { LookingAround, playerColors } from './players';
import { useRun } from './RunContext';
import './Layout.css';

export type Section = 'map' | 'team' | 'stats' | 'rules' | 'gyms' | 'attempts';

const LINKS: { section: Section; path: string; label: string; short: string; icon: IconName }[] = [
  { section: 'map', path: '', label: 'Route map', short: 'Map', icon: 'map' },
  { section: 'team', path: '/team', label: 'Team and box', short: 'Team', icon: 'team' },
  { section: 'stats', path: '/stats', label: 'Stats', short: 'Stats', icon: 'stats' },
  { section: 'rules', path: '/rules', label: 'Rules', short: 'Rules', icon: 'rules' },
  { section: 'gyms', path: '/gyms', label: 'Gyms and caps', short: 'Gyms', icon: 'gym' },
  { section: 'attempts', path: '/attempts', label: 'Attempts', short: 'Attempts', icon: 'history' },
];

interface LayoutProps {
  title: string;
  sub?: string;
  section: Section;
  /** Where the arrow goes. Sections go back to the map on a phone, and need no arrow on a computer. */
  back?: string;
  /** What sits beside the title, or under it on a phone. */
  pill?: ReactNode;
  action?: ReactNode;
  menu?: boolean;
  /** Beside the page on a wide computer screen, below it otherwise. */
  aside?: ReactNode;
  /** Where the side cards start: level with the title, or with the page. `first` also puts them before the page on smaller screens. */
  asideFrom?: 'title' | 'page' | 'first';
  /** The buttons along the bottom. On a phone they take the place of the menu. */
  bar?: ReactNode;
  gray?: boolean;
  /** For the page with the map, which lies behind everything. */
  mapped?: boolean;
  /** For a page that says its own title. */
  bare?: boolean;
  children: ReactNode;
}

/** The frame of every screen inside a run: keys along the bottom of a phone and across the top of a computer screen. */
export function Layout({ title, sub, section, back, pill, action, menu, aside, asideFrom = 'title', bar, gray, mapped, bare, children }: LayoutProps) {
  const { run, me, isCreator, players, color, viewing, base, home, trackerOf, canEdit, together, act } = useRun();
  const [menuOpen, setMenuOpen] = useState(false);
  const isViewer = me === null;
  const signedIn = isViewer && account.isLoggedIn();
  const looking = !isViewer && !canEdit;
  const { parts } = useAddress();
  // The same page of another player's tracker, unless it's about one Pokémon or attempt.
  const page = parts.slice(parts[2] === 'with' ? 4 : 2);
  const samePage = page.length === 1 ? `/${page[0]}` : '';
  const classes = ['tracker', aside && `tracker-with-aside aside-from-${asideFrom}`, bar && 'tracker-with-bar', gray && 'tracker-gray', mapped && 'tracker-mapped', bare && 'tracker-bare', looking && 'tracker-looking'].filter(Boolean).join(' ');
  const side = aside && <aside className="tracker-aside">{aside}</aside>;
  const options = menu && canEdit && (
    <button type="button" className="icon-button tracker-more" aria-label="Run options" onClick={() => setMenuOpen(true)}>
      <Icon name="more" size={24} />
    </button>
  );
  const signIn = isViewer && (
    <Link to={signedIn ? '/' : '/login'} className="button button-picked button-small tracker-sign-in">
      {signedIn ? 'Your games' : 'Sign in'}
    </Link>
  );
  return (
    <div className={classes}>
      <nav className="tracker-nav" aria-label="Run">
        {isViewer ? (
          <span className="tracker-brand">PokéTracker</span>
        ) : (
          <Link to="/" className="button button-picked tracker-home" onClick={comingOut}>
            <Icon name="back" size={20} /> Your games
          </Link>
        )}
        <LookingAround />
        <div className="tracker-keys">
          {LINKS.map((l) => (
            <Link
              key={l.section}
              // Everyone shares the last three, so a friend's tracker leads back to the player's own.
              to={(!isViewer && ['stats', 'rules', 'attempts'].includes(l.section) ? home : base) + l.path}
              className={l.section === 'gyms' || l.section === 'attempts' ? 'tracker-link tracker-link-more' : 'tracker-link'}
              aria-current={l.section === section ? 'page' : undefined}
            >
              <Icon name={l.icon} size={22} />
              <span className="tracker-short">{l.short}</span>
              <span className="tracker-long">{l.label}</span>
            </Link>
          ))}
        </div>
        {signIn}
        {options}
      </nav>
      <div className="tracker-body">
        {!bare && (
        <header className="tracker-top">
          <div className="tracker-row">
            {!(isViewer && section === 'map' && back === undefined) && (
              <Link
                to={back ?? (section === 'map' ? (canEdit ? '/' : home) : base)}
                className={back === undefined ? 'icon-button tracker-back tracker-back-phone' : 'icon-button tracker-back'}
                aria-label="Back"
                onClick={back === undefined && section === 'map' && canEdit ? comingOut : undefined}
              >
                <Icon name="back" size={24} />
              </Link>
            )}
            <div className="tracker-title">
              <Title>{title}</Title>
              <p>{sub ?? `${run.name}, ${canEdit ? run.game_name : 'view only'}`}</p>
            </div>
            {action}
            {signIn}
            {options}
          </div>
          {pill && <div className="tracker-pill">{pill}</div>}
          {isViewer && together && !back && section !== 'stats' && section !== 'rules' && (
            <nav className="player-pills" aria-label="Player">
              {players.map((p) => (
                <Link key={p.id} to={trackerOf(p.id) + samePage} aria-current={p.id === viewing.id ? 'true' : undefined} style={playerColors(players, p.id)}>
                  {p.display_name}
                </Link>
              ))}
            </nav>
          )}
        </header>
        )}
        {asideFrom === 'first' && side}
        <main className="tracker-main">{children}</main>
        {asideFrom !== 'first' && side}
        {bar && !aside && <div className="tracker-bar">{bar}</div>}
      </div>
      {menuOpen && (
        <RunMenu
          run={run}
          isCreator={isCreator}
          players={players.length}
          color={color}
          onClose={() => setMenuOpen(false)}
          onChanged={() => void act(async () => {})}
          onDeleted={() => navigate('/', { replace: true })}
        />
      )}
    </div>
  );
}

/** Next gym and level cap, for the header. Both lead to the gyms. */
export function CapPill() {
  const { next, game, base } = useRun();
  const gyms = game.stops.some((s) => s.kind === 'gym');
  if (!gyms) return <span className="plate">No gyms in this game</span>;
  return (
    <Link to={`${base}/gyms`} className="plates" aria-label={next ? `Next gym: ${leaderOf(next)}. Level cap ${next.cap}` : undefined}>
      {next ? (
        <>
          <span className="plate">
            Next gym <strong>{leaderOf(next)}</strong>
          </span>
          <span className="plate">
            Cap <strong>{next.cap}</strong>
          </span>
        </>
      ) : (
        <span className="plate">Every gym is beaten</span>
      )}
    </Link>
  );
}
