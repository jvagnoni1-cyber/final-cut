// GENRE PANIC — a hybrid-genre poster is coming apart. Swipe each convention
// card into the right genre bin, fast.
import { keyed, speed } from './common.js';

export default {
  id: 'genre',
  title: 'GENRE PANIC',
  tagline: 'The poster department mixed up two films. Sort it out.',
  scene: 'auditorium',
  bankType: 'sort',
  howTo: ['Cards fly off the poster one at a time.', 'Swipe or tap LEFT or RIGHT to sort each convention into its genre.', 'Accuracy counts most; speed is a bonus.'],
  duration: (rank) => (rank >= 3 ? 35 : 30),

  create({ rng, drawQ }) {
    const q = drawQ('sort');
    if (!q) return null;
    const cards = keyed(rng, q.choices).map((c) => ({ ...c, bin: q.correct.includes(c.index) ? 0 : 1 }));
    const deck = rng.shuffle(cards);
    return {
      qid: q.id, bins: q.media.bins, poster: q.media.poster || { title: 'UNTITLED', tagline: '', palette: 'dust' },
      explanation: q.explanation,
      deck: deck.map((c) => ({ key: c.key, text: c.item })),
      solution: Object.fromEntries(deck.map((c) => [c.key, c.bin])),
      answers: {},
    };
  },
  publicView(s) {
    const finished = Object.values(s.answers).filter((a) => a.done).length;
    return { bins: s.bins, poster: s.poster, deckSize: s.deck.length, answered: finished, cards: s.deck.map((c) => c.text) };
  },
  playerView(s, pid) {
    const a = s.answers[pid];
    return { bins: s.bins, poster: s.poster, deck: s.deck, sorted: a?.sorted ?? {}, done: !!a?.done };
  },
  input(s, pid, data, now) {
    const a = (s.answers[pid] ??= { sorted: {}, done: false });
    if (a.done) return false;
    const key = String(data?.key ?? '');
    const bin = Number(data?.bin);
    if (!(key in s.solution) || !(bin === 0 || bin === 1) || key in a.sorted) return false;
    a.sorted[key] = bin;
    if (Object.keys(a.sorted).length === s.deck.length) { a.done = true; a.t = now; }
    return true;
  },
  isDone: (s, pid) => !!s.answers[pid]?.done,
  score(s, pid) {
    const a = s.answers[pid];
    if (!a) return 0;
    const right = Object.entries(a.sorted).filter(([k, b]) => s.solution[k] === b).length;
    const acc = right / s.deck.length;
    return a.done ? acc * (0.85 + 0.15 * speed(a.t, s)) : acc * 0.85;
  },
  reveal(s) {
    const perCard = s.deck.map((c) => {
      const votes = Object.values(s.answers).filter((a) => c.key in a.sorted);
      const right = votes.filter((a) => a.sorted[c.key] === s.solution[c.key]).length;
      return { text: c.text, bin: s.solution[c.key], pct: votes.length ? Math.round((100 * right) / votes.length) : 0 };
    });
    return { bins: s.bins, perCard, explanation: s.explanation, poster: s.poster };
  },
  bot(s, pid, rng, skill) {
    return s.deck.map((c) => ({ key: c.key, bin: rng() < skill + 0.1 ? s.solution[c.key] : 1 - s.solution[c.key] }));
  },
};
