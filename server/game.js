// FINAL CUT — authoritative game engine.
//
// All game state lives in `this.s`, a plain JSON object, so a room can be
// snapshotted to disk and restored (paused) after a server restart.
// Phase transitions are decided by name in advance(), never by closures.
//
//   LOBBY → INTRO → ROUND_INTRO → [TWIST → [DIRECTORS_PICK]] → QUESTION ⇄ REVEAL
//         → CHALLENGE_INTRO → CHALLENGE → CHALLENGE_REVEAL → [SECOND TAKE QUESTION → REVEAL]
//         → RESULTS → (next ROUND_INTRO | FINALE_INTRO) → FINALE_QUESTION ⇄ FINALE_REVEAL → WINNER
import { draw } from './bank.js';
import { MINIGAMES, PASS } from './minigames/index.js';
import { makeVisualQuestion } from './visual.js';
import { LINES, pick, fill } from './lines.js';
import { makeRng } from './util.js';

export const LEVEL_RANK = { y9: 0, y10: 1, y11g: 2, y11a: 3, y12g: 4, y12a: 5 };
const TWISTS = ['DOUBLE_FEATURE', 'DIRECTORS_CUT', 'SECOND_TAKE', 'SILENT_FILM', 'PLOT_TWIST'];
const PLOTS = ['ALL_AT_RISK', 'GHOST_WRITERS', 'MERCY_EDIT'];
export const REVIVE_FRAGMENTS = 3;

const BASE_DUR = {
  INTRO: 26, ROUND_INTRO: 5, TWIST: 7, DIRECTORS_PICK: 14, REVEAL: 9, CHALLENGE_INTRO: 10,
  CHALLENGE_REVEAL: 11, RESULTS: 11, FINALE_INTRO: 20, FINALE_QUESTION: 22, FINALE_REVEAL: 8,
};

export class Game {
  constructor(room, saved = null) {
    this.room = room;
    this.timer = null;
    this.s = saved || this.fresh();
    this.rng = makeRng(this.s.seed + this.s.phaseId * 7919);
  }

  fresh() {
    return {
      seed: Math.floor(Math.random() * 2 ** 30), phase: 'LOBBY', phaseId: 0, endsAt: null, durationMs: 0,
      paused: false, remainingMs: 0, pausedAt: null, round: 0, plan: [], qInRound: 0, qNumber: 0, used: [],
      current: null, challenge: null, finale: null, pendingCuts: [], directors: null, line: null, results: null,
      lastRoundTwist: null, stats: {}, startedAt: null,
    };
  }

  // ───────────── helpers ─────────────
  get settings() { return this.room.settings; }
  get players() { return [...this.room.players.values()].filter((p) => !p.removed); }
  get rank() {
    const ranks = this.settings.levels.map((l) => LEVEL_RANK[l] ?? 0);
    return Math.round(ranks.reduce((a, b) => a + b, 0) / ranks.length);
  }
  now() { return Date.now(); }
  scale(sec) { return Math.max(40, sec * 1000 * (this.settings.timeScale || 1)); }
  living() { return this.players.filter((p) => p.alive); }
  stat(pid) {
    return (this.s.stats[pid] ??= { correct: 0, wrong: 0, answerMs: [], cuts: 0, revives: 0, bestGame: 0, fragmentsTotal: 0, rankBeforeFinale: null });
  }
  say(key, vars = {}, list = null) {
    const options = list || LINES[key];
    if (!options) return;
    const text = fill(Array.isArray(options) ? pick(this.rng, options) : options, vars);
    this.s.line = { key, text, at: this.now(), id: (this.s.line?.id || 0) + 1 };
  }
  sayLines(key, arr) {
    this.s.line = { key, text: arr[0], lines: arr, at: this.now(), id: (this.s.line?.id || 0) + 1 };
  }

