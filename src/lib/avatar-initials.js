/**
 * Initials for the avatar placeholder (users without a photo). The mobile app has the same function
 * (`src/lib/avatar-initials.ts`): keep both in sync.
 *
 * - nombre + apellido → first letter of each ("Ana", "Béjar" → "AB").
 * - no apellido → first two letters of nombre ("Ana" → "AN").
 * - no nombre → first two letters of the username ("dani_v" → "DA").
 * - nothing usable → "?".
 *
 * Only "real" characters count: letters (any script) and digits. Emojis, symbols, punctuation, spaces and combining
 * marks are skipped ("🎮 Dani" → "D…"), and accents are kept as one letter (NFC: "Álvaro" → "Á", even when typed
 * as A + combining accent). No Unicode property regexes (\p{L}): the app's JavaScript engine must not depend on them.
 */

/** Emoji, pictographs and symbol blocks (plus joiners and variation selectors) never count as a letter. */
function isSymbol(code) {
  return (
    (code >= 0x2000 && code <= 0x2bff) || // punctuation, ZWJ, arrows, math, technical, dingbats, misc symbols
    (code >= 0x3000 && code <= 0x303f) || // CJK punctuation
    (code >= 0xfe00 && code <= 0xfe0f) || // variation selectors
    (code >= 0xfe30 && code <= 0xfe4f) || // CJK compatibility forms
    (code >= 0x1f000 && code <= 0x1faff) || // emoji, pictographs, flags
    code >= 0xe0000 //                         tags, variation selectors supplement
  );
}

/** A letter or digit: cased letters (Latin, Greek, Cyrillic…), digits, or an uncased script (CJK, Arabic…). */
function isRealChar(ch) {
  if (ch >= '0' && ch <= '9') return true;
  if (ch.toLowerCase() !== ch.toUpperCase()) return true;
  const code = ch.codePointAt(0);
  return code >= 0x0590 && !isSymbol(code);
}

/** Uppercase one character, unless that turns it into several ("ß" → "SS"). */
function upper(ch) {
  const u = ch.toUpperCase();
  return Array.from(u).length === 1 ? u : ch;
}

/** The first `count` real characters of `text`, uppercased. */
function firstChars(text, count) {
  if (typeof text !== 'string') return '';
  let out = '';
  let found = 0;
  // Array.from splits by code point, so an emoji's surrogate pair is never cut in half.
  for (const ch of Array.from(text.normalize('NFC'))) {
    if (!isRealChar(ch)) continue;
    out += upper(ch);
    if (++found === count) break;
  }
  return out;
}

export function avatarInitials({ nombre, apellido, username } = {}) {
  const first = firstChars(nombre, 1);
  const last  = firstChars(apellido, 1);
  if (first && last) return first + last;
  if (first) return firstChars(nombre, 2);
  return firstChars(username, 2) || '?';
}
