// CONTINUITY NIGHTMARE — two procedurally generated "takes" of the same set.
// Take 2 contains one continuity error. Tap where it is.
import { speed } from './common.js';

const PALETTE = ['#c8402f', '#2f74b5', '#3f9b5a', '#e2b33c', '#8a4fb3', '#e07b2e', '#e9e2cf', '#2a9d9a'];
const SUBTLE = { '#c8402f': '#d9663a', '#2f74b5': '#3f5fc0', '#3f9b5a': '#5aa04a', '#e2b33c': '#d9c24a', '#8a4fb3': '#a14fa3', '#e07b2e': '#e09a2e', '#e9e2cf': '#d8d0b8', '#2a9d9a': '#2f8fb0' };

const SLOTS = [
  { id: 'w1', x: 26, y: 24, kind: 'wall' },
  { id: 'w2', x: 62, y: 20, kind: 'wall' },
  { id: 'w3', x: 132, y: 16, kind: 'wall' },
  { id: 's1', x: 104, y: 37, kind: 'small' },
  { id: 's2', x: 119, y: 37, kind: 'small' },
  { id: 's3', x: 136, y: 37, kind: 'small' },
  { id: 't1', x: 24, y: 57, kind: 'small' },
  { id: 't2', x: 40, y: 57, kind: 'small' },
  { id: 't3', x: 56, y: 57, kind: 'small' },
  { id: 'f1', x: 9, y: 80, kind: 'floor' },
  { id: 'f2', x: 151, y: 80, kind: 'floor' },
];
const PROPS = {
  wall: ['painting', 'clock', 'window', 'poster', 'mirror'],
  small: ['cup', 'bottle', 'books', 'phone', 'vase', 'candle', 'radio', 'apple', 'trophy'],
  floor: ['plant', 'lamp', 'hatstand', 'umbrella'],
};
const RADIUS = { wall: 10, small: 7, floor: 10 };
const SETS = ['diner', 'office', 'parlour', 'kitchen'];

const CHANGES_BY_RANK = [
  ['missing', 'missing', 'move', 'facing'],
  ['missing', 'move', 'color', 'facing', 'scarf'],
  ['move', 'color', 'facing', 'scarf', 'hand'],
  ['color', 'subtle', 'hand', 'scarf', 'facing', 'shrink'],
];

const DESCRIBE = {
  missing: (p) => `The ${p} vanished between takes.`,
  move: (p) => `The ${p} jumped to a new position.`,
  color: (p) => `The ${p} changed colour.`,
  subtle: (p) => `The ${p} subtly shifted colour.`,
  shrink: (p) => `The ${p} shrank between takes.`,
  facing: () => 'Screen direction flipped: the actor now faces the other way.',
  scarf: () => 'Costume continuity: the actor\'s scarf changed colour.',
  hand: () => 'Prop continuity: the cup in the actor\'s hand disappeared.',
};