  // ───────────── timer & phase ─────────────
  go(phase, seconds, extra = {}) {
    Object.assign(this.s, extra);
    this.s.phase = phase;
    this.s.phaseId++;
    this.rng = makeRng(this.s.seed + this.s.phaseId * 7919);
    const ms = seconds == null ? null : this.scale(seconds);
    this.s.durationMs = ms ?? 0;
    this.s.endsAt = ms == null ? null : this.now() + ms;
    this.s.phaseStartedAt = this.now();
    if (this.s.paused) { this.s.remainingMs = ms ?? 0; this.s.endsAt = null; }
    this.schedule();
    this.room.onPhase(phase);
  }
  schedule() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.s.paused || this.s.endsAt == null) return;
    const id = this.s.phaseId;
    this.timer = setTimeout(() => {
      if (this.s.phaseId !== id) return;
      try { this.advance(); } catch (e) {
        // Never let one bad question or minigame freeze or crash a live class: log it and move on.
        console.error('[game advance]', e);
        try { if (this.s.phaseId === id && !['LOBBY', 'WINNER'].includes(this.s.phase)) { this.s.endsAt = this.now() + 2000; this.schedule(); } } catch { /* give up quietly */ }
      }
    }, Math.max(0, this.s.endsAt - this.now()));
  }
  /** Shorten the current phase (everyone answered). */
  hurry(ms = 1200) {
    if (this.s.paused || this.s.endsAt == null) return;
    const target = this.now() + Math.max(30, ms * (this.settings.timeScale || 1));
    if (target < this.s.endsAt) { this.s.endsAt = target; this.schedule(); this.room.dirty(); }
  }
  pause() {
    if (this.s.paused || this.s.phase === 'LOBBY' || this.s.phase === 'WINNER') return;
    this.s.paused = true;
    this.s.pausedAt = this.now();
    this.s.remainingMs = this.s.endsAt == null ? 0 : Math.max(0, this.s.endsAt - this.now());
    this.s.endsAt = null;
    this.schedule();
    this.say('pause');
    this.room.dirty(true);
  }
  resume() {
    if (!this.s.paused) return;
    const pausedFor = this.now() - (this.s.pausedAt || this.now());
    this.s.paused = false;
    this.s.endsAt = this.now() + Math.max(this.scale(3), this.s.remainingMs || 0);
    // keep speed bonuses fair across a pause
    if (this.s.current?.startedAt) this.s.current.startedAt += pausedFor;
    if (this.s.challenge?.state?.startedAt) this.s.challenge.state.startedAt += pausedFor;
    this.say('resume');
    this.schedule();
    this.room.dirty(true);
  }
  extend(sec = 15) {
    if (this.s.paused) { this.s.remainingMs += sec * 1000; }
    else if (this.s.endsAt) { this.s.endsAt += sec * 1000; this.schedule(); }
    if (this.s.current) this.s.current.durationMs += sec * 1000;
    if (this.s.challenge?.state) this.s.challenge.state.durationMs += sec * 1000;
    this.room.dirty(true);
  }
  skip() {
    if (this.s.phase === 'LOBBY' || this.s.phase === 'WINNER') return;
    if (this.s.paused) { this.s.paused = false; }
    this.advance();
  }
  stop() { clearTimeout(this.timer); this.timer = null; }

  // ───────────── start & plan ─────────────
  start() {
    // Students who left the lobby before the start don't keep a seat (or show up as absent all game).
    for (const [id, p] of this.room.players) if (!p.isBot && !p.connected) this.room.players.delete(id);
    const st = this.settings;
    const rounds = { short: 3, standard: 5, extended: 7 }[st.mode] || 5;
    const games = Object.keys(MINIGAMES).filter((g) => !st.disabledMinigames.includes(g));
    if (!games.length) games.push('continuity');
    const order = [];
    while (order.length < rounds) {
      const batch = this.rng.shuffle(games);
      if (order.length && batch[0] === order[order.length - 1] && batch.length > 1) batch.push(batch.shift());
      order.push(...batch);
    }
    const twists = TWISTS.filter((t) => !st.disabledTwists.includes(t));
    const plan = [];
    let prevTwist = null;
    for (let r = 0; r < rounds; r++) {
      let twist = null;
      if (r > 0 && twists.length && this.rng() < 0.65) {
        const opts = twists.filter((t) => t !== prevTwist);
        twist = this.rng.pick(opts.length ? opts : twists);
      }
      prevTwist = twist;
      plan.push({ questions: twist === 'DOUBLE_FEATURE' ? 2 : r % 2 === 0 ? 2 : 3, minigame: order[r], twist, plot: twist === 'PLOT_TWIST' ? this.rng.pick(PLOTS) : null });
    }
    // Guarantee a little chaos in every game with more than two rounds.
    if (rounds > 2 && twists.length && !plan.some((p) => p.twist)) {
      plan[1].twist = this.rng.pick(twists);
      if (plan[1].twist === 'PLOT_TWIST') plan[1].plot = this.rng.pick(PLOTS);
      if (plan[1].twist === 'DOUBLE_FEATURE') plan[1].questions = 2;
    }
    for (const p of this.players) {
      Object.assign(p, { score: 0, alive: true, atRisk: false, fragments: 0, finalePos: 0 });
    }
    this.s = { ...this.fresh(), seed: this.s.seed, phaseId: this.s.phaseId, plan, startedAt: this.now(), recent: [...this.room.bank.recentIds()] };
    this.sayLines('intro', LINES.intro);
    this.go('INTRO', BASE_DUR.INTRO);
  }

  // ───────────── state machine ─────────────
  advance() {
    if (this.s.paused) return;
    const s = this.s;
    switch (s.phase) {
      case 'INTRO':
        return this.startRound();
      case 'ROUND_INTRO': {
        const r = s.plan[s.round];
        if (r.twist) return this.startTwist(r);
        return this.askQuestion();
      }
      case 'TWIST':
        if (s.plan[s.round].twist === 'DIRECTORS_CUT' && s.directors) return this.go('DIRECTORS_PICK', BASE_DUR.DIRECTORS_PICK);
        return this.askQuestion();
      case 'DIRECTORS_PICK':
        this.resolveDirector();
        return this.askQuestion();
      case 'QUESTION':
        return this.revealQuestion();
      case 'REVEAL':
        if (s.current?.secondTake) return this.showResults();
        if (s.qInRound < s.plan[s.round].questions) return this.askQuestion();
        return this.introChallenge();
      case 'CHALLENGE_INTRO':
        return this.startChallenge();
      case 'CHALLENGE':
        return this.revealChallenge();
      case 'CHALLENGE_REVEAL':
        if (s.plan[s.round].twist === 'SECOND_TAKE' && s.pendingCuts.length) return this.askQuestion({ secondTake: true });
        return this.showResults();
      case 'RESULTS':
        s.round++;
        if (s.round >= s.plan.length) return this.startFinale();
        return this.startRound();
      case 'FINALE_INTRO':
        return this.askFinale();
      case 'FINALE_QUESTION':
        return this.revealFinale();
      case 'FINALE_REVEAL':
        if (s.finale.winnerId) return this.showWinner();
        return this.askFinale();
      default:
    }
  }

  startRound() {
    const s = this.s;
    s.qInRound = 0;
    s.directors = null;
    for (const p of this.players) p.atRisk = false;
    const r = s.plan[s.round];
    this.say('round', { n: s.round + 1 });
    this.go('ROUND_INTRO', BASE_DUR.ROUND_INTRO, { roundInfo: { n: s.round + 1, total: s.plan.length, twist: r.twist, minigame: MINIGAMES[r.minigame]?.title } });
  }

  startTwist(r) {
    const s = this.s;
    let vars = {};
    if (r.twist === 'DIRECTORS_CUT') {
      const candidates = this.living().filter((p) => p.connected);
      const pool = candidates.length ? candidates : this.players.filter((p) => p.connected);
      const director = pool.length ? this.rng.pick(pool) : null;
      if (director) {
        const topics = this.pickTwoTopics();
        const hard = this.rng.int(2);
        s.directors = { directorId: director.id, reels: topics.map((t, i) => ({ key: i ? 'B' : 'A', topic: t, hard: i === hard })), chosen: null };
        vars = { name: director.name };
      }
    }
    if (r.twist === 'DIRECTORS_CUT' && !s.directors) { // nobody to direct → quietly fall back
      this.say('twist', {}, LINES.twist.DOUBLE_FEATURE);
      r.twist = 'DOUBLE_FEATURE';
    } else this.say('twist', vars, LINES.twist[r.twist]);
    this.go('TWIST', BASE_DUR.TWIST + (r.twist === 'PLOT_TWIST' ? 3 : 0), { twistInfo: { twist: r.twist, plot: r.plot, plotText: r.plot ? LINES.plot[r.plot] : null, director: s.directors ? this.room.publicPlayer(s.directors.directorId) : null } });
  }

  pickTwoTopics() {
    const counts = {};
    for (const q of this.room.bank.questions) {
      if (q.type === 'mcq' && q.status === 'reviewed' && this.settings.levels.includes(q.level) && !this.settings.disabledTopics.includes(q.topic) && !this.s.used.includes(q.id)) counts[q.topic] = (counts[q.topic] || 0) + 1;
    }
    const topics = Object.keys(counts).filter((t) => counts[t] >= 2);
    const two = this.rng.shuffle(topics.length >= 2 ? topics : ['camera', 'editing']).slice(0, 2);
    return two;
  }
  directorChoose(pid, key) {
    const d = this.s.directors;
    if (this.s.phase !== 'DIRECTORS_PICK' || !d || d.directorId !== pid || d.chosen) return false;
    if (!d.reels.some((r) => r.key === key)) return false;
    d.chosen = key;
    this.hurry(1500);
    this.room.dirty();
    return true;
  }
  resolveDirector() {
    const d = this.s.directors;
    if (!d) return;
    if (!d.chosen) d.chosen = this.rng.pick(d.reels).key;
    const reel = d.reels.find((r) => r.key === d.chosen);
    this.say('directorPick', { name: this.room.players.get(d.directorId)?.name || 'The director', topic: reel.topic.toUpperCase() });
  }

  // ───────────── trivia questions ─────────────
  drawQuestion({ type = 'mcq', topic = null, hard = null } = {}) {
    const s = this.s;
    const progress = hard === true ? 1 : hard === false ? 0 : (s.round + s.qInRound / 3) / Math.max(1, s.plan.length);
    const q = draw(this.room.bank, this.settings, { type, used: new Set(s.used), recent: new Set(s.recent || []), rng: this.rng, progress, topic });
    if (q) s.used.push(q.id);
    return q;
  }

  askQuestion({ secondTake = false } = {}) {
    const s = this.s;
    const r = s.plan[s.round];
    let q = null, double = false, silent = false, director = null;
    if (secondTake) {
      q = this.drawQuestion();
    } else {
      if (r.twist === 'DOUBLE_FEATURE') {
        double = true;
        const linkTopic = s.qInRound === 1 ? s.current?.q?.topic : null;
        q = this.drawQuestion({ topic: linkTopic });
      } else if (r.twist === 'SILENT_FILM' && s.qInRound === 0) {
        silent = true;
        q = makeVisualQuestion(this.rank, this.rng);
      } else if (r.twist === 'DIRECTORS_CUT' && s.qInRound === 0 && s.directors) {
        const reel = s.directors.reels.find((x) => x.key === s.directors.chosen);
        q = this.drawQuestion({ topic: reel.topic, hard: reel.hard });
        director = { topic: reel.topic, hard: reel.hard, name: this.room.players.get(s.directors.directorId)?.name };
      } else if (s.qInRound > 0 && this.rng() < 0.18) {
        q = makeVisualQuestion(this.rank, this.rng); // a sprinkle of picture questions
      } else {
        q = this.drawQuestion();
      }
      s.qInRound++;
    }
    if (!q) q = makeVisualQuestion(this.rank, this.rng); // bank exhausted: never stall
    s.qNumber++;
    const keys = this.rng.shuffle(['A', 'B', 'C', 'D', 'E', 'F']).slice(0, q.choices.length);
    const order = this.rng.shuffle(q.choices.map((_, i) => i));
    const choices = order.map((ci, pos) => ({ key: keys[pos], text: q.choices[ci], ci }));
    // Display letters in screen order (A, B, C, D) — keys are internal only.
    choices.forEach((c, i) => { c.label = 'ABCDEF'[i]; });
    const correctKeys = choices.filter((c) => q.correct.includes(c.ci)).map((c) => c.key);
    const doomed = secondTake ? s.pendingCuts.slice() : [];
    const seconds = this.questionSeconds(q) + (silent ? 4 : 0);
    s.current = {
      q, choices, correctKeys, answers: {}, startedAt: this.now(), durationMs: this.scale(seconds),
      double, silent, secondTake, doomed, director, number: s.qNumber, accepted: [], awards: {},
    };
    this.say('question');
    this.go('QUESTION', seconds);
  }
  questionSeconds(q) {
    const base = [20, 22, 25, 25, 28, 28][this.rank] + (q.prompt.length > 110 ? 4 : 0);
    return Math.round(base * (this.settings.timerMultiplier || 1));
  }

  answer(pid, data) {
    const s = this.s;
    const p = this.room.players.get(pid);
    if (!p) return false;
    if (s.phase === 'QUESTION') {
      const c = s.current;
      if (data?.phaseId !== s.phaseId || c.answers[pid]) return false;
      const key = String(data.choice ?? '');
      if (!c.choices.some((x) => x.key === key)) return false;
      c.answers[pid] = { key, t: this.now() };
      this.checkAllAnswered(Object.keys(c.answers));
      this.room.dirty();
      return true;
    }
    if (s.phase === 'FINALE_QUESTION') {
      const c = s.current;
      if (data?.phaseId !== s.phaseId || c.answers[pid]) return false;
      const picks = Array.isArray(data.choices) ? [...new Set(data.choices.map(String))] : [String(data.choice ?? '')];
      if (!picks.length || !picks.every((k) => c.choices.some((x) => x.key === k))) return false;
      c.answers[pid] = { keys: picks, t: this.now() };
      this.checkAllAnswered(Object.keys(c.answers));
      this.room.dirty();
      return true;
    }
    return false;
  }
  checkAllAnswered(ids) {
    const active = this.players.filter((p) => p.connected);
    if (active.length && active.every((p) => ids.includes(p.id))) this.hurry(1400);
  }

  revealQuestion() {
    const s = this.s;
    const c = s.current;
    this.scoreQuestion();
    const correctIds = Object.keys(c.awards).filter((id) => c.awards[id].correct);
    const answeredIds = Object.keys(c.answers);
    const n = correctIds.length, total = answeredIds.length;
    if (c.secondTake) {
      const saved = c.doomed.filter((id) => c.awards[id]?.correct);
      s.pendingCuts = s.pendingCuts.filter((id) => !saved.includes(id));
      c.saved = saved;
    }
    if (total && n === total) this.say('revealAll');
    else if (!n) this.say('revealNone');
    else if (n === 1) this.say('revealOne', { name: this.room.players.get(correctIds[0])?.name });
    else if (n / Math.max(1, total) >= 0.6) this.say('revealMost');
    else this.say('revealFew');
    this.go('REVEAL', BASE_DUR.REVEAL + (c.q.explanation.length > 90 ? 2 : 0));
  }

  /** (Re)compute awards for the current question. Safe to call again after a teacher override. */
  scoreQuestion() {
    const s = this.s;
    const c = s.current;
    // undo previous awards
    for (const [pid, a] of Object.entries(c.awards)) {
      const p = this.room.players.get(pid);
      if (!p) continue;
      p.score -= a.points;
      if (a.fragment) p.fragments -= 1;
      if (a.madeAtRisk) p.atRisk = a.prevAtRisk;
      const st = this.stat(pid);
      if (a.correct) { st.correct--; st.answerMs.pop(); } else if (a.answered) st.wrong--;
    }
    c.awards = {};
    const correctSet = new Set([...c.correctKeys, ...c.accepted]);
    for (const p of this.players) {
      const ans = c.answers[p.id];
      const correct = !!ans && correctSet.has(ans.key);
      const a = { correct, answered: !!ans, points: 0, fragment: false, madeAtRisk: false, prevAtRisk: p.atRisk };
      if (correct) {
        const sp = Math.max(0, 1 - (ans.t - c.startedAt) / c.durationMs);
        let pts = 1000 + (c.q.difficulty - 1) * 100 + Math.round(150 * sp);
        if (c.double) pts *= 2;
        if (!p.alive) { pts = Math.round(pts / 2); if (!c.secondTake) { p.fragments += 1; a.fragment = true; } }
        a.points = pts;
        p.score += pts;
        const st = this.stat(p.id);
        st.correct++;
        st.answerMs.push(ans.t - c.startedAt);
        if (a.fragment) st.fragmentsTotal++;
      } else {
        // Absent (disconnected, no answer) players are not punished for a dropped connection.
        const absent = !ans && !p.connected;
        if (p.alive && !absent && !c.secondTake) { a.madeAtRisk = !p.atRisk; p.atRisk = true; }
        if (ans) this.stat(p.id).wrong++;
      }
      c.awards[p.id] = a;
    }
  }
  /** Teacher override: accept an additional answer as correct. */
  acceptAnswer(key) {
    const c = this.s.current;
    if (this.s.phase !== 'REVEAL' || !c || c.secondTake) return false;
    if (!c.choices.some((x) => x.key === key) || c.correctKeys.includes(key) || c.accepted.includes(key)) return false;
    c.accepted.push(key);
    this.scoreQuestion();
    this.s.line = { key: 'override', text: 'The management has reviewed the footage. That answer is also accepted.', at: this.now(), id: (this.s.line?.id || 0) + 1 };
    this.room.dirty(true);
    return true;
  }

  // ───────────── challenges ─────────────
  introChallenge() {
    const s = this.s;
    const r = s.plan[s.round];
    // pick a module that can actually build content for these settings
    const tryOrder = [r.minigame, ...this.rng.shuffle(Object.keys(MINIGAMES).filter((g) => g !== r.minigame && !this.settings.disabledMinigames.includes(g))), 'continuity', 'focus'];
    let mod = null, state = null;
    for (const id of tryOrder) {
      mod = MINIGAMES[id];
      state = mod.create({ rng: this.rng, rank: this.rank, level: this.settings.levels, drawQ: (type) => this.drawQuestion({ type }), players: this.players.map((p) => p.id) });
      if (state) break;
    }
    const plot = r.twist === 'PLOT_TWIST' ? r.plot : null;
    if (plot === 'ALL_AT_RISK') for (const p of this.living()) p.atRisk = true;
    s.challenge = { id: mod.id, state, plot };
    const atRisk = this.living().filter((p) => p.atRisk);
    this.say(atRisk.length ? 'challenge' : 'noRisk');
    this.go('CHALLENGE_INTRO', BASE_DUR.CHALLENGE_INTRO + (s.round === 0 ? 3 : 0));
  }
  startChallenge() {
    const ch = this.s.challenge;
    const mod = MINIGAMES[ch.id];
    const seconds = Math.round(mod.duration(this.rank) * (this.settings.timerMultiplier || 1));
    ch.state.startedAt = this.now();
    ch.state.durationMs = this.scale(seconds);
    this.go('CHALLENGE', seconds);
  }
  challengeInput(pid, data) {
    const s = this.s;
    if (s.phase !== 'CHALLENGE' || data?.phaseId !== s.phaseId) return false;
    const ch = s.challenge;
    const mod = MINIGAMES[ch.id];
    const ok = mod.input(ch.state, pid, data, this.now());
    if (ok) {
      const active = this.players.filter((p) => p.connected);
      if (active.length && active.every((p) => mod.isDone(ch.state, p.id))) this.hurry(1500);
      this.room.dirty();
    }
    return ok;
  }
  revealChallenge() {
    const s = this.s;
    const ch = s.challenge;
    const mod = MINIGAMES[ch.id];
    const scores = {};
    const living = this.living();
    for (const p of this.players) {
      const sc = mod.score(ch.state, p.id);
      scores[p.id] = Math.round(sc * 100) / 100;
      let pts = mod.bonusPoints ? mod.bonusPoints(ch.state, p.id, sc) : Math.round(600 * sc);
      if (!p.alive) pts = Math.round(pts / 2);
      p.score = Math.max(0, p.score + pts);
      const st = this.stat(p.id);
      st.bestGame = Math.max(st.bestGame, sc);
    }
    // Cuts: at-risk living players who failed the take, worst first,
    // but the projectionist always keeps at least a third of the living cast.
    // A player who dropped off the network and never touched the challenge is not cut for it.
    const absent = (p) => !p.connected && !(p.id in (ch.state.answers || {}));
    const failing = living.filter((p) => p.atRisk && scores[p.id] < PASS && !absent(p))
      .sort((a, b) => scores[a.id] - scores[b.id] || a.score - b.score);
    const minAlive = Math.max(1, Math.ceil(living.length / 3));
    let maxCuts = Math.max(0, living.length - minAlive);
    if (ch.plot === 'MERCY_EDIT') maxCuts = Math.min(maxCuts, 1);
    s.pendingCuts = failing.slice(0, maxCuts).map((p) => p.id);
    // Ghost progress
    s.pendingRevives = [];
    for (const p of this.players.filter((x) => !x.alive)) {
      if (scores[p.id] >= 0.8) {
        if (ch.plot === 'GHOST_WRITERS') s.pendingRevives.push(p.id);
        else { p.fragments += 1; this.stat(p.id).fragmentsTotal++; }
      }
    }
    s.challengeResult = { scores, reveal: mod.reveal(ch.state), spared: failing.slice(maxCuts).map((p) => p.id) };
    this.go('CHALLENGE_REVEAL', BASE_DUR.CHALLENGE_REVEAL);
  }

  showResults() {
    const s = this.s;
    const cut = s.pendingCuts.slice();
    for (const id of cut) {
      const p = this.room.players.get(id);
      if (p && p.alive) { p.alive = false; p.atRisk = false; p.fragments = 0; this.stat(id).cuts++; }
    }
    const revived = [...(s.pendingRevives || [])];
    for (const p of this.players) {
      if (!p.alive && !cut.includes(p.id) && p.fragments >= REVIVE_FRAGMENTS && !revived.includes(p.id)) revived.push(p.id);
    }
    for (const id of revived) {
      const p = this.room.players.get(id);
      if (p && !p.alive) { p.alive = true; p.fragments = 0; this.stat(id).revives++; }
    }
    s.pendingCuts = [];
    s.pendingRevives = [];
    for (const p of this.players) p.atRisk = false;
    const names = cut.map((id) => this.room.players.get(id)?.name).filter(Boolean);
    if (revived.length) this.say('revive', { name: revived.map((id) => this.room.players.get(id)?.name).join(' & ') });
    else if (names.length === 1) this.say('cutOne', { name: names[0] });
    else if (names.length > 1) this.say('cutMany', { count: names.length, names: names.slice(0, 4).join(', ') + (names.length > 4 ? '…' : '') });
    else this.say('cutNone');
    const atRiskBefore = Object.keys(s.challengeResult?.scores || {}).length;
    void atRiskBefore;
    s.results = { cut, revived, leaderboard: this.leaderboard().map((p) => p.id) };
    this.go('RESULTS', BASE_DUR.RESULTS + Math.min(4, cut.length * 0.5));
  }
  leaderboard() {
    return this.players.slice().sort((a, b) => (b.alive - a.alive) || b.score - a.score || a.name.localeCompare(b.name));
  }

  // ───────────── finale ─────────────
  startFinale() {
    const s = this.s;
    const ranking = this.players.slice().sort((a, b) => b.score - a.score);
    ranking.forEach((p, i) => { this.stat(p.id).rankBeforeFinale = i + 1; });
    const living = ranking.filter((p) => p.alive);
    const leader = living[0];
    for (const p of this.players) p.finalePos = p.alive ? (p === leader ? 3 : 1) : 0;
    const track = this.settings.mode === 'short' ? 10 : 12;
    s.finale = { track, qCount: 0, maxQ: this.settings.mode === 'short' ? 8 : 10, winnerId: null, moves: {}, leaderId: leader?.id ?? null };
    this.sayLines('finaleIntro', LINES.finaleIntro);
    this.go('FINALE_INTRO', BASE_DUR.FINALE_INTRO);
  }
  askFinale() {
    const s = this.s;
    const f = s.finale;
    f.qCount++;
    const progress = f.qCount / f.maxQ;
    let q = null;
    // Mostly select-all category questions, with rapid-fire singles mixed in.
    if (f.qCount % 3 !== 2) q = draw(this.room.bank, this.settings, { type: 'multi', used: new Set(s.used), recent: new Set(), rng: this.rng, progress });
    if (q && s.used.includes(q.id)) q = null; // pool recycled: prefer a fresh single
    if (!q) q = this.drawQuestion({ hard: progress > 0.5 });
    else s.used.push(q.id);
    if (!q) q = makeVisualQuestion(this.rank, this.rng);
    const keys = this.rng.shuffle(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']).slice(0, q.choices.length);
    const order = this.rng.shuffle(q.choices.map((_, i) => i));
    const choices = order.map((ci, pos) => ({ key: keys[pos], text: q.choices[ci], ci, label: 'ABCDEFGH'[pos] }));
    const correctKeys = choices.filter((c) => q.correct.includes(c.ci)).map((c) => c.key);
    const maxPos = Math.max(0, ...this.players.map((p) => p.finalePos));
    const spotlight = maxPos > 0 ? this.players.filter((p) => p.finalePos === maxPos).map((p) => p.id) : [];
    const seconds = Math.round((q.type === 'multi' ? BASE_DUR.FINALE_QUESTION : 15) * (this.settings.timerMultiplier || 1));
    s.current = { q, choices, correctKeys, answers: {}, startedAt: this.now(), durationMs: this.scale(seconds), multi: q.type === 'multi', spotlight, number: f.qCount, accepted: [], awards: {} };
    this.go('FINALE_QUESTION', seconds);
  }
  revealFinale() {
    const s = this.s;
    const f = s.finale;
    const c = s.current;
    const correct = new Set(c.correctKeys);
    const moves = {};
    const prevLeader = f.leaderId;
    let spotlightStalled = false;
    for (const p of this.players) {
      const ans = c.answers[p.id];
      const picks = ans?.keys || [];
      const right = picks.filter((k) => correct.has(k)).length;
      const wrong = picks.length - right;
      let steps = 0, stumble = false, perfect = false;
      if (wrong > 0) stumble = true;
      else if (c.multi) { steps = right; perfect = right === correct.size; }
      else { steps = right ? 2 : 0; perfect = !!right; }
      const inSpot = c.spotlight.includes(p.id);
      if (inSpot && !perfect && steps > 0) { steps = 0; spotlightStalled = true; }
      if (!p.alive && steps > 0) steps += 1; // ghosts drift faster
      const st = this.stat(p.id);
      st.finaleWrong = (st.finaleWrong || 0) + wrong;
      if (right && !wrong) st.correct++;
      const from = p.finalePos;
      p.finalePos = Math.min(f.track, p.finalePos + steps);
      p.score += steps * 100;
      moves[p.id] = { from, to: p.finalePos, steps, stumble, spotlight: inSpot, t: ans?.t ?? Infinity, overshoot: from + steps };
    }
    f.moves = moves;
    const finished = this.players.filter((p) => p.finalePos >= f.track);
    const outOfTime = f.qCount >= f.maxQ;
    if (finished.length || outOfTime) {
      const pool = finished.length ? finished : this.players;
      const sorted = pool.slice().sort((a, b) => this.finaleCompare(a, b, moves));
      f.winnerId = sorted[0]?.id ?? null;
      f.tieBreak = sorted.length > 1 && (finished.length > 1 || (sorted[1] && sorted[1].finalePos === sorted[0].finalePos)) ? this.describeTieBreak(sorted[0], sorted[1], moves) : null;
    }
    const top = this.players.slice().sort((a, b) => b.finalePos - a.finalePos || b.score - a.score)[0];
    f.leaderId = top?.id ?? null;
    if (f.winnerId) this.say('winner', { name: this.room.players.get(f.winnerId)?.name });
    else if (spotlightStalled) this.say('finaleStall');
    else if (top && top.finalePos >= f.track - 2) this.say('finaleClose', { name: top.name });
    else if (top && top.id !== prevLeader) this.say('finaleLead', { name: top.name });
    else this.say('question', {}, ['The race continues.', 'Keep running. Something is following you. It\'s the end credits.', 'Steady... the exit is closer than it looks. It also bites.']);
    this.go('FINALE_REVEAL', BASE_DUR.FINALE_REVEAL);
  }
  /** Tie-break: furthest (incl. overshoot) → fewest wrong finale picks → higher score → faster final answer → name. */
  finaleCompare(a, b, moves) {
    const ma = moves[a.id] || {}, mb = moves[b.id] || {};
    return (mb.overshoot ?? b.finalePos) - (ma.overshoot ?? a.finalePos)
      || (this.stat(a.id).finaleWrong || 0) - (this.stat(b.id).finaleWrong || 0)
      || b.score - a.score
      || (ma.t ?? Infinity) - (mb.t ?? Infinity)
      || a.name.localeCompare(b.name);
  }
  describeTieBreak(a, b, moves) {
    if (!b) return null;
    const ma = moves[a.id] || {}, mb = moves[b.id] || {};
    if ((ma.overshoot ?? a.finalePos) !== (mb.overshoot ?? b.finalePos)) return 'Tie-break: furthest past the exit line.';
    if ((this.stat(a.id).finaleWrong || 0) !== (this.stat(b.id).finaleWrong || 0)) return 'Tie-break: fewest wrong picks in the finale.';
    if (a.score !== b.score) return 'Tie-break: higher total score.';
    return 'Tie-break: fastest final answer.';
  }

  showWinner() {
    const s = this.s;
    const winner = this.room.players.get(s.finale.winnerId);
    const ranking = this.players.slice().sort((a, b) => (a.id === winner?.id ? -1 : b.id === winner?.id ? 1 : 0) || b.finalePos - a.finalePos || b.score - a.score);
    s.winner = { winnerId: winner?.id ?? null, ranking: ranking.map((p) => p.id), stats: this.sessionStats(ranking), tieBreak: s.finale.tieBreak };
    this.room.bank.recordSession({
      id: this.room.sessionId, date: new Date().toISOString(), levels: this.settings.levels, mode: this.settings.mode,
      players: this.players.length, questionIds: s.used.filter((id) => !id.startsWith('visual-')),
    });
    this.go('WINNER', null);
  }
  sessionStats(ranking) {
    const out = [];
    const name = (id) => this.room.players.get(id)?.name;
    const entries = this.players.map((p) => [p.id, this.stat(p.id)]);
    const best = (fn, min = 1) => {
      let top = null, val = -Infinity;
      for (const [id, st] of entries) { const v = fn(st, id); if (v > val) { val = v; top = id; } }
      return val >= min ? { id: top, val } : null;
    };
    const mc = best((st) => st.correct);
    if (mc) out.push({ label: 'Most correct answers', name: name(mc.id), value: `${mc.val}` });
    const fast = best((st) => (st.answerMs.length >= 2 ? -st.answerMs.reduce((a, b) => a + b, 0) / st.answerMs.length : -Infinity), -1e12);
    if (fast) out.push({ label: 'Quickest on the trigger', name: name(fast.id), value: `${(-fast.val / 1000).toFixed(1)}s avg` });
    const rev = best((st) => st.revives);
    if (rev) out.push({ label: 'Most resurrections', name: name(rev.id), value: `${rev.val}` });
    const frag = best((st) => st.fragmentsTotal);
    if (frag) out.push({ label: 'Busiest ghost', name: name(frag.id), value: `${frag.val} reel fragments` });
    const comeback = best((st, id) => (st.rankBeforeFinale ? st.rankBeforeFinale - (ranking.findIndex((p) => p.id === id) + 1) : 0), 2);
    if (comeback) out.push({ label: 'Greatest comeback', name: name(comeback.id), value: `up ${comeback.val} places in the finale` });
    const game = best((st) => st.bestGame, 0.95);
    if (game) out.push({ label: 'Flawless take', name: name(game.id), value: 'perfect minigame' });
    const cuts = this.players.reduce((n, p) => n + this.stat(p.id).cuts, 0);
    out.push({ label: 'Contestants cut tonight', name: '', value: `${cuts}` });
    return out.slice(0, 6);
  }

  forceFinale() {
    if (['LOBBY', 'WINNER'].includes(this.s.phase) || this.s.phase.startsWith('FINALE')) return;
    this.s.paused = false;
    this.s.pendingCuts = [];
    this.startFinale();
  }

  // ───────────── views ─────────────
  questionPublic(c, { withAnswer = false } = {}) {
    if (!c) return null;
    return {
      number: c.number, type: c.q.type, prompt: c.q.prompt, media: c.q.media, film: c.q.film || '', topic: c.q.topic,
      choices: c.choices.map(({ key, text, label }) => ({ key, text, label })),
      double: !!c.double, silent: !!c.silent, secondTake: !!c.secondTake, multi: !!c.multi,
      doomed: c.doomed || [], director: c.director || null, spotlight: c.spotlight || [],
      ...(withAnswer ? { correctKeys: [...c.correctKeys, ...(c.accepted || [])], explanation: c.q.explanation, tally: this.tally(c) } : {}),
    };
  }
  tally(c) {
    const t = Object.fromEntries(c.choices.map((x) => [x.key, 0]));
    for (const a of Object.values(c.answers)) for (const k of a.keys || [a.key]) if (k in t) t[k]++;
    return t;
  }

  /** Phase data for the projector. Never includes answers before a reveal. */
  displayData() {
    const s = this.s;
    const c = s.current;
    switch (s.phase) {
      case 'ROUND_INTRO': return { roundInfo: s.roundInfo };
      case 'TWIST': return { twistInfo: s.twistInfo };
      case 'DIRECTORS_PICK': return { director: this.room.publicPlayer(s.directors.directorId), reels: s.directors.reels.map(({ key, topic }) => ({ key, topic })), chosen: s.directors.chosen };
      case 'QUESTION':
      case 'FINALE_QUESTION':
        return { question: this.questionPublic(c), answered: Object.keys(c.answers), finale: s.finale && s.phase === 'FINALE_QUESTION' ? this.finalePublic() : null };
      case 'REVEAL':
        return { question: this.questionPublic(c, { withAnswer: true }), awards: c.awards, saved: c.saved || null, picks: Object.fromEntries(Object.entries(c.answers).map(([pid, a]) => [pid, a.key])) };
      case 'CHALLENGE_INTRO':
      case 'CHALLENGE': {
        const mod = MINIGAMES[s.challenge.id];
        return {
          game: { id: mod.id, title: mod.title, tagline: mod.tagline, howTo: mod.howTo, scene: mod.scene },
          plot: s.challenge.plot ? { id: s.challenge.plot, text: LINES.plot[s.challenge.plot] } : null,
          atRisk: this.living().filter((p) => p.atRisk).map((p) => p.id),
          view: s.phase === 'CHALLENGE' ? mod.publicView(s.challenge.state) : null,
          done: s.phase === 'CHALLENGE' ? this.players.filter((p) => mod.isDone(s.challenge.state, p.id)).map((p) => p.id) : [],
        };
      }
      case 'CHALLENGE_REVEAL': {
        const mod = MINIGAMES[s.challenge.id];
        return {
          game: { id: mod.id, title: mod.title, scene: mod.scene }, scores: s.challengeResult.scores, reveal: s.challengeResult.reveal,
          doomed: s.pendingCuts, spared: s.challengeResult.spared, revives: s.pendingRevives || [], secondTakeNext: s.plan[s.round].twist === 'SECOND_TAKE' && s.pendingCuts.length > 0,
        };
      }
      case 'RESULTS': return { results: s.results, round: s.round + 1, rounds: s.plan.length };
      case 'FINALE_INTRO': return { finale: this.finalePublic() };
      case 'FINALE_REVEAL': return { question: this.questionPublic(c, { withAnswer: true }), finale: this.finalePublic() };
      case 'WINNER': return { winner: s.winner, finale: this.finalePublic() };
      default: return {};
    }
  }
  finalePublic() {
    const f = this.s.finale;
    if (!f) return null;
    return { track: f.track, qCount: f.qCount, maxQ: f.maxQ, moves: f.moves, leaderId: f.leaderId, winnerId: f.winnerId, tieBreak: f.tieBreak || null };
  }

  /** Phase data for one student's controller. */
  playerData(pid) {
    const s = this.s;
    const c = s.current;
    const p = this.room.players.get(pid);
    switch (s.phase) {
      case 'QUESTION':
      case 'FINALE_QUESTION': {
        const q = this.questionPublic(c);
        return { question: { ...q, doomed: undefined, spotlight: undefined, imDoomed: (c.doomed || []).includes(pid), inSpotlight: (c.spotlight || []).includes(pid) }, myAnswer: c.answers[pid] ? (c.answers[pid].keys || [c.answers[pid].key]) : null };
      }
      case 'REVEAL':
      case 'FINALE_REVEAL': {
        const a = c.awards?.[pid];
        const correctKeys = [...c.correctKeys, ...(c.accepted || [])];
        const mine = c.answers[pid] ? (c.answers[pid].keys || [c.answers[pid].key]) : null;
        return {
          correctTexts: c.choices.filter((x) => correctKeys.includes(x.key)).map((x) => x.text),
          explanation: c.q.explanation, myAnswer: mine, correct: s.phase === 'REVEAL' ? !!a?.correct : null, points: a?.points ?? 0,
          move: s.phase === 'FINALE_REVEAL' ? s.finale.moves[pid] : null, saved: (c.saved || []).includes(pid), secondTake: !!c.secondTake,
        };
      }
      case 'DIRECTORS_PICK': {
        const d = s.directors;
        return { amDirector: d.directorId === pid, director: this.room.players.get(d.directorId)?.name, reels: d.reels.map(({ key, topic }) => ({ key, topic })), chosen: d.chosen };
      }
      case 'CHALLENGE_INTRO':
      case 'CHALLENGE': {
        const mod = MINIGAMES[s.challenge.id];
        const role = !p?.alive ? 'ghost' : p.atRisk ? 'risk' : 'safe';
        return {
          game: { id: mod.id, title: mod.title, howTo: mod.howTo }, role,
          plot: s.challenge.plot ? LINES.plot[s.challenge.plot] : null,
          view: s.phase === 'CHALLENGE' ? mod.playerView(s.challenge.state, pid) : null,
          done: s.phase === 'CHALLENGE' ? mod.isDone(s.challenge.state, pid) : false,
        };
      }
      case 'CHALLENGE_REVEAL': {
        const sc = s.challengeResult.scores[pid] ?? 0;
        const mod = MINIGAMES[s.challenge.id];
        return { game: { id: mod.id, title: mod.title }, score: sc, passed: sc >= PASS, doomed: s.pendingCuts.includes(pid), spared: s.challengeResult.spared.includes(pid), reveal: s.challengeResult.reveal, willRevive: (s.pendingRevives || []).includes(pid) };
      }
      case 'RESULTS': return { cut: s.results.cut.includes(pid), revived: s.results.revived.includes(pid), place: s.results.leaderboard.indexOf(pid) + 1, of: s.results.leaderboard.length };
      case 'FINALE_INTRO': return { finale: this.finalePublic() };
      case 'WINNER': return { won: s.winner?.winnerId === pid, place: (s.winner?.ranking.indexOf(pid) ?? -1) + 1, of: s.winner?.ranking.length, stats: s.winner?.stats };
      case 'TWIST': return { twistInfo: s.twistInfo, amDirector: s.directors?.directorId === pid };
      case 'ROUND_INTRO': return { roundInfo: s.roundInfo };
      default: return {};
    }
  }

  /** Extra detail for the teacher. */
  hostData() {
    const s = this.s;
    const c = s.current;
    const out = { plan: s.plan.map((r) => ({ ...r, minigameTitle: MINIGAMES[r.minigame]?.title })), round: s.round, qNumber: s.qNumber };
    if (c && ['QUESTION', 'REVEAL', 'FINALE_QUESTION', 'FINALE_REVEAL'].includes(s.phase)) {
      out.question = { ...this.questionPublic(c, { withAnswer: true }), id: c.q.id, level: c.q.level, accepted: c.accepted, answers: Object.fromEntries(Object.entries(c.answers).map(([pid, a]) => [pid, a.keys || [a.key]])) };
    }
    if (s.challenge && s.phase.startsWith('CHALLENGE')) out.challenge = { id: s.challenge.id, plot: s.challenge.plot };
    return out;
  }
}
