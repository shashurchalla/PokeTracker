import { useCallback, useEffect, useState } from 'react';
import { StoreError } from './store';

export type Loaded<T> =
  | { status: 'waiting' }
  | { status: 'failed'; message: string }
  | { status: 'ready'; data: T };

/** Loads something from the store. `load` must stay the same function between renders. */
export function useLoad<T>(load: () => Promise<T>): Loaded<T> & { retry: () => void } {
  const [result, setResult] = useState<Loaded<T>>({ status: 'waiting' });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let current = true;
    load().then(
      (data) => {
        if (current) setResult({ status: 'ready', data });
      },
      (error: unknown) => {
        const message = error instanceof StoreError ? error.message : 'Something went wrong. Try again.';
        if (current) setResult({ status: 'failed', message });
      },
    );
    return () => {
      current = false;
    };
  }, [load, tries]);

  const retry = useCallback(() => {
    setResult({ status: 'waiting' });
    setTries((n) => n + 1);
  }, []);
  return { ...result, retry };
}
