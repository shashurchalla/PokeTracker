// The dials, lamps, bars and glass that a run's pages are made of.
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Stop } from '../game/games';
import { climb, dial, oneEach } from '../game/gauges';
import { isLeague, leaderOf } from '../game/progress';
import type { Gym } from '../game/progress';
import type { Bar } from '../game/stats';
import { isPokemonType, ShapeIcon, TypeIcon } from './icons';
import { typeColors } from './pieces';
import './instruments.css';

/** A level on its way to the cap. */
export function LevelBar({ level, cap }: { level: number; cap: number | null }) {
  const over = cap !== null && level > cap;
  return (
    <span className="track" role="img" aria-label={cap === null ? `Level ${level}` : `Level ${level} of a cap of ${cap}`}>
      <span className={over ? 'track-over' : undefined} style={{ width: `${Math.min(1, level / (cap ?? 100)) * 100}%` }} />
    </span>
  );
}

/** Amber is on, red is broken, dark is off. What it means is always said in words as well. */
export const Lamp = ({ on }: { on: 'on' | 'off' | 'broken' }) => <span className="lamp" data-on={on} aria-hidden="true" />;

/** One lamp for each badge. */
export const Lamps = ({ lit, of }: { lit: number; of: number }) => (
  <span className="lamps" aria-hidden="true">
    {Array.from({ length: of }, (_, i) => (
      <Lamp key={i} on={i < lit ? 'on' : 'off'} />
    ))}
  </span>
);

/** A number on dials, read aloud as one number. */
export const Dial = ({ value }: { value: number }) => (
  <>
    <span className="hidden-text">{value}</span>
    <span className="dial" aria-hidden="true">
      {dial(value).map((d, i) => (
        <span key={i} className={d.dim ? 'dial-dim' : undefined}>
          {d.digit}
        </span>
      ))}
    </span>
  </>
);

/** A panel of glass with a heading on it. */
export const Glass = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="tube glass">
    <h2>{title}</h2>
    {children}
  </section>
);

/** Circles on the ground under whatever a small screen shows. */
export const Rings = () => (
  <svg className="rings" viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" aria-hidden="true">
    <ellipse cx="100" cy="56" rx="34" ry="17" />
    <ellipse cx="100" cy="56" rx="62" ry="31" />
    <ellipse cx="100" cy="56" rx="90" ry="45" />
    <path d="M0 56h200M100 0v100" />
  </svg>
);

/** An empty place for a Pokémon. */
export const Ball = () => (
  <svg width="54" height="54" viewBox="0 0 54 54" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="27" cy="27" r="24" />
    <path d="M3 27h16M35 27h16" />
    <circle cx="27" cy="27" r="8" />
  </svg>
);

/** Things that are counted: a block for each while they can be told apart, or one long bar. Several parts share a bar, each in its own color. */
export function Blocks({ parts, most }: { parts: { count: number; color?: CSSProperties }[]; most: number }) {
  const total = parts.reduce((sum, p) => sum + p.count, 0);
  if (!oneEach(most)) {
    return (
      <span className="meter-bar" aria-hidden="true">
        <span style={{ width: `${(total / most) * 100}%` }}>
          {parts.map((p, i) => p.count > 0 && <span key={i} className="meter-part" style={{ ...p.color, flexGrow: p.count }} />)}
        </span>
      </span>
    );
  }
  const full = parts.flatMap((p) => Array.from({ length: p.count }, () => p.color));
  return (
    <span className="blocks" aria-hidden="true">
      {Array.from({ length: most }, (_, i) => (
        <span key={i} className={i < total ? 'block-full' : undefined} style={full[i]} />
      ))}
    </span>
  );
}

/** Bars on one shared scale, with the number at the end of each. */
export function Meter({ bars, empty }: { bars: Bar[]; empty: string }) {
  if (bars.length === 0) return <p className="muted">{empty}</p>;
  const most = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ul className="meter">
      {bars.map((bar) => (
        <li key={bar.label}>
          <span className="meter-label">{bar.label}</span>
          <Blocks parts={[{ count: bar.value }]} most={most} />
          <strong>{bar.value}</strong>
        </li>
      ))}
    </ul>
  );
}

/** A gym's badge in the color of its type, or gold once it's beaten. */
export function GymBadge({ gym, won }: { gym: Stop; won?: boolean }) {
  return (
    <span className="gym-badge" data-won={won || undefined} data-league={isLeague(gym) || undefined} style={isLeague(gym) ? undefined : typeColors(gym.type)} aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <path className="gym-badge-edge" d="M24 2l19 11v22L24 46 5 35V13z" />
        {won && <path className="gym-badge-shine" d="M24 5l16 9.300v4L24 9 8 18.300v-4z" />}
      </svg>
      {isPokemonType(gym.type) ? <TypeIcon type={gym.type} size={24} /> : <ShapeIcon name={isLeague(gym) ? 'trophy' : 'nut'} size={24} />}
    </span>
  );
}

const TALL = 200;
/** The level caps as steps, with the team's highest level across them. */
export function CapsChart({ gyms, next, highest, beaten, yours }: { gyms: Gym[]; next: Gym | null; highest: number | null; beaten: ReadonlySet<string>; yours: boolean }) {
  const glass = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const measure = () => setWidth(Math.round(glass.current?.clientWidth ?? 0));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(glass.current!);
    return () => watch.disconnect();
  }, []);
  const at = next ? gyms.indexOf(next) : -1;
  const chart = climb(gyms.map((g) => ({ leader: leaderOf(g), cap: g.cap })), highest, Math.max(240, width), TALL, at);
  return (
    <div className="tube caps" ref={glass}>
      {width > 0 && (
        <svg width={width} height={TALL} viewBox={`0 0 ${Math.max(240, width)} ${TALL}`} role="img" aria-label={chart.words}>
          {chart.lines.map((l) => (
            <g key={l.level} className="caps-line">
              <path d={`M${chart.left} ${l.y}H${chart.right}`} />
              <text x={chart.left - 10} y={l.y + 5}>
                {l.level}
              </text>
            </g>
          ))}
          <path className="caps-path" d={chart.path} />
          {chart.highestY !== null && (
            <g className="caps-highest">
              <path d={`M${chart.left} ${chart.highestY}H${chart.right}`} />
              <text x={chart.right} y={chart.highestY + (chart.highestY > TALL - 24 ? -8 : 18)}>
                {yours ? 'Your' : 'The'} highest, level {highest}
              </text>
            </g>
          )}
          {chart.steps.map((s, i) => (
            <g key={gyms[i]!.id} className="caps-step" data-now={i === at || undefined} data-won={beaten.has(gyms[i]!.id) || undefined}>
              <circle cx={s.x} cy={s.y} r={i === at ? 6.5 : 4.5} />
              {s.named && (
                <text x={s.x} y={s.y - 12}>
                  {s.cap}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
