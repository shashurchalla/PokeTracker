import { useEffect, useState } from 'react';
import { Sheet } from '../components/Sheet';
import { Switch } from '../components/Switch';
import { MAP_LAYERS, store } from '../data/store';
import type { MapLayer } from '../data/store';
import { messageOf } from '../data/useAction';

const NAMES: Record<MapLayer, string> = {
  towns: 'Town and gym names',
  places: 'Cave and area names',
  routes: 'Route numbers',
  gyms: 'Gym numbers',
  stops: 'Stops',
  landmarks: 'Landmarks',
  terrain: 'Hills, waves and grid',
  travelled: 'The way travelled',
  player: 'Players',
  radar: 'Radar and satellites',
  motion: 'Movement',
};

/** What's hidden on the map, remembered on this device. */
export function useMapLayers() {
  const [off, setOff] = useState<ReadonlySet<MapLayer>>(() => new Set());
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    store.getPreferences().then(
      ({ mapOff }) => {
        if (!gone && mapOff.length > 0) setOff(new Set(mapOff));
      },
      // Then it shows everything.
      () => {},
    );
    return () => {
      gone = true;
    };
  }, []);
  const show = (layer: MapLayer, on: boolean) => {
    const next = MAP_LAYERS.filter((l) => (l === layer ? !on : off.has(l)));
    setOff(new Set(next));
    store.updatePreferences({ mapOff: next }).then(
      () => setProblem(null),
      (error: unknown) => setProblem(messageOf(error)),
    );
  };
  return { off, show, problem };
}

export function MapLayers({ layers: { off, show, problem }, onClose }: { layers: ReturnType<typeof useMapLayers>; onClose: () => void }) {
  return (
    <Sheet title="Show on the map" onClose={onClose}>
      {problem && (
        <p className="warning" role="alert">
          {problem}
        </p>
      )}
      <div className="map-layers">
        {MAP_LAYERS.map((layer) => (
          <Switch key={layer} label={NAMES[layer]} checked={!off.has(layer)} onChecked={(on) => show(layer, on)} />
        ))}
      </div>
    </Sheet>
  );
}
