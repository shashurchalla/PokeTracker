// Accounts. Screens use `account` and nothing else for logging in.
import { cleanEmail, cleanName, emailProblem, nameProblem, passwordProblem } from './accountRules';
import { copies, savedLogin } from './localStore';
import { stopListening } from './live';
import { deletePictures } from './onlineStore';
import { StoreError } from './records';
import { ask, explain, offline, server, tellLogin, watchLogin } from './server';

export interface AccountDetails {
  email: string;
  /** Eight characters, shown as `ABCD-EFGH`. */
  friend_code: string;
}

const must = (problem: string | null) => {
  if (problem) throw new StoreError('invalid', problem);
};

/** While a password changes, the login is replaced by a new one. Screens shouldn't blink in between. */
let replacing = false;
let listening = false;

/** Goes by what's saved on this device, so the app still opens without a connection. The server checks every request itself. */
const isLoggedIn = () => replacing || savedLogin.exists();

/** Leaves nothing of the player's account on this device. */
async function forget() {
  stopListening();
  savedLogin.clear();
  await copies.clear();
  tellLogin();
}

export const account = {
  isLoggedIn,
  watch(watcher: () => void) {
    if (!listening) {
      listening = true;
      server().auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') tellLogin();
        if (event === 'SIGNED_OUT' && !replacing) void copies.clear();
      });
    }
    return watchLogin(watcher);
  },

  /** `pass` comes from the human check. The server refuses to sign up or log in without one. */
  async signUp(email: string, displayName: string, password: string, pass?: string): Promise<void> {
    must(nameProblem(displayName) ?? emailProblem(email) ?? passwordProblem(password));
    const { data } = await ask(
      server().auth.signUp({ email: cleanEmail(email), password, options: { captchaToken: pass, data: { display_name: cleanName(displayName) } } }),
    );
    // Only if emailed codes were ever switched on, which this app has no page for.
    if (!data.session) throw new StoreError('unavailable', "Your account can't be opened right now. Try again later.");
  },

  async logIn(email: string, password: string, pass?: string): Promise<void> {
    must(emailProblem(email) ?? (password ? null : 'Enter your password.'));
    await ask(server().auth.signInWithPassword({ email: cleanEmail(email), password, options: { captchaToken: pass } }));
  },

  /** Always logs this device out, with or without a connection. */
  async logOut(): Promise<void> {
    await server().auth.signOut({ scope: 'local' }).catch(() => {});
    await forget();
  },

  /** Every other device is logged out, in case someone else was using the account. */
  async changePassword(current: string, next: string, pass?: string): Promise<void> {
    must((current ? null : 'Enter the password you use now.') ?? passwordProblem(next));
    const { data } = await ask(server().auth.getSession());
    const email = data.session?.user.email;
    if (!email) throw offline();
    await ask(server().auth.updateUser({ password: next, current_password: current }));
    replacing = true;
    try {
      await server().auth.signOut({ scope: 'global' }).catch(() => {});
      await ask(server().auth.signInWithPassword({ email, password: next, options: { captchaToken: pass } }));
    } catch {
      // The password did change, so all that's left is to log in with it.
      await forget();
    } finally {
      replacing = false;
      tellLogin();
    }
  },

  /** For good. The password is checked by logging in again, so it only ever goes to the login server. */
  async deleteAccount(password: string, pass?: string): Promise<void> {
    must(password ? null : 'Enter your password.');
    const { data } = await ask(server().auth.getSession());
    const user = data.session?.user;
    if (!user?.email) throw offline();
    await ask(server().auth.signInWithPassword({ email: user.email, password, options: { captchaToken: pass } }));
    await deletePictures(user.id);
    await ask(server().rpc('delete_account'));
    await forget();
  },

  async details(): Promise<AccountDetails> {
    const { data } = await ask(server().auth.getSession());
    if (!data.session) throw offline();
    const { id, email = '' } = data.session.user;
    const { data: profile } = await ask(server().from('profiles').select('friend_code').eq('id', id).single());
    return { email, friend_code: (profile as { friend_code: string }).friend_code };
  },

  /** Sends what went wrong to the developer. Addresses are taken out, and only the first part of the page's own is sent. */
  async report(error: unknown, page: string): Promise<void> {
    const hide = (text: string) => text.replace(/[^\s"'<>(]+@[^\s"'<>)]+/g, '(address)');
    const { name, message, stack } = error instanceof Error ? error : { name: 'Unknown', message: String(error), stack: '' };
    try {
      await ask(server().rpc('report_error', { p_message: hide(`${name}: ${message}`), p_stack: hide(stack ?? ''), p_page: page.match(/^\/[a-z-]*/)?.[0] ?? '/', p_version: null }));
    } catch (e) {
      throw explain(e);
    }
  },
};
