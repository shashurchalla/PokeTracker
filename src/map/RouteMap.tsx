import { useEffect, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Icon } from '../components/icons';
import { comeOut, landingOn, setMap, showControls, uncover } from './dive';
import { startMap } from './engine';
import type { Engine, Scene } from './engine';
import './RouteMap.css';

export interface StopName {
  /** What happened there, in words. */
  title: string;
  lost?: boolean;
  /** Only where something happened. */
  icon?: ReactNode;
  /** Which gym it is, counted from 1. */
  gym?: number;
  beaten?: boolean;
  /** Such as "You are here", for everyone who is. */
  who: string;
}

interface RouteMapProps extends Scene {
  /** Changes with the attempt and the player. */
  of: string;
  /** The run, when it's the player's own and leaving it goes back through the glass. */
  run: string | null;
  /** One for each stop. */
  names: StopName[];
  onPick: (stop: number) => void;
  /** Opens the list of things to show. */
  onLayers: () => void;
  /** What lies over the top of the map. */
  children?: ReactNode;
}

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -Infinity, End: Infinity };

/** The region with the player's way through it. Everything it shows is also said in the list of stops. */
export function RouteMap({ of, run, names, onPick, onLayers, children, ...scene }: RouteMapProps) {
  const { atlas, crew, here, gone, picked, next, off } = scene;
  const root = useRef<HTMLDivElement>(null);
  const free = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);
  const soft = useRef<HTMLCanvasElement>(null);
  const live = useRef<HTMLCanvasElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLElement | null)[]>([]);
  const engine = useRef<Engine>(undefined);
  const latest = useRef({ scene, onPick });
  latest.current = { scene, onPick };

  const pick = (stop: number) => {
    engine.current?.goTo(stop);
    onPick(stop);
  };
  const picking = useRef(pick);
  picking.current = pick;

  useLayoutEffect(() => {
    const landing = run ? landingOn(run) : null;
    const map = startMap(
      { of, root: root.current!, free: free.current!, ground: ground.current!, soft: soft.current!, live: live.current!, glass: glass.current!, buttons: () => buttons.current.slice(0, latest.current.scene.atlas.stops.length + latest.current.scene.atlas.sights.length), onPick: (stop) => picking.current(stop) },
      latest.current.scene,
      landing,
    );
    engine.current = map;
    let closed = false;
    if (landing) void map.arrive(uncover).then(() => (closed ? undefined : showControls()));
    const forget = run ? setMap({ run, seen: map.seen, leave: map.leave }) : undefined;
    return () => {
      closed = true;
      forget?.();
      map.stop();
      engine.current = undefined;
    };
  }, [of, run]);

  const said = names.map((n) => `${n.title} ${n.who} ${n.beaten}`).join('\n');
  const where = crew.map((c) => `${c.id} ${c.stop} ${c.tag} ${c.lead}`).join();
  useEffect(() => engine.current?.set(latest.current.scene), [atlas, where, here, gone, picked, next, off, said]);

  const keys = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape' && run) {
      event.preventDefault();
      void comeOut();
    }
    const by = STEPS[event.key];
    if (by === undefined || names.length === 0) return;
    event.preventDefault();
    const to = Math.min(names.length - 1, Math.max(0, picked + by));
    if (to !== picked) pick(to);
    buttons.current[to]?.focus({ preventScroll: true });
  };

  return (
    <>
      <div className="map-free" ref={free}>
        {children}
        <div className="map-zoom map-controls" role="group" aria-label="View">
          {(
            [
              ['Zoom in', 'plus', () => engine.current?.zoom(1.45)],
              ['Zoom out', 'minus', () => engine.current?.zoom(1 / 1.45)],
              ['Turn left', 'turnLeft', () => engine.current?.turn(-Math.PI / 6)],
              ['Turn right', 'turnRight', () => engine.current?.turn(Math.PI / 6)],
              ['Show the whole region', 'whole', () => engine.current?.whole()],
              ['Show where I am', 'here', () => engine.current?.home()],
              ['Show or hide things', 'eye', onLayers],
            ] as const
          ).map(([label, icon, press]) => (
            <button key={icon} type="button" className="icon-button" aria-label={label} title={label} onClick={press}>
              <Icon name={icon} size={24} />
            </button>
          ))}
        </div>
      </div>
      <div className="route-map" ref={root} role="group" aria-label="Map" onKeyDown={keys}>
        <canvas ref={ground} className="map-ground" aria-hidden="true" />
        <canvas ref={soft} className="map-soft" aria-hidden="true" />
        <canvas ref={live} className="map-live" aria-hidden="true" />
        {atlas.stops.map(({ id, name, short, kind }, i) => {
          const { title, lost, icon, gym, beaten, who } = names[i]!;
          return (
            <button
              key={`${atlas.name} ${id}`}
              type="button"
              ref={(button) => {
                buttons.current[i] = button;
              }}
              className={`map-stop map-${kind}${i === here ? ' map-here' : ''}`}
              aria-label={[name, title, who].filter(Boolean).join(', ')}
              aria-current={i === picked ? 'true' : undefined}
              tabIndex={i === Math.max(0, picked) ? 0 : -1}
              onClick={() => pick(i)}
            >
              <span className="map-tag" aria-hidden="true">
                {gym !== undefined && !off.has('gyms') && <span className={beaten ? 'map-number map-beaten' : 'map-number'}>{gym}</span>}
                <strong>{i === picked ? name : short}</strong>
                {icon}
                {i === picked && <span className={lost ? 'map-what stop-lost' : 'map-what'}>{title}</span>}
              </span>
            </button>
          );
        })}
        {atlas.sights.map(({ name, short, kind }, i) => (
          <span
            key={`${atlas.name} ${name}`}
            ref={(tag) => {
              buttons.current[atlas.stops.length + i] = tag;
            }}
            className={`map-stop map-sight map-${kind}`}
            aria-hidden="true"
          >
            <span className="map-tag">
              <strong>{short}</strong>
            </span>
          </span>
        ))}
        <div ref={glass} className="map-glass" aria-hidden="true">
          <i />
        </div>
      </div>
    </>
  );
}
