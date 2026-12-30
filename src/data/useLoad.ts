import { useCallback, useEffect, useState } from 'react';
import { messageOf } from './useAction';

type State<T> =
  | { status: 'waiting'; data: T | null }
  | { status: 'failed'; message: string; data: T | null }
  | { status: 'ready'; data: T };

/** Loads something from the store. `load` must stay the same function between renders. */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<State<T>>({ status: 'waiting', data: null });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let current = true;
    load().then(
      (data) => {
        if (current) setState({ status: 'ready', data });
      },
      (error: unknown) => {
        const message = messageOf(error).replace(' Nothing was saved.', ' Try again.');
        if (current) setState((s) => ({ status: 'failed', message, data: s.data }));
      },
    );
    return () => {
      current = false;
    };
  }, [load, tries]);

  /** Loads again and keeps showing what's there until it's done. */
  const reload = useCallback(() => setTries((n) => n + 1), []);
  const retry = useCallback(() => {
    setState({ status: 'waiting', data: null });
    setTries((n) => n + 1);
  }, []);
  return { ...state, message: state.status === 'failed' ? state.message : '', reload, retry };
}
