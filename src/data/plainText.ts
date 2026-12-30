// What counts as text: letters, numbers, marks and emoji from any language. Not control characters, stand-ins
// for pictures and files, broken characters, or invisible ones that hide or reorder what's written.
// Tabs and new lines are left out too, so only fields with several lines may have them.
const NOT_TEXT = /[\p{Cc}\p{Cs}\p{Co}\u061c\u180e\u200b\u200e\u200f\u2028\u2029\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffd]/u;
const EVERY = new RegExp(NOT_TEXT.source, 'gu');

export const isPlainText = (text: string) => !NOT_TEXT.test(text);
export const plainText = (text: string) => text.replace(EVERY, '');
