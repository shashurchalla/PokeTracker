import type { CSSProperties, ReactNode } from 'react';
import type { PlayStyle, Run } from '../data/store';
import { lookOf } from '../game/looks';
import { Link } from '../router';
import { ShapeIcon } from './icons';
import { capital, lookColors } from './pieces';
import './RunCard.css';

interface RunCardProps {
  name: string;
  gameName: string;
  style: PlayStyle;
  look: string;
  picture: ReactNode;
  finished?: boolean;
  /** Shown when there's more than one. */
  players?: number;
  place?: string;
  /** How far along the route it is, from 0 to 1. Draws the route over the thumbnail. */
  done?: number;
  to?: string;
  children?: ReactNode;
}

const ROUTE = 'M22 22H63A19 19 0 0 1 63 60H37A19 19 0 0 0 37 98H78';

/** The route as one winding line. What's done is solid and what's ahead is faint. */
function RouteDone({ done, onPicture }: { done: number; onPicture: boolean }) {
  return (
    <svg className={onPicture ? 'route-done route-done-on-picture' : 'route-done'} viewBox="0 0 100 120" style={{ '--done': done } as CSSProperties} aria-hidden="true">
      {onPicture && <path className="route-done-edge" d={ROUTE} />}
      <path className="route-done-ahead" d={ROUTE} />
      {done > 0 && <path className="route-done-line" d={ROUTE} pathLength={1} />}
      <circle cx="22" cy="22" r="7" />
      <circle cx="78" cy="98" r="7" />
    </svg>
  );
}

export function RunCard({ name, gameName, style, look, picture, finished, players = 1, place, done, to, children }: RunCardProps) {
  return (
    <article className={finished ? 'run-card run-card-finished' : 'run-card'} style={lookColors(lookOf(look))}>
      <div className="run-card-text">
        <span className="run-card-small">{gameName}</span>
        <h2>{to ? <Link to={to}>{name}</Link> : name}</h2>
        <span className="tags">
          <span className="tag tag-small">{capital(style)}</span>
          {players > 1 && <span className="tag tag-small tag-dark">{players} players</span>}
          {finished && (
            <span className="tag tag-small tag-gold">
              <ShapeIcon name="star" size={14} /> Finished
            </span>
          )}
        </span>
        {place !== undefined && <span className="run-card-small">{place}</span>}
        {done !== undefined && <span className="hidden-text">{Math.round(done * 100)}% of the route done</span>}
      </div>
      <div className="run-card-panel">
        {picture}
        {done !== undefined && <RouteDone done={done} onPicture={look.startsWith('image:')} />}
      </div>
      {children}
    </article>
  );
}

export const runAddress = (run: Pick<Run, 'id'>) => `/run/${run.id}`;
