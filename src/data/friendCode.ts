import { cleanFriendCode } from './checks';
import { StoreError } from './records';

/** What's wrong with a typed friend code, or null. Only the server knows whether it belongs to anyone. */
export function friendCodeProblem(typed: string): string | null {
  try {
    cleanFriendCode(typed);
    return null;
  } catch (error) {
    if (error instanceof StoreError) return error.message;
    throw error;
  }
}

/** The way codes are shown: `ABCD-EFGH`. */
export function showFriendCode(code: string): string {
  const clean = cleanFriendCode(code);
  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
}
