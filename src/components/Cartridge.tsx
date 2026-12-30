import type { ReactNode } from 'react';
import type { PlayStyle } from '../data/store';
import { capital } from './pieces';
import './Cartridge.css';

export interface CartridgeProps {
  name: string;
  gameName: string;
  style: PlayStyle;
  picture: ReactNode;
  finished?: boolean;
  /** Shown when there's more than one. */
  players?: number;
  place?: string;
}

const SHELLS: Record<PlayStyle, string> = { normal: 'cartridge-normal', nuzlocke: 'cartridge-nuzlocke', linklock: 'cartridge-linklock', custom: 'cartridge-custom' };

export function Cartridge({ name, gameName, style, picture, finished, players = 1, place }: CartridgeProps) {
  return (
    <span className={`cartridge ${SHELLS[style]}${finished ? ' cartridge-finished' : ''}`}>
      <span className="cartridge-grip" aria-hidden="true" />
      <strong className="cartridge-name">{name}</strong>
      <span className="tube">{picture}</span>
      <span className="cartridge-row">
        <span className="cartridge-label">{capital(style)}</span>
        {finished && <span className="cartridge-label cartridge-done">Finished</span>}
        {players > 1 && <span>{players} players</span>}
      </span>
      <span className="cartridge-fact">{gameName}</span>
      {place !== undefined && <span className="cartridge-fact">{place}</span>}
      <span className="cartridge-pins" aria-hidden="true" />
    </span>
  );
}
