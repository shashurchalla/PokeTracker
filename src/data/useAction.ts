import { useCallback, useState } from 'react';
import { StoreError } from './store';

export const messageOf = (error: unknown) =>
  error instanceof StoreError ? error.message : 'Something went wrong. Nothing was saved.';

/** Runs one save at a time, and keeps the message when it fails. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = useCallback(async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  const clear = useCallback(() => setError(null), []);
  return { busy, error, act, clear };
}