export default {
  id: 'continuity',
  title: 'CONTINUITY NIGHTMARE',
  tagline: 'Spot the blunder before the critics do.',
  scene: 'editing',
  howTo: ['Two takes of the same shot.', 'Something changed in TAKE 2.', 'Tap the mistake on your screen. Two attempts — first is worth more.'],
  duration: (rank) => [30, 30, 35, 40][Math.min(3, rank)],

  create({ rng, rank }) {
    const r = Math.min(3, Math.floor(rank / 1.5));
    const nProps = [6, 7, 8, 10][r];
    const slots = rng.shuffle(SLOTS).slice(0, nProps);
    const props = slots.map((s) => ({
      slot: s.id, kind: rng.pick(PROPS[s.kind]), x: s.x + (rng() * 4 - 2), y: s.y, size: s.kind,
      color: rng.pick(PALETTE), flip: rng.chance(0.5),
    }));
    // de-duplicate prop kinds so descriptions are unambiguous
    const seen = new Set();
    for (const p of props) {
      let tries = 0;
      while (seen.has(p.kind) && tries++ < 10) p.kind = rng.pick(PROPS[p.size]);
      seen.add(p.kind);
    }
    const actor = { x: 84 + rng() * 6, facing: rng.chance(0.5) ? 'left' : 'right', scarf: rng.pick(PALETTE), hat: rng.chance(0.5), cup: rng.chance(0.6), hand: 'right' };
    const set = rng.pick(SETS);
    const take1 = { set, props, actor };
    const take2 = JSON.parse(JSON.stringify(take1));

    let change = rng.pick(CHANGES_BY_RANK[r]);
    if (change === 'hand' && !actor.cup) change = 'scarf';
    let target, label;
    if (['missing', 'move', 'color', 'subtle', 'shrink'].includes(change)) {
      const i = rng.int(take2.props.length);
      const p = take2.props[i];
      label = p.kind;
      const rad = RADIUS[p.size];
      target = { x: p.x, y: p.size === 'wall' ? p.y : p.y - rad * 0.8, r: rad };
      if (change === 'missing') p.hidden = true;
      if (change === 'move') {
        // move to a free spot nearby, same surface height
        const dx = (rng.chance(0.5) ? 1 : -1) * (12 + rng() * 8);
        const oldX = p.x;
        p.x = Math.max(6, Math.min(154, p.x + dx));
        // Tapping either the new position or the now-empty old spot counts.
        target = { x: p.x, y: target.y, r: rad + 2, alt: { x: oldX, y: target.y } };
      }
      if (change === 'color') p.color = PALETTE.filter((c) => c !== p.color)[rng.int(PALETTE.length - 1)];
      if (change === 'subtle') p.color = SUBTLE[p.color] || '#999';
      if (change === 'shrink') p.scale = 0.7;
    } else {
      const a = take2.actor;
      label = 'actor';
      if (change === 'facing') { a.facing = a.facing === 'left' ? 'right' : 'left'; target = { x: a.x, y: 58, r: 16 }; }
      if (change === 'scarf') { a.scarf = PALETTE.filter((c) => c !== a.scarf)[rng.int(PALETTE.length - 1)]; target = { x: a.x, y: 52, r: 9 }; }
      if (change === 'hand') { a.cup = false; const hx = a.facing === 'right' ? a.x + 9 : a.x - 9; target = { x: hx, y: 60, r: 9 }; }
    }
    return { take1, take2, target, change, description: DESCRIBE[change](label), answers: {} };
  },

  publicView(s) {
    return { take1: s.take1, take2: s.take2, answered: Object.values(s.answers).filter((a) => a.done).length };
  },
  playerView(s, pid) {
    const a = s.answers[pid];
    return { take1: s.take1, take2: s.take2, taps: a?.taps?.map((t) => ({ x: t.x, y: t.y, hit: t.hit })) ?? [], done: !!a?.done };
  },
  input(s, pid, data, now) {
    const x = Number(data?.x), y = Number(data?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const a = (s.answers[pid] ??= { taps: [], done: false });
    if (a.done) return false;
    const d = Math.min(
      Math.hypot(x - s.target.x, y - s.target.y),
      s.target.alt ? Math.hypot(x - s.target.alt.x, y - s.target.alt.y) : Infinity,
    );
    const hit = d <= s.target.r + 3;
    a.taps.push({ x, y, hit, t: now });
    if (hit || a.taps.length >= 2) a.done = true;
    return true;
  },
  isDone: (s, pid) => !!s.answers[pid]?.done,
  score(s, pid) {
    const a = s.answers[pid];
    if (!a) return 0;
    const hitIdx = a.taps.findIndex((t) => t.hit);
    if (hitIdx < 0) return 0;
    const sp = speed(a.taps[hitIdx].t, s);
    return hitIdx === 0 ? 0.7 + 0.3 * sp : 0.5 + 0.15 * sp;
  },
  reveal(s) {
    const taps = Object.values(s.answers).flatMap((a) => a.taps.map((t) => ({ x: t.x, y: t.y, hit: t.hit })));
    const hits = Object.values(s.answers).filter((a) => a.taps.some((t) => t.hit)).length;
    return { target: s.target, description: s.description, taps: taps.slice(0, 80), hits, total: Object.keys(s.answers).length };
  },
  bot(s, pid, rng, skill) {
    const acts = [];
    for (let i = 0; i < 2; i++) {
      if (rng() < skill) acts.push({ x: s.target.x + (rng() - 0.5) * 4, y: s.target.y + (rng() - 0.5) * 4 });
      else acts.push({ x: rng() * 160, y: rng() * 90 });
    }
    return acts;
  },
};
