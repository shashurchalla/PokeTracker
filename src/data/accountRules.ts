// What an account's address, name and password can be. The server has the same rules and the last word.
// Each check returns what's wrong, written for players, or null.
import { LIMITS } from './records';

export const ACCOUNT_LIMITS = { email: 254, passwordLeast: 8, passwordMost: 72 } as const;

const EMAIL = /^[a-z0-9_](?:[a-z0-9._%+-]*[a-z0-9_+-])?@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
/** Made for examples, and the best known inboxes that anyone can open or that vanish. */
const NOT_REAL = new Set(
  ('example.com example.net example.org mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org sharklasers.com grr.la 10minutemail.com ' +
    '10minutemail.net temp-mail.org temp-mail.io tempmail.com tempmail.net tempmailo.com tempail.com yopmail.com yopmail.net trashmail.com trashmail.de ' +
    'throwawaymail.com getnada.com dispostable.com maildrop.cc mailnesia.com mintemail.com mohmal.com fakeinbox.com fakemail.net emailondeck.com moakt.com ' +
    'spamgourmet.com mytemp.email burnermail.io discard.email mailcatch.com tempr.email inboxkitten.com').split(' '),
);
const LETTER = 'A-Za-z0-9À-ÖØ-öø-ſ';
const NAME = new RegExp(`^[${LETTER}](?:[${LETTER} ._-]*[${LETTER}])?$`);
const STAFF = ['admin', 'administrator', 'mod', 'moderator', 'owner', 'staff', 'support', 'system', 'official', 'poketracker', 'pokétracker'];
const SPECIAL = '!@#$%^&*()_+-=[]{};\'\\:"|<>?,./`~';

export const cleanEmail = (email: string) => email.trim().toLowerCase();
export const cleanName = (name: string) => name.normalize('NFC').trim();

export function emailProblem(typed: string): string | null {
  const email = cleanEmail(typed);
  if (!email) return 'Enter your email address.';
  const fine = email.length <= ACCOUNT_LIMITS.email && email.indexOf('@') <= 64 && !email.includes('..') && EMAIL.test(email);
  if (!fine) return "That isn't an email address that can be used. It needs a name, an @ and an ending such as .com.";
  const parts = email.slice(email.indexOf('@') + 1).split('.');
  const fake = parts.some((_, i) => NOT_REAL.has(parts.slice(i).join('.'))) || /^(test|example|invalid|localhost|local|internal)$/.test(parts.at(-1)!);
  return fake ? 'Use your own email address. That one is made for examples or thrown away after use.' : null;
}

export function nameProblem(typed: string): string | null {
  const name = cleanName(typed);
  if (!name) return 'Enter a display name.';
  if (Array.from(name).length > LIMITS.displayName) return `A display name can be up to ${LIMITS.displayName} characters.`;
  if (!NAME.test(name)) return 'Use letters and numbers, with spaces, dots, dashes or underscores only in between.';
  if (name.includes('  ')) return 'Use one space at a time.';
  if (STAFF.includes(name.toLowerCase().replace(/[ ._-]/g, ''))) return "That name can't be used. Pick another.";
  return null;
}

/** What a new password has to have, and whether it does yet. */
export const passwordNeeds = (password: string) => [
  { need: `${ACCOUNT_LIMITS.passwordLeast} characters or more`, met: password.length >= ACCOUNT_LIMITS.passwordLeast },
  { need: 'A number', met: /[0-9]/.test(password) },
  { need: 'A capital letter', met: /[A-Z]/.test(password) },
  { need: 'A small letter', met: /[a-z]/.test(password) },
  { need: 'A special character, such as ! or ?', met: Array.from(password).some((c) => SPECIAL.includes(c)) },
];

export function passwordProblem(password: string): string | null {
  if (!password) return 'Enter a password.';
  if (passwordNeeds(password).some((n) => !n.met)) return 'Your password still needs something from the list.';
  // Anything past this many bytes would be ignored without a word.
  if (new TextEncoder().encode(password).length > ACCOUNT_LIMITS.passwordMost) return `A password can be up to ${ACCOUNT_LIMITS.passwordMost} characters.`;
  return null;
}
