import type { ReactNode } from 'react';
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
  to?: string;
  children?: ReactNode;
}

export function RunCard({ name, gameName, style, look, picture, finished, players = 1, place, to, children }: RunCardProps) {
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
      </div>
      {picture}
      {children}
    </article>
  );
}

export const runAddress = (run: Pick<Run, 'id'>) => `/run/${run.id}`;
