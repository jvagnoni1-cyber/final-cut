// Small shared helpers for the server. No game rules live here.
import crypto from 'node:crypto';

/** Mulberry32 seeded PRNG — deterministic games are easier to test and to recover. */
export function makeRng(seed = crypto.randomInt(1, 2 ** 31)) {
  let a = seed >>> 0;
  const rng = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.int = (n) => Math.floor(rng() * n);
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  rng.chance = (p) => rng() < p;
  rng.shuffle = (arr) => {
    const a2 = arr.slice();
    for (let i = a2.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a2[i], a2[j]] = [a2[j], a2[i]];
    }
    return a2;
  };
  return rng;
}

export const sharedRng = makeRng();

// Room codes: no vowels (avoids spelling words), no ambiguous glyphs (0/O, 1/I/L).
const CODE_CHARS = 'BCDFGHJKMNPQRSTVWXZ';
export function makeRoomCode(existing) {
  for (let tries = 0; tries < 1000; tries++) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!existing.has(c)) return c;
  }
  throw new Error('Could not allocate room code');
}

export const token = (bytes = 18) => crypto.randomBytes(bytes).toString('base64url');
export const shortId = () => crypto.randomBytes(5).toString('hex');

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A modest blocklist for nicknames. Teachers can still rename/remove anyone;
// this only catches the obvious stuff before it reaches the projector.
const BLOCKED = ['fuck', 'shit', 'cunt', 'bitch', 'dick', 'cock', 'pussy', 'nigg', 'fag', 'slut', 'whore', 'rape', 'nazi', 'penis', 'vagina', 'wank', 'bastard', 'retard', 'arse', 'boob', 'sex', 'porn', 'twat', 'kys'];
export function cleanName(raw) {
  let name = String(raw ?? '')
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 14);
  const squashed = name.toLowerCase().replace(/[^a-z]/g, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's');
  const leet = name.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[^a-z]/g, '');
  if (BLOCKED.some((w) => squashed.includes(w) || leet.includes(w))) return null;
  return name.length ? name : null;
}

export function now() {
  return Date.now();
}
