import { useSyncExternalStore } from 'react';
import { connection } from '../data/onlineStore';
import { Icon } from './icons';
import './OfflineNote.css';

/** Shown while the app is showing copies saved on this device. */
export function OfflineNote() {
  const up = useSyncExternalStore(connection.watch, connection.isUp);
  return (
    <div role="status" className="offline">
      {!up && (
        <p>
          <Icon name="alert" size={18} /> You're offline. You can look at your runs, but changes need a connection.
        </p>
      )}
    </div>
  );
}
