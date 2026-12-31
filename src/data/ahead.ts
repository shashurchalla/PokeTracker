// Loads what the next page needs while the player is still on the way there.
import { savedLogin } from './localStore';

/** After this long it's asked for again, in milliseconds. */
const FRESH = 5000;
/** How long a save is waited for. */
const PATIENCE = 2000;

const saving = new Set<Promise<unknown>>();
/** Says something is being saved, so nothing is loaded ahead that would miss it. */
export function whileSaving<T>(work: Promise<T>): Promise<T> {
  const settled = work.then(() => {}, () => {});
  saving.add(settled);
  void settled.then(() => saving.delete(settled));
  return work;
}
const saved = () => (saving.size === 0 ? null : Promise.race([Promise.all(saving), new Promise((done) => setTimeout(done, PATIENCE))]));

/** Keeps the newest thing that was started. It's handed over once, while it's fresh, and only to the account it was loaded for. */
export function loadAhead<T>() {
  let ready: { id: string; who: string | null; at: number; loading: Promise<T> } | null = null;
  return {
    start(id: string, load: () => Promise<T>) {
      const who = savedLogin.userId();
      const loading = (async () => {
        const wait = saved();
        if (wait) await wait;
        if (savedLogin.userId() !== who) throw new Error('Someone else is logged in now.');
        return load();
      })();
      // Whoever takes it finds out that it failed.
      loading.catch(() => {});
      ready = { id, who, at: Date.now(), loading };
    },
    take(id: string): Promise<T> | null {
      const got = ready;
      ready = null;
      return got && got.id === id && got.who === savedLogin.userId() && Date.now() - got.at < FRESH ? got.loading : null;
    },
  };
}
