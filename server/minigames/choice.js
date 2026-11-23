// Four bank-driven minigames that share a "pick" core but each add their own
// mechanic and presentation:
//   SOUND DESIGN DISASTER — audio cue on the projector; push up the right fader.
//   THE MISSING SHOT      — drag the right storyboard panel into the gap.
//   THE UNRELIABLE NARRATOR — find the lie, then WAGER your confidence (1×–3×).
//   SCRIPT DOCTOR         — red-pen the weak drafts one by one; strike the good one and you're out.
import { keyed, speed } from './common.js';

function baseCreate(type, { rng, drawQ }) {
  const q = drawQ(type);
  if (!q) return null;
  const cards = keyed(rng, q.choices);
  const shown = rng.shuffle(cards);
  return {
    qid: q.id, prompt: q.prompt, media: q.media, explanation: q.explanation,
    options: shown.map((c) => ({ key: c.key, text: c.item })),
    correctKey: cards[q.correct[0]].key,
    answers: {},
  };
}
const countBy = (s) => {
  const tally = Object.fromEntries(s.options.map((o) => [o.key, 0]));
  for (const a of Object.values(s.answers)) if (a.choice && a.choice in tally) tally[a.choice]++;
  return tally;
};

function pickGame(meta) {
  return {
    ...meta,
    create: (ctx) => baseCreate(meta.bankType, ctx),
    publicView: (s) => ({ prompt: s.prompt, media: s.media, options: s.options, answered: Object.keys(s.answers).length }),
    playerView: (s, pid) => ({ prompt: s.prompt, media: s.media, options: s.options, choice: s.answers[pid]?.choice ?? null }),
    input(s, pid, data, now) {
      if (s.answers[pid]) return false;
      const choice = String(data?.choice ?? '');
      if (!s.options.some((o) => o.key === choice)) return false;
      s.answers[pid] = { choice, t: now };
      return true;
    },
    isDone: (s, pid) => !!s.answers[pid],
    score(s, pid) {
      const a = s.answers[pid];
      return a && a.choice === s.correctKey ? 0.75 + 0.25 * speed(a.t, s) : 0;
    },
    reveal: (s) => ({ correctKey: s.correctKey, explanation: s.explanation, tally: countBy(s), media: s.media, prompt: s.prompt, options: s.options }),
    bot: (s, pid, rng, skill) => [{ choice: rng() < skill ? s.correctKey : rng.pick(s.options).key }],
  };
}

export const sound = pickGame({
  id: 'sound',
  title: 'SOUND DESIGN DISASTER',
  tagline: 'The audio track got mangled. Fix the mix.',
  scene: 'booth',
  bankType: 'sound',
  howTo: ['Listen to the cue on the big screen (captions shown too).', 'Push up the fader for the best answer.', 'Tap ▶ on your device to replay it with headphones.'],
  duration: () => 30,
});

export const missing = pickGame({
  id: 'missing',
  title: 'THE MISSING SHOT',
  tagline: 'Someone lost a shot. Find it before the premiere.',
  scene: 'editing',
  bankType: 'missing',
  howTo: ['A sequence has a gap.', 'Drag the right shot into the gap (or tap it).', 'Think about continuity, eyelines and story.'],
  duration: (rank) => (rank >= 3 ? 35 : 30),
});

export const narrator = {
  ...pickGame({
    id: 'narrator',
    title: 'THE UNRELIABLE NARRATOR',
    tagline: 'Two truths. One lie. How sure are you?',
    scene: 'auditorium',
    bankType: 'narrator',
    howTo: ['The projectionist reads three statements.', 'Pick the LIE.', 'Then wager: 1×, 2× or 3×. Big wagers win big — or cost you.'],
    duration: () => 30,
  }),
  input(s, pid, data, now) {
    if (s.answers[pid]) return false;
    const choice = String(data?.choice ?? '');
    const wager = [1, 2, 3].includes(Number(data?.wager)) ? Number(data.wager) : 1;
    if (!s.options.some((o) => o.key === choice)) return false;
    s.answers[pid] = { choice, wager, t: now };
    return true;
  },
  score(s, pid) {
    const a = s.answers[pid];
    if (!a) return 0;
    if (a.choice === s.correctKey) return [0, 0.6, 0.8, 1][a.wager];
    return [0, 0.3, 0.15, 0][a.wager];
  },
  bonusPoints(s, pid, score) {
    const a = s.answers[pid];
    if (a && a.choice !== s.correctKey && a.wager === 3) return -200;
    return Math.round(600 * score);
  },
  reveal(s) {
    const wagers = { 1: 0, 2: 0, 3: 0 };
    for (const a of Object.values(s.answers)) wagers[a.wager]++;
    return { correctKey: s.correctKey, explanation: s.explanation, tally: countBy(s), wagers, options: s.options };
  },
  bot: (s, pid, rng, skill) => [{ choice: rng() < skill ? s.correctKey : rng.pick(s.options).key, wager: 1 + rng.int(3) }],
};

export const script = {
  ...pickGame({
    id: 'script',
    title: 'SCRIPT DOCTOR',
    tagline: 'The writers are on strike. You have a red pen.',
    scene: 'booth',
    bankType: 'script',
    howTo: ['Read the scene and the flagged line.', 'Strike out the WEAK revisions one at a time.', 'Strike the strongest draft by mistake and you\'re fired.'],
    duration: () => 40,
  }),
  playerView(s, pid) {
    const a = s.answers[pid];
    return { prompt: s.prompt, media: s.media, options: s.options, struck: a?.struck ?? [], fired: !!a?.fired, done: !!a?.done };
  },
  publicView: (s) => ({ prompt: s.prompt, media: s.media, options: s.options, answered: Object.values(s.answers).filter((a) => a.done).length }),
  input(s, pid, data, now) {
    const a = (s.answers[pid] ??= { struck: [], fired: false, done: false });
    if (a.done) return false;
    const key = String(data?.strike ?? '');
    if (!s.options.some((o) => o.key === key) || a.struck.includes(key)) return false;
    a.struck.push(key);
    if (key === s.correctKey) { a.fired = true; a.done = true; a.t = now; }
    else if (a.struck.length === s.options.length - 1) { a.done = true; a.t = now; }
    return true;
  },
  isDone: (s, pid) => !!s.answers[pid]?.done,
  score(s, pid) {
    const a = s.answers[pid];
    if (!a) return 0;
    const good = a.struck.filter((k) => k !== s.correctKey).length / (s.options.length - 1);
    if (a.fired || !a.done) return good * 0.45;
    return 0.7 + 0.3 * speed(a.t, s);
  },
  reveal(s) {
    const fired = Object.values(s.answers).filter((a) => a.fired).length;
    const saved = Object.values(s.answers).filter((a) => a.done && !a.fired).length;
    return { correctKey: s.correctKey, explanation: s.explanation, fired, saved, options: s.options, media: s.media };
  },
  bot(s, pid, rng, skill) {
    const wrong = rng.shuffle(s.options.filter((o) => o.key !== s.correctKey).map((o) => o.key));
    const acts = [];
    for (const k of wrong) {
      if (rng() > skill + 0.1) { acts.push({ strike: s.correctKey }); break; }
      acts.push({ strike: k });
    }
    return acts;
  },
};
