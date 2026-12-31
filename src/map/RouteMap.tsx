import { useEffect, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Icon } from '../components/icons';
import type { Atlas } from './atlas';
import { comeOut, landingOn, setMap, showControls, uncover } from './dive';
import { startMap } from './engine';
import type { Crew, Engine } from './engine';
import './RouteMap.css';

export interface StopName {
  name: string;
  /** What happened there, in words. */
  title: string;
  lost?: boolean;
  icon: ReactNode;
  /** Such as "You are here", for everyone who is. */
  who: string;
}

interface RouteMapProps {
  /** Changes with the attempt and the player. */
  of: string;
  /** The run, when it's the player's own and leaving it goes back through the glass. */
  run: string | null;
  atlas: Atlas;
  /** One for each stop. */
  names: StopName[];
  /** Whoever's way is drawn comes first. */
  crew: Crew[];
  /** Where they said they are, or -1. */
  here: number;
  picked: number;
  onPick: (stop: number) => void;
}

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -Infinity, End: Infinity };

/** The region with the player's way through it. Everything it shows is also said in the list of stops. */
export function RouteMap({ of, run, atlas, names, crew, here, picked, onPick }: RouteMapProps) {
  const root = useRef<HTMLDivElement>(null);
  const free = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);
  const live = useRef<HTMLCanvasElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const engine = useRef<Engine>(undefined);
  const latest = useRef({ scene: { atlas, crew, here, picked }, onPick });
  latest.current = { scene: { atlas, crew, here, picked }, onPick };

  const pick = (stop: number) => {
    engine.current?.goTo(stop);
    onPick(stop);
  };
  const picking = useRef(pick);
  picking.current = pick;

  useLayoutEffect(() => {
    const landing = run ? landingOn(run) : null;
    const map = startMap(
      { of, root: root.current!, free: free.current!, ground: ground.current!, live: live.current!, buttons: () => buttons.current, onPick: (stop) => picking.current(stop) },
      latest.current.scene,
      landing,
    );
    engine.current = map;
    let gone = false;
    if (landing) void map.arrive(uncover).then(() => (gone ? undefined : showControls()));
    const forget = run ? setMap({ run, seen: map.seen, leave: map.leave }) : undefined;
    return () => {
      gone = true;
      forget?.();
      map.stop();
      engine.current = undefined;
    };
  }, [of, run]);

  const said = names.map((n) => `${n.name} ${n.title} ${n.who}`).join('\n');
  const where = crew.map((c) => `${c.id} ${c.stop} ${c.tag}`).join();
  useEffect(() => engine.current?.set(latest.current.scene), [atlas, where, here, picked, said]);

  const keys = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape' && run) {
      event.preventDefault();
      void comeOut();
    }
    const by = STEPS[event.key];
    if (by === undefined || names.length === 0) return;
    event.preventDefault();
    const next = Math.min(names.length - 1, Math.max(0, picked + by));
    if (next !== picked) pick(next);
    buttons.current[next]?.focus({ preventScroll: true });
  };

  return (
    <>
      <div className="map-free" ref={free}>
        <div className="map-zoom map-controls" role="group" aria-label="View">
          <button type="button" className="icon-button" aria-label="Zoom in" onClick={() => engine.current?.zoom(1.45)}>
            <Icon name="plus" size={24} />
          </button>
          <button type="button" className="icon-button" aria-label="Zoom out" onClick={() => engine.current?.zoom(1 / 1.45)}>
            <Icon name="minus" size={24} />
          </button>
          <button type="button" className="icon-button" aria-label="Show where I am" onClick={() => engine.current?.home()}>
            <Icon name="here" size={24} />
          </button>
        </div>
      </div>
      <div className="route-map" ref={root} role="group" aria-label="Map" onKeyDown={keys}>
        <canvas ref={ground} aria-hidden="true" />
        <canvas ref={live} aria-hidden="true" />
        {names.map(({ name, title, lost, icon, who }, i) => (
          <button
            key={atlas.stops[i]!.id}
            type="button"
            ref={(button) => {
              buttons.current[i] = button;
            }}
            className={i === here ? 'map-stop map-here' : 'map-stop'}
            aria-label={[name, title, who].filter(Boolean).join(', ')}
            aria-current={i === picked ? 'true' : undefined}
            tabIndex={i === picked ? 0 : -1}
            onClick={() => pick(i)}
          >
            <span className="map-tag" aria-hidden="true">
              <strong>{name}</strong>
              <span className="map-what">
                {icon}
                <span className={lost ? 'stop-lost' : undefined}>{title}</span>
              </span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
