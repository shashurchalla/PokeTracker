import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode, RefObject } from 'react';
import type { Place } from '../art/places';
import { BLOCKS, blocksDone } from '../art/orbit';
import { ScreenArt } from '../art/ScreenArt';
import type { Way } from '../game/shelf';
import './Handheld.css';

export interface OnScreen {
  id: string;
  name: string;
  /** Where the run is now, in words. */
  place: string;
  /** Such as "1 of 8 badges". Missing when its game won't load. */
  badges?: string;
  landmark: Place;
  done?: number;
  players: number;
}

interface HandheldProps {
  slot: RefObject<HTMLDivElement | null>;
  body: RefObject<HTMLDivElement | null>;
  /** The cartridge in the slot. */
  children?: ReactNode;
  run: OnScreen | undefined;
  /** True when there's nothing to put in it. */
  off: boolean;
  onStep: (way: Way) => void;
  onSelect: () => void;
}

const PAD: { way: Way; label: string; arrow: string }[] = [
  { way: 'up', label: 'Row above', arrow: 'M5 15l7-9 7 9z' },
  { way: 'left', label: 'Previous run', arrow: 'M15 5l-9 7 9 7z' },
  { way: 'right', label: 'Next run', arrow: 'M9 5l9 7-9 7z' },
  { way: 'down', label: 'Row below', arrow: 'M5 9l7 9 7-9z' },
];
const KEYS: Record<string, Way> = { ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down' };
const SWIPE = 40;
const TAP = 10;
/** The tube only warms up the first time it's seen. */
let warm = false;

export function Handheld({ slot, body, children, run, off, onStep, onSelect }: HandheldProps) {
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const cold = useRef(!warm);
  useEffect(() => {
    warm = true;
  }, []);
  const keys = (event: KeyboardEvent) => {
    const way = KEYS[event.key];
    if (!way || off || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    onStep(way);
  };
  const letGo = (event: PointerEvent) => {
    const from = pressed.current;
    pressed.current = null;
    if (!from || off) return;
    const [x, y] = [event.clientX - from.x, event.clientY - from.y];
    if (Math.abs(x) >= SWIPE && Math.abs(x) > Math.abs(y) * 1.3) onStep(x < 0 ? 'right' : 'left');
    else if (Math.hypot(x, y) < TAP) onSelect();
  };
  const full = blocksDone(run?.done);
  return (
    <aside className="handheld" aria-label="Handheld" onKeyDown={keys}>
      <div className="handheld-slot" ref={slot} aria-hidden="true">
        {children}
      </div>
      <div className="handheld-body" ref={body}>
        <span className="handheld-lip" aria-hidden="true" />
        <div className="handheld-bezel">
          <div
            className={`tube handheld-screen${cold.current ? ' handheld-cold' : ''}`}
            onPointerDown={(event) => {
              if (event.button !== 0 || !event.isPrimary) return;
              pressed.current = { x: event.clientX, y: event.clientY };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerUp={letGo}
            onPointerCancel={() => (pressed.current = null)}
          >
            <div className="handheld-picture">{run && <ScreenArt of={run.id} place={run.landmark} done={run.done ?? 0} players={run.players} />}</div>
            <div className="handheld-read" key={run?.id}>
              {run ? (
                <>
                  <strong className="handheld-name">{run.name}</strong>
                  <span className="handheld-where">
                    <span>{run.place}</span>
                    {run.badges && <span>{run.badges}</span>}
                  </span>
                  <span className="handheld-blocks" aria-hidden="true">
                    {Array.from({ length: BLOCKS }, (_, i) => (
                      <i key={i} className={i < full ? 'on' : undefined} />
                    ))}
                  </span>
                </>
              ) : (
                <>
                  <strong className="handheld-name">No cartridge</strong>
                  <span className="handheld-where">{off ? 'Start a new game to fill the slot.' : 'Getting your games.'}</span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="handheld-keys">
          <div className="handheld-pad" role="group" aria-label="Change run">
            {PAD.map(({ way, label, arrow }) => (
              <button key={way} type="button" className={`pad-${way}`} aria-label={label} disabled={!run} onClick={() => onStep(way)}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d={arrow} />
                </svg>
              </button>
            ))}
          </div>
          <button type="button" className="handheld-select" disabled={!run} onClick={onSelect}>
            <span>Select</span>
          </button>
        </div>
        <span className="handheld-holes" aria-hidden="true" />
      </div>
    </aside>
  );
}
