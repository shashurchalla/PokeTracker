import type { ReactNode } from 'react';
import type { GameInfo } from '../game/games';
import { fullName } from '../game/games';
import { lookOfRegion } from '../game/looks';
import { lookColors } from './pieces';
import './GameRow.css';

export function GameRow({ game, text, children }: { game: GameInfo; text?: string; children?: ReactNode }) {
  return (
    <span className="game-row" style={lookColors(game.kind === 'custom' ? 'purple' : lookOfRegion(game.region))}>
      <span className="game-row-color" aria-hidden="true" />
      <span className="game-row-text">
        <strong>{game.kind === 'main' ? game.name : fullName(game)}</strong>
        <span>{text ?? (game.kind === 'custom' ? 'Made by you' : game.kind === 'hack' ? `${game.region}, ROM hack` : game.region)}</span>
      </span>
      {!game.checked && <span className="tag tag-small tag-plain">Unchecked</span>}
      {children}
    </span>
  );
}
