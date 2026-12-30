import type { MouseEvent, ReactNode } from 'react';
import type { CartridgeColor, PlayStyle } from '../data/store';
import { Link } from '../router';
import { capital } from './pieces';
import './Cartridge.css';

export interface CartridgeProps {
  name: string;
  gameName: string;
  style: PlayStyle;
  /** The color its player picked. Without one it has the color of its play style. */
  color?: CartridgeColor | null;
  picture: ReactNode;
  finished?: boolean;
  /** Shown when there's more than one. */
  players?: number;
  place?: string;
  /** How far along the route it is, from 0 to 1. Only said, since the handheld shows it. */
  done?: number;
  /** Makes the whole cartridge a link to its run. */
  link?: { to: string; onClick: (event: MouseEvent) => void; current: boolean };
  /** A button on the corner of the picture. */
  onPicture?: ReactNode;
  children?: ReactNode;
}

const SHELLS: Record<PlayStyle, string> = { normal: 'cartridge-normal', nuzlocke: 'cartridge-nuzlocke', linklock: 'cartridge-linklock', custom: 'cartridge-custom' };
const COLORS: Record<CartridgeColor, string> = {
  red: 'cartridge-red', orange: 'cartridge-orange', yellow: 'cartridge-yellow', green: 'cartridge-green', teal: 'cartridge-teal', blue: 'cartridge-blue',
  purple: 'cartridge-purple', pink: 'cartridge-pink', brown: 'cartridge-brown', gray: 'cartridge-gray', white: 'cartridge-white', black: 'cartridge-black',
};
/** Only ever one of the names above, whatever was saved. */
export const shellOf = (style: PlayStyle, color?: CartridgeColor | null) => (color && Object.hasOwn(COLORS, color) ? COLORS[color] : SHELLS[style]);

export function Cartridge({ name, gameName, style, color, picture, finished, players = 1, place, done, link, onPicture, children }: CartridgeProps) {
  const Box = link ? 'article' : 'span';
  return (
    <Box className={`cartridge ${shellOf(style, color)}${finished ? ' cartridge-finished' : ''}`}>
      <span className="cartridge-grip" aria-hidden="true" />
      {link ? (
        <h2 className="cartridge-name">
          <Link to={link.to} onClick={link.onClick} aria-current={link.current || undefined}>
            {name}
          </Link>
        </h2>
      ) : (
        <strong className="cartridge-name">{name}</strong>
      )}
      <span className="cartridge-glass">
        <span className="tube">{picture}</span>
        {onPicture}
      </span>
      <span className="cartridge-row">
        <span className="cartridge-label">{capital(style)}</span>
        {finished && <span className="cartridge-label cartridge-done">Finished</span>}
        {players > 1 && <span>{players} players</span>}
      </span>
      <span className="cartridge-fact">{gameName.replace(/^Pokémon (?=.)/, '')}</span>
      {place !== undefined && <span className="cartridge-fact">{place}</span>}
      {done !== undefined && <span className="hidden-text">{Math.round(done * 100)}% of the route done</span>}
      <span className="cartridge-pins" aria-hidden="true" />
      {children}
    </Box>
  );
}
