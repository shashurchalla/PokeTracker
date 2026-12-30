// Runs made on this device before there were accounts, and bringing them into one.
import { movedRuns } from './localStore';
import { deviceStore, hasServer, store } from './store';
import type { BroughtIn } from './store';

export interface LeftOver {
  runs: number;
  games: number;
  /** False once the player has said not to ask again. Settings still offers it. */
  ask: boolean;
}

/** Null when there's nothing left to bring over. */
export async function findLeftOver(): Promise<LeftOver | null> {
  if (!hasServer) return null;
  const moved = await movedRuns.get();
  if (moved === 'yes') return null;
  const [runs, games] = await Promise.all([deviceStore.listRuns(), deviceStore.listCustomGames()]);
  return runs.length + games.length > 0 ? { runs: runs.length, games: games.length, ask: moved === null } : null;
}

/** Safe to try again: what's there already isn't added twice. The copies on this device stay, out of sight. */
export async function bringOver(): Promise<BroughtIn> {
  const result = await store.restoreBackup(await deviceStore.createBackup());
  await movedRuns.set('yes');
  return result;
}

export const dontAsk = () => movedRuns.set('no');
