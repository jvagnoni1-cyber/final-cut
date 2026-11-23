// FOCUS PULL — a simulated lens. Slide the focus ring until the cued subject
// is sharp, then LOCK. Advanced levels demand a rack focus between subjects.
import { speed } from './common.js';

const SCENES = [
  {
    set: 'study', subjects: [
      { id: 'candle', label: 'the CANDLE', x: 28, y: 62, scale: 1.25, kind: 'candle' },
      { id: 'detective', label: 'the DETECTIVE', x: 82, y: 54, scale: 0.9, kind: 'person' },
      { id: 'door', label: 'the figure in the DOORWAY', x: 132, y: 46, scale: 0.55, kind: 'silhouette' },
    ],
    cues: [
      ['candle', 'The candle flickers — something has disturbed the air.'],
      ['door', 'A shape appears behind her. Rack focus to the DOORWAY.'],
      ['detective', 'She realises the truth. Pull focus to the DETECTIVE.'],
    ],
  },
  {
    set: 'cafe', subjects: [
      { id: 'phone', label: 'the PHONE', x: 34, y: 66, scale: 1.3, kind: 'phone' },
      { id: 'friend', label: 'the FRIEND', x: 92, y: 52, scale: 0.85, kind: 'person' },
      { id: 'stranger', label: 'the STRANGER by the window', x: 136, y: 47, scale: 0.55, kind: 'silhouette' },
    ],
    cues: [
      ['phone', 'The phone buzzes on the table: "DON\'T TURN AROUND."'],
      ['stranger', 'Who sent it? Rack focus to the STRANGER by the window.'],
      ['friend', 'Her friend leans in: "Are you okay?" Pull focus to the FRIEND.'],
    ],
  },
  {
    set: 'garden', subjects: [
      { id: 'rose', label: 'the ROSE', x: 26, y: 64, scale: 1.3, kind: 'rose' },
      { id: 'gardener', label: 'the GARDENER', x: 86, y: 54, scale: 0.85, kind: 'person' },
      { id: 'house', label: 'the HOUSE', x: 136, y: 40, scale: 0.6, kind: 'house' },
    ],
    cues: [
      ['rose', 'Open on the single rose — a clue in plain sight.'],
      ['house', 'A light switches on upstairs. Rack focus to the HOUSE.'],
      ['gardener', 'The gardener freezes, shears in hand. Pull focus to the GARDENER.'],
    ],
  },
  {
    set: 'station', subjects: [
      { id: 'ticket', label: 'the TICKET', x: 30, y: 66, scale: 1.3, kind: 'ticket' },
      { id: 'traveller', label: 'the TRAVELLER', x: 88, y: 53, scale: 0.85, kind: 'person' },
      { id: 'clock', label: 'the station CLOCK', x: 136, y: 30, scale: 0.6, kind: 'clock' },
    ],
    cues: [
      ['ticket', 'A one-way ticket, dropped on the bench.'],
      ['clock', 'The train is due. Rack focus to the CLOCK.'],
      ['traveller', 'Too late. Pull focus to the TRAVELLER\'s face.'],
    ],
  },
];
const DEPTHS = [12, 50, 88]; // focus distance ring position for near / mid / far

export default {
  id: 'focus',
  title: 'FOCUS PULL',
  tagline: 'You are the 1st AC. The director is watching. Don\'t blur it.',
  scene: 'booth',
  howTo: ['Drag the focus ring until the cued subject is SHARP.', 'Hit LOCK FOCUS.', 'Higher levels: follow the story and rack focus to the next subject.'],
  duration: (rank) => [25, 30, 35, 40][Math.min(3, Math.floor(rank / 1.5))],

  create({ rng, rank }) {
    const sc = rng.pick(SCENES);
    const order = rng.shuffle([0, 1, 2]);
    const subjects = sc.subjects.map((s, i) => ({ ...s, depth: DEPTHS[i] + Math.round(rng() * 8 - 4) }));
    void order;
    const nSteps = rank <= 1 ? 1 : rank <= 3 ? 2 : 3;
    const cues = rng.shuffle(sc.cues).slice(0, nSteps).map(([target, cue]) => ({ target, cue }));
    const tol = [26, 22, 19, 17, 15, 14][Math.min(5, rank)];
    return { set: sc.set, subjects, cues, tol, start: rng() < 0.5 ? 0 : 100, answers: {} };
  },
  publicView(s) {
    const locks = Object.values(s.answers).flatMap((a) => a.locks.map((l) => l.v));
    return { set: s.set, subjects: s.subjects.map(({ depth, ...rest }) => rest), cues: s.cues.map((c) => c.cue), answered: Object.values(s.answers).filter((a) => a.done).length, locks };
  },
  playerView(s, pid) {
    const a = s.answers[pid];
    // Depths are needed client-side for the live blur simulation; the *target* stays hidden behind the narrative cue.
    return { set: s.set, subjects: s.subjects, cues: s.cues.map((c) => c.cue), step: a?.locks.length ?? 0, done: !!a?.done, start: s.start };
  },
  input(s, pid, data, now) {
    const a = (s.answers[pid] ??= { locks: [], done: false });
    if (a.done) return false;
    const v = Number(data?.value);
    if (!Number.isFinite(v) || v < 0 || v > 100) return false;
    a.locks.push({ v, t: now });
    if (a.locks.length >= s.cues.length) { a.done = true; a.t = now; }
    return true;
  },
  isDone: (s, pid) => !!s.answers[pid]?.done,
  score(s, pid) {
    const a = s.answers[pid];
    if (!a) return 0;
    let acc = 0;
    s.cues.forEach((c, i) => {
      const lock = a.locks[i];
      if (!lock) return;
      const depth = s.subjects.find((x) => x.id === c.target).depth;
      acc += Math.max(0, 1 - Math.abs(lock.v - depth) / s.tol);
    });
    acc /= s.cues.length;
    return a.done ? acc * (0.85 + 0.15 * speed(a.t, s)) : acc * 0.85;
  },
  reveal(s) {
    const targets = s.cues.map((c) => ({ ...c, depth: s.subjects.find((x) => x.id === c.target).depth }));
    const sharp = Object.values(s.answers).filter((a) => a.done && a.locks.every((l, i) => Math.abs(l.v - targets[i].depth) < s.tol / 2)).length;
    return { targets, sharp, total: Object.keys(s.answers).length, locks: Object.values(s.answers).flatMap((a) => a.locks.map((l) => l.v)), set: s.set, subjects: s.subjects };
  },
  bot(s, pid, rng, skill) {
    return s.cues.map((c) => {
      const depth = s.subjects.find((x) => x.id === c.target).depth;
      const err = (1 - skill) * 40 * (rng() - 0.5) * 2;
      return { value: Math.max(0, Math.min(100, depth + err)) };
    });
  },
};
