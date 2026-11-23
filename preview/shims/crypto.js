// Browser stand-in for node:crypto (only what server/util.js uses).
const rnd = (n) => { const a = new Uint8Array(n); (globalThis.crypto?.getRandomValues ? globalThis.crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 256); })); return a; };
export function randomInt(a, b) { const [lo, hi] = b === undefined ? [0, a] : [a, b]; return lo + Math.floor(Math.random() * (hi - lo)); }
export function randomBytes(n) {
  const bytes = rnd(n);
  return { toString(enc) {
    if (enc === 'hex') return [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('');
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } };
}
export default { randomInt, randomBytes };
