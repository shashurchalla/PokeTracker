import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '../components/icons';
import type { IconName } from '../components/icons';
import { RunMenu } from '../components/RunMenu';
import { Title } from '../components/Title';
import { leaderOf } from '../game/progress';
import { Link, navigate } from '../router';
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
  /** What sits in the header, such as the level cap. */
  pill?: ReactNode;
  action?: ReactNode;
  menu?: boolean;
  /** Beside the page on a wide computer screen, below it otherwise. */
  aside?: ReactNode;
  /** The buttons along the bottom. On a phone they take the place of the menu. */
  bar?: ReactNode;
  gray?: boolean;
  children: ReactNode;
}

export function Layout({ title, sub, section, back, pill, action, menu, aside, bar, gray, children }: LayoutProps) {
  const { run, act } = useRun();
  const [menuOpen, setMenuOpen] = useState(false);
  const base = `/run/${run.id}`;
  const classes = ['tracker', aside && 'tracker-with-aside', bar && 'tracker-with-bar', gray && 'tracker-gray'].filter(Boolean).join(' ');
  return (
    <div className={classes}>
      <nav className="tracker-nav" aria-label="Run">
        <Link to="/" className="tracker-home">
          <Icon name="back" /> Your games
        </Link>
        {LINKS.map((l) => (
          <Link
            key={l.section}
            to={base + l.path}
            className={l.section === 'gyms' || l.section === 'attempts' ? 'tracker-link tracker-link-more' : 'tracker-link'}
            aria-current={l.section === section ? 'page' : undefined}
          >
            <Icon name={l.icon} size={24} />
            <span className="tracker-short">{l.short}</span>
            <span className="tracker-long">{l.label}</span>
          </Link>
        ))}
      </nav>
      <div className="tracker-body">
        <header className="tracker-top">
          <div className="tracker-row">
            <Link
              to={back ?? (section === 'map' ? '/' : base)}
              className={back === undefined ? 'icon-button tracker-back tracker-back-phone' : 'icon-button tracker-back'}
              aria-label="Back"
            >
              <Icon name="back" size={26} />
            </Link>
            <div className="tracker-title">
              <Title>{title}</Title>
              <p>{sub ?? `${run.name}, ${run.game_name}`}</p>
            </div>
            {action}
            {menu && (
              <button type="button" className="icon-button" aria-label="Run options" onClick={() => setMenuOpen(true)}>
                <Icon name="more" size={24} />
              </button>
            )}
          </div>
          {pill && <div className="tracker-pill">{pill}</div>}
        </header>
        <main className="tracker-main">{children}</main>
        {aside && <aside className="tracker-aside">{aside}</aside>}
        {bar && !aside && <div className="tracker-bar">{bar}</div>}
      </div>
      {menuOpen && (
        <RunMenu
          run={run}
          onClose={() => setMenuOpen(false)}
          onChanged={() => void act(async () => {})}
          onDeleted={() => navigate('/', { replace: true })}
        />
      )}
    </div>
  );
}

/** Next gym and level cap, for the header. */
export function CapPill() {
  const { next, game } = useRun();
  if (!next) return <span>{game.stops.some((s) => s.kind === 'gym') ? 'Every gym is beaten' : 'No gyms in this game'}</span>;
  return (
    <>
      <span>
        Next gym: <strong>{leaderOf(next)}</strong>
      </span>
      <span className="tracker-cap">
        Level cap <strong>{next.cap}</strong>
      </span>
    </>
  );
}
