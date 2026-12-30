// Checks every value before it's saved, on the device or online. The database has the same rules and the last word there.
import { wholePicture } from './pictureInfo';
import { isPlainText } from './plainText';
import { CARTRIDGE_COLORS, LIMITS, PATTERNS, StoreError } from './records';
import type { CartridgeColor, CustomGameData, RunRule } from './records';

export const refuse = (message: string) => new StoreError('refused', message);
export const invalid = (message: string) => new StoreError('invalid', message);
const lengthOf = (text: string) => Array.from(text).length;

export function cleanText(value: unknown, max: number, what: string): string {
  if (typeof value !== 'string') throw invalid(`${what} must be text.`);
  const text = value.trim();
  if (!text) throw invalid(`${what} can't be empty.`);
  if (lengthOf(text) > max) throw invalid(`${what} can be up to ${max} characters.`);
  if (!isPlainText(text)) throw invalid(`${what} has something in it that isn't text.`);
  return text;
}

/** Empty text is saved as nothing. */
export function optionalText(value: string | null | undefined, max: number, what: string): string | null {
  return value == null || (typeof value === 'string' && !value.trim()) ? null : cleanText(value, max, what);
}

export function matching(value: unknown, pattern: RegExp, what: string): string {
  if (typeof value !== 'string' || !pattern.test(value)) throw invalid(`${what} isn't valid.`);
  return value;
}

export function checkColor(color: unknown): CartridgeColor | null {
  const found = color === null ? null : CARTRIDGE_COLORS.find((c) => c === color);
  if (found === undefined) throw invalid("That color isn't one of the choices.");
  return found;
}

export function checkLevel(level: number | null | undefined): number | null {
  if (level == null) return null;
  if (!Number.isInteger(level) || level < LIMITS.minLevel || level > LIMITS.maxLevel) {
    throw invalid(`Level must be a whole number from ${LIMITS.minLevel} to ${LIMITS.maxLevel}.`);
  }
  return level;
}

export function checkYesNo(value: unknown): boolean {
  if (typeof value !== 'boolean') throw invalid('That has to be yes or no.');
  return value;
}

export function checkLiving(state: unknown): 'team' | 'box' {
  if (state !== 'team' && state !== 'box') throw invalid('A Pokémon can only be moved to the team or the box.');
  return state;
}

/** Spaces, dashes and small letters are fine to type. */
export function cleanFriendCode(typed: unknown): string {
  const code = typeof typed === 'string' ? typed.replace(/[\s-]/g, '').toUpperCase() : '';
  if (!PATTERNS.friendCode.test(code)) throw invalid('A friend code has 8 letters and numbers.');
  return code;
}

export function checkGameData(data: CustomGameData): CustomGameData {
  if (typeof data !== 'object' || data === null || Array.isArray(data) || !Array.isArray(data.stops)) {
    throw invalid("This game's data isn't valid.");
  }
  const json = JSON.stringify(data);
  if (new TextEncoder().encode(json).length >= LIMITS.customGameBytes) throw invalid('This game is too large to save.');
  return JSON.parse(json) as CustomGameData;
}

export function checkRule(runId: string, rule: { rule_key: string; label?: string | null; enabled?: boolean }): RunRule {
  return {
    run_id: runId,
    rule_key: matching(rule.rule_key, PATTERNS.ruleKey, 'That rule'),
    label: rule.label == null ? null : cleanText(rule.label, LIMITS.ruleLabel, 'A rule'),
    enabled: rule.enabled ?? true,
  };
}

/** Looks at what's in the picture, not only what it says it is. */
export async function checkPicture(picture: Blob): Promise<ArrayBuffer> {
  if (!/^image\/(webp|jpeg|png)$/.test(picture.type)) throw invalid("That picture can't be used.");
  if (picture.size > LIMITS.thumbnailBytes) throw invalid('That picture is too large.');
  const data = await picture.arrayBuffer();
  const info = wholePicture(new Uint8Array(data));
  if (info?.type !== picture.type || Math.max(info.width, info.height) > LIMITS.thumbnailSide) throw invalid("That picture can't be used.");
  return data;
}

export function checkRunStyle(style: unknown, online = false): void {
  if (style === 'linklock' && online) return;
  if (style === 'linklock') throw refuse("Linklocks aren't available yet.");
  if (!['normal', 'nuzlocke', 'custom'].includes(style as string)) throw invalid("That play style isn't valid.");
}

export function checkRules(runId: string, rules: Parameters<typeof checkRule>[1][]): RunRule[] {
  const checked = rules.map((rule) => checkRule(runId, rule));
  if (new Set(checked.map((r) => r.rule_key)).size !== checked.length) throw invalid('A rule is listed twice.');
  return checked;
}

export function checkFinished(at: string | null): string | null {
  if (at !== null && Number.isNaN(Date.parse(at))) throw invalid("That date isn't valid.");
  return at;
}

export function toBase64(data: ArrayBuffer): string {
  let text = '';
  for (const byte of new Uint8Array(data)) text += String.fromCharCode(byte);
  return btoa(text);
}

export function fromBase64(text: string): ArrayBuffer {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
}
