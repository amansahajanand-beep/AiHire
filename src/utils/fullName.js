// Full-name rule for sign-up. The server applies the same rule (backend/app/names.py) and cannot be bypassed;
// this copy only gives instant feedback.
//
// A name is words made of letters (any alphabet, with accents/combining marks), joined by ONE space, hyphen or
// apostrophe: "Mary-Jane Watson", "O'Connor", "José García". Digits, symbols, doubled separators and a leading or
// trailing separator are refused. Spaces around the whole name are trimmed, not refused.

export const FULL_NAME_MESSAGE = 'Please enter a valid full name using letters, spaces, hyphens, or apostrophes.';

const WORD = '\\p{L}[\\p{L}\\p{M}]*';
const FULL_NAME = new RegExp(`^${WORD}(?:[ '\\u2019-]${WORD})*$`, 'u');

/** The name as it will be saved: surrounding whitespace removed. */
export const normaliseFullName = (name) => String(name ?? '').trim();

/** Returns an error message, or '' when the name is acceptable. */
export function validateFullName(name) {
  const text = normaliseFullName(name);
  if (text.length < 2 || text.length > 120 || !FULL_NAME.test(text)) return FULL_NAME_MESSAGE;
  return '';
}
