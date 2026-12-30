// Small pieces used on several screens.
import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { store } from '../data/store';
import type { Profile } from '../data/store';
import { picturesOf, POKEMON } from '../game/pokemon';
import type { Pokemon } from '../game/pokemon';
import { PlaceArt } from '../art/PlaceArt';
import { placeOf } from '../game/looks';
import type { Look } from '../game/looks';
import type { Bar } from '../game/stats';
import { Link } from '../router';
import { Button } from './Button';
import { Icon, isPokemonType, TypeIcon } from './icons';
import type { PokemonType } from './icons';
import { Title } from './Title';
import './pieces.css';

const vars = (color: string) => ({ '--color': `var(${color})` }) as CSSProperties;
/** The color of a type, for what's inside. */
export const typeColors = (type: string | undefined): CSSProperties =>
  isPokemonType(type) ? vars(`--type-${type}`) : vars('--lost');
export const lookColors = (look: Look): CSSProperties => vars(`--look-${look}`);

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function TypeTag({ type, small }: { type: PokemonType; small?: boolean }) {
  return (
    <span className={small ? 'tag tag-small' : 'tag'} style={typeColors(type)}>
      {!small && (
        <span className="tag-icon">
          <TypeIcon type={type} size={14} />
        </span>
      )}
      {capital(type)}
    </span>
  );
}

export const TypeTags = ({ mon, small }: { mon: Pokemon | undefined; small?: boolean }) =>
  mon ? (
    <span className="tags">
      {mon.types.map((t) => (
        <TypeTag key={t} type={t} small={small} />
      ))}
    </span>
  ) : null;

/** A Pokémon's picture, or its type's icon when there is no picture. */
export function PokemonPicture({ mon, size }: { mon: Pokemon; size: number }) {
  const [missing, setMissing] = useState(false);
  if (!mon.hasPicture || missing) return <TypeIcon type={mon.types[0]!} size={Math.round(size * 0.62)} />;
  return (
    <img
      key={mon.no}
      // Some screens show it a little larger than asked, so leave room for that.
      sizes={`${Math.round(size * 1.2)}px`}
      {...picturesOf(mon)}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setMissing(true)}
    />
  );
}

/** For `.on-color`, which shades a color a player picked. */
export const onColor = (color: string) => ({ '--pick': color }) as CSSProperties;

export function Avatar({ profile, size }: { profile: Pick<Profile, 'display_name' | 'avatar' | 'avatar_color'>; size: number }) {
  const mon = profile.avatar?.startsWith('pokemon-') ? POKEMON[Number(profile.avatar.slice(8)) - 1] : undefined;
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(profile.avatar_color.slice(i, i + 2), 16));
  const light = r * 0.299 + g * 0.587 + b * 0.114 > 140;
  return (
    <span
      className={light ? 'avatar on-color avatar-light' : 'avatar on-color'}
      style={{ ...onColor(profile.avatar_color), width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {mon ? <PokemonPicture mon={mon} size={Math.round(size * 0.86)} /> : Array.from(profile.display_name.trim())[0]?.toUpperCase()}
    </span>
  );
}

/** Loads an imported thumbnail. Places need no loading. */
function useImported(thumbnail: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!thumbnail.startsWith('image:')) return;
    let made: string | null = null;
    let current = true;
    store.getThumbnail(thumbnail).then(
      (picture) => {
        if (!current || !picture) return;
        made = URL.createObjectURL(picture);
        setUrl(made);
      },
      () => {}, // It falls back to a place.
    );
    return () => {
      current = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [thumbnail]);
  return url;
}

/** What a run shows: the place its player picked, or their own picture. */
export function Thumbnail({ thumbnail, region, still, of }: { thumbnail: string; region?: string; still?: boolean; of?: string }) {
  const url = useImported(thumbnail);
  return (
    <span className="thumbnail" aria-hidden="true">
      {url ? <img src={url} alt="" draggable={false} /> : <PlaceArt still={still} of={of} place={placeOf(thumbnail, region)} />}
    </span>
  );
}

interface TopBarProps {
  title: string;
  sub?: string;
  /** Where the arrow goes. */
  back?: string;
  onClose?: () => void;
  children?: ReactNode;
}

export function TopBar({ title, sub, back, onClose, children }: TopBarProps) {
  return (
    <header className="top">
      <div className="top-row">
        {back !== undefined && (
          <Link to={back} className="icon-button" aria-label="Back">
            <Icon name="back" size={26} />
          </Link>
        )}
        <div className="top-title">
          <Title>{title}</Title>
          {sub && <p>{sub}</p>}
        </div>
        {onClose && (
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={24} />
          </button>
        )}
      </div>
      {children}
    </header>
  );
}

export function Waiting({ what }: { what: string }) {
  return (
    <p className="note" role="status">
      Loading {what}…
    </p>
  );
}

export function Failed({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <div className="note" role="alert">
      <h2>{title}</h2>
      <p>{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}

/** Bars on one shared scale, with the value at the end of each. */
export function BarList({ bars, empty }: { bars: Bar[]; empty: string }) {
  const most = Math.max(1, ...bars.map((b) => b.value));
  if (bars.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="bars">
      {bars.map((bar) => (
        <li key={bar.label}>
          <span className="bar-label">{bar.label}</span>
          <span className="bar-space">
            <span className="bar" style={{ width: `${(bar.value / most) * 100}%` }} />
            <span className="bar-value">{bar.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
