// The connection to the server. Only `account.ts` and `onlineStore.ts` use it, and nothing else talks to a server.
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { savedLogin } from './localStore';
import { StoreError } from './records';

const ADDRESS: string | undefined = import.meta.env.VITE_SUPABASE_URL;
const KEY: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** Without a server, the app has no accounts and saves everything on the device. */
export const hasServer = Boolean(ADDRESS && KEY);

let made: SupabaseClient | null = null;
export const server = () =>
  (made ??= createClient(ADDRESS!, KEY!, {
    auth: {
      storage: savedLogin,
      storageKey: savedLogin.key,
      // Nothing in a page's address can ever log someone in.
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
    // A lost connection is answered from the device's copy at once, instead of after several tries.
    db: { retry: false, timeout: 15_000 },
  }));

const OFFLINE = "PokéTracker can't be reached. Check your connection, then try again.";
const BUSY = 'Too many tries. Wait a few minutes, then try again.';
const TAKEN = 'That address already has an account. Log in instead.';
const REFUSED = "You can't change this attempt.";
const MESSAGES: Record<string, string> = {
  invalid_credentials: "That address and password don't match an account.",
  user_already_exists: TAKEN,
  email_exists: TAKEN,
  email_address_invalid: "That email address can't be used.",
  validation_failed: "That email address can't be used.",
  weak_password: 'Your password still needs something from the list.',
  same_password: 'That is already your password. Pick a new one.',
  current_password_required: 'Enter the password you use now.',
  current_password_invalid: "That isn't the password you use now.",
  current_password_mismatch: "That isn't the password you use now.",
  over_request_rate_limit: BUSY,
  captcha_failed: "The check that you're human didn't go through. Try again.",
  // The database's own rules about who may change what
  '42501': REFUSED,
};
/** Values the database won't take. The app checks first, so players rarely see this. */
const BAD_VALUES = new Set(['23502', '23503', '23505', '23514', '22001', '22003', '22007', '22008', '22023', '22P02', '22P05']);

/** Turns any failure into one that can be shown. The real one never reaches the screen. */
export function explain(error: unknown): StoreError {
  if (error instanceof StoreError) return error;
  const { code = '', status, name = '', message = '' } = (error ?? {}) as { code?: string; status?: number; name?: string; message?: string };
  // The database's own messages for players.
  if (code === 'P0001') return new StoreError('refused', message, { cause: error });
  if (Object.hasOwn(MESSAGES, code)) return new StoreError('refused', MESSAGES[code]!, { cause: error });
  if (BAD_VALUES.has(code)) return new StoreError('invalid', "That can't be saved. Check what you typed.", { cause: error });
  if (status === 429) return new StoreError('unavailable', BUSY, { cause: error });
  if (name === 'AuthRetryableFetchError' || status === 0 || /fetch|network|load failed|abort|timed? ?out/i.test(`${name} ${message}`)) {
    return new StoreError('unavailable', OFFLINE, { cause: error });
  }
  return new StoreError('unavailable', "That didn't work. Wait a moment, then try again.", { cause: error });
}
export const offline = () => new StoreError('unavailable', OFFLINE);

const watchers = new Set<() => void>();
export const watchLogin = (watcher: () => void) => {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
};
export const tellLogin = () => watchers.forEach((watcher) => watcher());

async function renew(): Promise<void> {
  const { error } = await server().auth.refreshSession().catch((e: unknown) => ({ error: e as { status?: number } }));
  const status = error?.status ?? 0;
  // Only a clear no counts. A lost connection or a busy server never logs anyone out.
  if (status < 400 || status >= 500 || status === 429) return;
  savedLogin.clear();
  tellLogin();
}

export async function ask<T extends { error: unknown; status?: number }>(request: PromiseLike<T>): Promise<T> {
  let answer: T;
  try {
    answer = await request;
  } catch (error) {
    throw explain(error);
  }
  if (answer.error) {
    // The server no longer takes this login. Renewing it works, or logs this device out.
    if (answer.status === 401 && savedLogin.exists()) await renew();
    throw explain(answer.error);
  }
  return answer;
}
