import { useEffect } from 'react';

/** Calls back when the player returns to the app or the connection does. Anything could have changed in between. */
export function useWhenBack(callback: () => void, on = true) {
  useEffect(() => {
    if (!on) return;
    const seen = () => document.visibilityState === 'visible' && callback();
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('online', callback);
    return () => {
      document.removeEventListener('visibilitychange', seen);
      window.removeEventListener('online', callback);
    };
  }, [callback, on]);
}
