// THE EDITING ROOM — drag shuffled storyboard shots into the right order.
import { keyed, shuffleNotIdentity, speed } from './common.js';

export default {
  id: 'editing',
  title: 'THE EDITING ROOM',
  tagline: 'Fix it in post. Quickly.',
  scene: 'editing',
  bankType: 'sequence',
  howTo: ['The reels are scrambled!', 'Drag the shots into the right order (or tap two shots to swap them).', 'Hit PRINT IT when you\'re happy.'],
  duration: (rank) => [45, 45, 50, 55][Math.min(3, Math.floor(rank / 1.5))],

  create({ rng, drawQ }) {
    const q = drawQ('sequence');
    if (!q) return null;
    const [title, objective] = q.prompt.split(/:\s(.+)/);
    const cards = keyed(rng, q.choices);
    const shown = shuffleNotIdentity(rng, cards).map((c) => ({ key: c.key, panel: c.item }));
    return {
      qid: q.id, title, objective: objective || '', explanation: q.explanation,
      solution: cards.map((c) => c.key), // keys in correct order (server only)
      shown, answers: {},
    };
  },
  publicView(s) {
    return { title: s.title, objective: s.objective, shown: s.shown, answered: Object.keys(s.answers).length };
  },
  playerView(s, pid) {
    return { title: s.title, objective: s.objective, shown: s.shown, submitted: s.answers[pid]?.order ?? null };
  },
  input(s, pid, data, now) {
    if (s.answers[pid]) return false;
    const order = Array.isArray(data?.order) ? data.order.map(String) : null;
    if (!order || order.length !== s.solution.length) return false;
    if (new Set(order).size !== order.length || !order.every((k) => s.solution.includes(k))) return false;
    s.answers[pid] = { order, t: now };
    return true;
  },
  isDone: (s, pid) => !!s.answers[pid],
  score(s, pid) {
    const a = s.answers[pid];
    if (!a) return 0;
    const n = s.solution.length;
    const pos = a.order.filter((k, i) => s.solution[i] === k).length / n;
    let pairs = 0;
    for (let i = 0; i < n - 1; i++) {
      const j = s.solution.indexOf(a.order[i]);
      if (s.solution[j + 1] === a.order[i + 1]) pairs++;
    }
    const adj = pairs / (n - 1);
    const base = 0.5 * pos + 0.5 * adj;
    return base >= 0.999 ? 0.85 + 0.15 * speed(a.t, s) : base * 0.85;
  },
  reveal(s) {
    const byKey = Object.fromEntries(s.shown.map((c) => [c.key, c.panel]));
    const perfect = Object.values(s.answers).filter((a) => a.order.every((k, i) => s.solution[i] === k)).length;
    return { sequence: s.solution.map((k) => byKey[k]), explanation: s.explanation, perfect, total: Object.keys(s.answers).length, title: s.title };
  },
  bot(s, pid, rng, skill) {
    let order = s.solution.slice();
    if (rng() > skill) {
      const i = rng.int(order.length - 1);
      [order[i], order[i + 1]] = [order[i + 1], order[i]];
      if (rng() > skill) order = rng.shuffle(order);
    }
    return [{ order }];
  },
};
