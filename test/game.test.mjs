// FINAL CUT — automated tests. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io } from 'socket.io-client';
import { createServer } from '../server/index.js';
import { QuestionBank, validateOne, toCSV, fromCSV, normalise } from '../server/bank.js';
import { MINIGAMES } from '../server/minigames/index.js';
import { makeRng } from '../server/util.js';
import { Room } from '../server/room.js';

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'finalcut-'));
const emitP = (s, ev, d) => new Promise((r) => s.emit(ev, d, r));

async function boot(opts = {}) {
  const dir = tmpDir();
  const srv = await createServer({ port: 0, dataDir: dir, quiet: true, restore: opts.restore ?? false, ...opts });
  return { ...srv, dir, url: `http://localhost:${srv.port}` };
}

/** A simulated student that only uses the player-facing protocol. */
function student(url, code, name, { silent = false, skill = 0.5 } = {}) {
  const s = io(url, { transports: ['websocket'], forceNew: true });
  const rng = makeRng(name.length * 977 + 13);
  const st = { socket: s, name, states: [], token: null, leaks: [] };
  let lastPhase = -1;
  s.on('state', (state) => {
    st.last = state;
    // secrecy: nothing that reveals answers may reach a controller before a reveal
    if (['QUESTION', 'FINALE_QUESTION', 'CHALLENGE'].includes(state.phase)) {
      const blob = JSON.stringify(state.data);
      for (const k of ['correctKeys', 'correctKey', '"solution"', '"target"', 'explanation']) if (blob.includes(k)) st.leaks.push(`${state.phase}:${k}`);
    }
    if (silent || state.phaseId === lastPhase) return;
    lastPhase = state.phaseId;
    const d = state.data || {};
    const pid = state.phaseId;
    const later = (fn) => setTimeout(fn, 5 + rng() * 25);
    if (state.phase === 'QUESTION') later(() => s.emit('player:answer', { phaseId: pid, choice: rng.pick(d.question.choices).key }));
    if (state.phase === 'FINALE_QUESTION') later(() => s.emit('player:answer', { phaseId: pid, choices: rng.shuffle(d.question.choices.map((c) => c.key)).slice(0, 1 + rng.int(3)) }));
    if (state.phase === 'DIRECTORS_PICK' && d.amDirector) later(() => s.emit('player:director', { key: d.reels[0].key }));
    if (state.phase === 'CHALLENGE' && d.view) {
      const v = d.view, send = (x) => s.emit('player:challenge', { phaseId: pid, ...x });
      later(() => {
        switch (d.game.id) {
          case 'continuity': send({ x: rng() * 160, y: rng() * 90 }); send({ x: rng() * 160, y: rng() * 90 }); break;
          case 'editing': send({ order: rng.shuffle(v.shown.map((c) => c.key)) }); break;
          case 'sound': case 'missing': send({ choice: rng.pick(v.options).key }); break;
          case 'narrator': send({ choice: rng.pick(v.options).key, wager: 1 + rng.int(3) }); break;
          case 'script': for (const o of v.options) send({ strike: o.key }); break;
          case 'genre': for (const c of v.deck) send({ key: c.key, bin: rng.int(2) }); break;
          case 'focus': for (let i = 0; i < v.cues.length; i++) send({ value: rng() * 100 }); break;
        }
      });
    }
  });
  st.join = async (extra = {}) => {
    if (!s.connected) await new Promise((r) => s.once('connect', r));
    const r = await emitP(s, 'player:join', { code, name, avatar: 'reel', color: 'teal', token: st.token, ...extra });
    if (r.token) st.token = r.token;
    st.id = r.id;
    return r;
  };
  st.close = () => s.close();
  return st;
}

async function hostRoom(url, settings) {
  const h = io(url, { transports: ['websocket'], forceNew: true });
  const r = await emitP(h, 'host:create', { settings });
  const phases = [];
  const results = [];
  h.on('state', (s) => {
    h.last = s;
    if (phases[phases.length - 1] !== s.phase) phases.push(s.phase);
    if (s.phase === 'RESULTS') results.push(s.players.filter((p) => p.alive).length);
  });
  return { h, code: r.code, phases, results, act: (action, extra = {}) => emitP(h, 'host:action', { action, ...extra }) };
}
const waitFor = (h, pred, ms = 120000) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('timeout; last phase ' + h.last?.phase)), ms);
  const check = (s) => { if (pred(s)) { clearTimeout(t); h.off('state', check); res(s); } };
  if (h.last && pred(h.last)) { clearTimeout(t); return res(h.last); }
  h.on('state', check);
});

async function playFullGame(n, { levels = ['y9'], mode = 'short', extra } = {}) {
  const srv = await boot();
  const { h, code, phases, results, act } = await hostRoom(srv.url, { levels, mode, timeScale: 0.006 });
  const kids = [];
  for (let i = 0; i < n; i++) { const k = student(srv.url, code, `Student${i}`, { silent: i === n - 1 && n > 2 }); await k.join(); kids.push(k); }
  assert.equal((await act('start')).ok, true);
  if (extra) await extra({ srv, h, code, kids, act });
  const end = await waitFor(h, (s) => s.phase === 'WINNER');
  for (const k of kids) k.close();
  h.close();
  await srv.close();
  return { end, phases, results, kids };
}

test('2-player game runs start to finish', { timeout: 120000 }, async () => {
  const { end, phases, kids } = await playFullGame(2);
  assert.ok(end.data.winner.winnerId, 'has a winner');
  for (const p of ['INTRO', 'QUESTION', 'REVEAL', 'CHALLENGE', 'RESULTS', 'FINALE_QUESTION', 'WINNER']) assert.ok(phases.includes(p), `visited ${p}`);
  for (const k of kids) assert.deepEqual(k.leaks, [], 'no answers leaked to controllers');
});

test('8-player game survives disconnects, reconnects, late join, pause, extend and skip', { timeout: 180000 }, async () => {
  const { end, kids } = await playFullGame(8, {
    levels: ['y10', 'y11g'], mode: 'standard',
    extra: async ({ srv, h, code, kids, act }) => {
      await waitFor(h, (s) => s.phase === 'QUESTION');
      kids[0].socket.disconnect(); // phone dies
      await act('pause');
      const paused = await waitFor(h, (s) => s.paused);
      assert.equal(paused.paused, true);
      await new Promise((r) => setTimeout(r, 150));
      assert.equal(h.last.phase, paused.phase, 'phase does not advance while paused');
      await act('extend', { seconds: 5 });
      await act('resume');
      // late joiner
      const late = student(srv.url, code, 'LateLucy');
      const lj = await late.join();
      assert.ok(lj.id, 'late join allowed');
      kids.push(late);
      // reconnect with the same token → same player, no duplicate
      kids[0].socket.connect();
      const again = await kids[0].join();
      assert.equal(again.id, kids[0].id);
      assert.equal(h.last.players.filter((p) => p.name === 'Student0').length, 1);
      await waitFor(h, (s) => s.phase === 'CHALLENGE');
      await act('skip');
    },
  });
  assert.ok(end.data.winner.winnerId);
  assert.ok(end.players.some((p) => p.name === 'LateLucy'));
  for (const k of kids) assert.deepEqual(k.leaks, []);
});

test('32-player class game completes and never runs out of living players', { timeout: 240000 }, async () => {
  const { end, results } = await playFullGame(32, { levels: ['y12a'], mode: 'standard' });
  assert.equal(end.players.length, 32);
  assert.ok(results.length >= 4);
  for (const alive of results) assert.ok(alive >= 1, 'at least one living player after every challenge');
  assert.ok(end.data.winner.ranking.length === 32);
});

test('teacher bots can run a whole test game alone (Mixed Levels)', { timeout: 120000 }, async () => {
  const srv = await boot();
  const { h, act } = await hostRoom(srv.url, { levels: ['y9', 'y10', 'y11a', 'y12g'], mode: 'short', timeScale: 0.006 });
  assert.equal((await act('bots', { count: 12 })).added, 12);
  await act('start');
  const end = await waitFor(h, (s) => s.phase === 'WINNER');
  assert.ok(end.data.winner.winnerId);
  h.close(); await srv.close();
});

test('teacher can force the finale, rename, remove players and return to lobby', { timeout: 60000 }, async () => {
  const srv = await boot();
  const { h, code, act } = await hostRoom(srv.url, { levels: ['y9'], timeScale: 0.05 });
  const a = student(srv.url, code, 'Alpha'); await a.join();
  const b = student(srv.url, code, 'Bravo'); await b.join();
  assert.equal((await act('rename', { id: a.id, name: 'Ace' })).ok, true);
  assert.ok((await act('rename', { id: a.id, name: 'shithead' })).error, 'blocked names rejected');
  await act('start');
  await waitFor(h, (s) => s.phase === 'QUESTION');
  await act('finale');
  await waitFor(h, (s) => s.phase === 'FINALE_INTRO');
  const kicked = new Promise((r) => b.socket.once('kicked', r));
  await act('kick', { id: b.id });
  await kicked;
  await waitFor(h, (s) => !s.players.some((p) => p.id === b.id));
  await act('lobby');
  const lob = await waitFor(h, (s) => s.phase === 'LOBBY');
  assert.equal(lob.players[0].name, 'Ace');
  a.close(); b.close(); h.close(); await srv.close();
});

test('teacher override re-scores a question during the reveal', { timeout: 60000 }, async () => {
  const srv = await boot();
  const { h, code, act } = await hostRoom(srv.url, { levels: ['y9'], timeScale: 0.2 });
  const a = student(srv.url, code, 'Solo', { silent: true }); await a.join();
  await act('start');
  const q = await waitFor(h, (s) => s.phase === 'QUESTION');
  const wrong = q.host.question.choices.find((c) => !q.host.question.correctKeys.includes(c.key));
  await emitP(a.socket, 'player:answer', { phaseId: q.phaseId, choice: wrong.key });
  await act('pause'); await act('skip');
  const rev = await waitFor(h, (s) => s.phase === 'REVEAL');
  await act('pause');
  assert.equal(rev.players[0].score, 0);
  assert.equal(rev.players[0].atRisk, true);
  assert.equal((await act('accept', { key: wrong.key })).ok, true);
  const after = await waitFor(h, (s) => s.players[0].score > 0);
  assert.equal(after.players[0].atRisk, false, 'at-risk flag undone');
  a.close(); h.close(); await srv.close();
});

test('rooms are snapshotted and restored (paused) after a server restart', { timeout: 90000 }, async () => {
  const dir = tmpDir();
  let srv = await createServer({ port: 0, dataDir: dir, quiet: true, restore: false });
  let url = `http://localhost:${srv.port}`;
  const { h, code, act } = await hostRoom(url, { levels: ['y11a'], timeScale: 0.05 });
  const kid = student(url, code, 'Phoenix'); await kid.join();
  const token = kid.token;
  await act('start');
  const before = await waitFor(h, (s) => s.phase === 'QUESTION');
  const hostToken = JSON.parse(fs.readFileSync(path.join(dir, 'rooms', `${code}.json`))).hostToken;
  kid.close(); h.close(); await srv.close();

  srv = await createServer({ port: 0, dataDir: dir, quiet: true, restore: true });
  url = `http://localhost:${srv.port}`;
  const h2 = io(url, { transports: ['websocket'], forceNew: true });
  h2.on('state', (s) => { h2.last = s; });
  assert.equal((await emitP(h2, 'host:join', { code, hostToken })).ok, true);
  const restored = await waitFor(h2, (s) => !!s);
  assert.equal(restored.paused, true);
  assert.equal(restored.phase, before.phase);
  const k2 = student(url, code, 'Phoenix'); k2.token = token;
  const r = await k2.join();
  assert.equal(r.name, 'Phoenix', 'student reconnects to the same identity after a restart');
  await emitP(h2, 'host:action', { action: 'settings', settings: { timeScale: 0.006 } });
  await emitP(h2, 'host:action', { action: 'resume' });
  await waitFor(h2, (s) => s.phase === 'WINNER', 120000);
  k2.close(); h2.close(); await srv.close();
});

// ───────── unit tests ─────────

test('seed bank: 40+ reviewed questions per year level and zero validation problems', () => {
  const bank = new QuestionBank(tmpDir());
  const per = { 9: 0, 10: 0, 11: 0, 12: 0 };
  for (const q of bank.questions) if (q.status === 'reviewed') per[q.level.match(/\d+/)[0]]++;
  for (const [y, n] of Object.entries(per)) assert.ok(n >= 40, `Year ${y} has ${n}`);
  assert.deepEqual(bank.validate(), []);
});

test('validator catches duplicates, giveaways and ambiguous wording', () => {
  const bad = normalise({ type: 'mcq', prompt: 'Which is right?', choices: ['A very very very long and detailed correct answer that gives itself away', 'No', 'All of the above'], correct: [0] });
  const msgs = validateOne(bad).map((p) => p.msg).join(' | ');
  assert.match(msgs, /give itself away/);
  assert.match(msgs, /All\/none of the above/);
  assert.match(msgs, /explanation/);
  const bank = new QuestionBank(tmpDir());
  bank.upsert({ ...bank.questions[0], id: 'dupe' });
  assert.ok(bank.validate().some((x) => x.problems.some((p) => /duplicate/i.test(p.msg))));
});

test('CSV export → import round-trips and imports land in the draft queue', () => {
  const bank = new QuestionBank(tmpDir());
  const some = bank.questions.filter((q) => ['mcq', 'script', 'sort'].includes(q.type)).slice(0, 30);
  const back = fromCSV(toCSV(some));
  assert.equal(back.length, some.length);
  back.forEach((q, i) => { assert.deepEqual(q.choices, some[i].choices); assert.deepEqual(q.correct, some[i].correct); assert.deepEqual(q.media, some[i].media); });
  const b2 = new QuestionBank(tmpDir());
  const n = b2.questions.length;
  b2.importMany(back.map((q) => ({ ...q, id: q.id + '-x' })));
  assert.equal(b2.questions.length, n + back.length);
  assert.ok(b2.questions.slice(-back.length).every((q) => q.status === 'draft'));
});

test('every minigame builds at every level, scores in [0,1] and hides its solution', () => {
  const bank = new QuestionBank(tmpDir());
  const levels = ['y9', 'y10', 'y11g', 'y11a', 'y12g', 'y12a'];
  for (const [id, mod] of Object.entries(MINIGAMES)) {
    levels.forEach((lvl, rank) => {
      const rng = makeRng(rank * 31 + id.length);
      const pool = bank.questions.filter((q) => q.status === 'reviewed');
      const drawQ = (type) => pool.find((q) => q.type === type && q.level === lvl) || pool.find((q) => q.type === type);
      const s = mod.create({ rng, rank, drawQ, players: ['p1', 'p2'] });
      assert.ok(s, `${id} created at ${lvl}`);
      s.startedAt = Date.now(); s.durationMs = 30000;
      const pv = JSON.stringify(mod.playerView(s, 'p1')) + JSON.stringify(mod.publicView(s));
      for (const leak of ['correctKey', '"solution"', '"target"', 'explanation']) assert.ok(!pv.includes(leak), `${id} leaks ${leak}`);
      for (const a of mod.bot(s, 'p1', rng, 1)) mod.input(s, 'p1', a, Date.now() + 100);
      for (const a of mod.bot(s, 'p2', rng, 0)) mod.input(s, 'p2', a, Date.now() + 100);
      for (const p of ['p1', 'p2', 'nobody']) { const sc = mod.score(s, p); assert.ok(sc >= 0 && sc <= 1, `${id} score ${sc}`); }
      assert.ok(mod.score(s, 'p1') >= 0.5, `${id}: a perfect bot passes at ${lvl} (got ${mod.score(s, 'p1')})`);
      assert.equal(mod.score(s, 'nobody'), 0);
      assert.ok(mod.reveal(s));
      assert.equal(mod.input(s, 'p1', { garbage: true }, Date.now()), false, `${id} rejects malformed input`);
    });
  }
});

function fakeRoom(n, settings = {}) {
  const bank = new QuestionBank(tmpDir());
  const room = new Room({ code: 'TEST', io: null, bank, settings: { levels: ['y9'], ...settings }, snapshotDir: null });
  for (let i = 0; i < n; i++) room.addPlayer({ name: `P${i}` });
  return room;
}

test('cuts never eliminate the whole cast, even when every player fails', () => {
  const room = fakeRoom(9);
  const g = room.game;
  g.start(); g.stop();
  g.s.challenge = { id: 'editing', state: MINIGAMES.editing.create({ rng: makeRng(1), drawQ: () => room.bank.questions.find((q) => q.type === 'sequence') }), plot: 'ALL_AT_RISK' };
  for (const p of g.players) p.atRisk = true;
  g.revealChallenge(); g.stop();
  assert.equal(g.s.pendingCuts.length, 6, 'cuts capped so a third of the cast survives');
  g.showResults(); g.stop();
  assert.equal(g.living().length, 3);
});

test('ghosts revive after 3 reel fragments; mercy edit cuts at most one', () => {
  const room = fakeRoom(4);
  const g = room.game;
  g.start(); g.stop();
  const [a, b, c] = g.players;
  a.alive = false; a.fragments = 3;
  g.s.pendingCuts = [];
  g.showResults(); g.stop();
  assert.equal(a.alive, true);
  g.s.challenge = { id: 'focus', state: MINIGAMES.focus.create({ rng: makeRng(2), rank: 0 }), plot: 'MERCY_EDIT' };
  for (const p of [b, c]) p.atRisk = true;
  g.revealChallenge(); g.stop();
  assert.equal(g.s.pendingCuts.length, 1);
});

test('finale tie-break is deterministic: overshoot, then fewest wrong picks, then score', () => {
  const room = fakeRoom(3);
  const g = room.game;
  const [a, b, c] = g.players;
  a.finalePos = b.finalePos = c.finalePos = 12;
  a.score = 100; b.score = 900; c.score = 500;
  const moves = { [a.id]: { overshoot: 14 }, [b.id]: { overshoot: 13 }, [c.id]: { overshoot: 13 } };
  const order = [a, b, c].sort((x, y) => g.finaleCompare(x, y, moves)).map((p) => p.name);
  assert.deepEqual(order, ['P0', 'P1', 'P2']);
  g.stat(b.id).finaleWrong = 2;
  assert.deepEqual([b, c].sort((x, y) => g.finaleCompare(x, y, moves)).map((p) => p.name), ['P2', 'P1']);
});

test('disconnected players are not marked at risk for a question they could not see', () => {
  const room = fakeRoom(2);
  const g = room.game;
  g.start(); g.stop();
  g.s.round = 0; g.s.qInRound = 0;
  g.askQuestion(); g.stop();
  const [on, off] = g.players;
  off.connected = false;
  g.revealQuestion(); g.stop();
  assert.equal(on.atRisk, true, 'present but silent → at risk');
  assert.equal(off.atRisk, false, 'dropped connection → excused');
});

test('existing banks upgrade to the syllabus-aligned seed without losing teacher edits', () => {
  const dir = tmpDir();
  const seedNow = new QuestionBank(dir).questions;
  // Simulate an older install: no version file, an off-syllabus item still live, one teacher-edited item, one teacher-written item.
  fs.rmSync(path.join(dir, 'seed-version.json'));
  const old = seedNow.map((q) => ({ ...q }));
  old.find((q) => q.id === 'y12a-mcq-005').status = 'reviewed';
  old.find((q) => q.id === 'y12a-mcq-005').source = 'seed';
  const edited = old.find((q) => q.id === 'y9-mcq-001');
  edited.prompt = 'Teacher wording'; edited.source = 'seed-edited';
  old.push(normalise({ id: 'mine-1', type: 'mcq', level: 'y10', prompt: 'My own question?', choices: ['Yes', 'No'], correct: [0], explanation: 'x', source: 'manual' }));
  const newest = old.filter((q) => q.id !== 'y12a-persuasion-test');
  fs.writeFileSync(path.join(dir, 'questions.json'), JSON.stringify(newest));
  const bank = new QuestionBank(dir);
  assert.equal(bank.get('y12a-mcq-005').status, 'draft', 'off-syllabus item moved to the draft queue');
  assert.equal(bank.get('y9-mcq-001').prompt, 'Teacher wording', 'teacher edit kept');
  assert.ok(bank.get('mine-1'), 'teacher question kept');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'seed-version.json'))).version >= 2, true);
});

test('studied films carry forward: each year includes earlier years\' films, never later ones', async () => {
  const { eligible, STUDIED_YEAR } = await import('../server/bank.js');
  const bank = new QuestionBank(tmpDir());
  const filmsFor = (level) => new Set(eligible(bank, { levels: [level] }).map((q) => q.film).filter((f) => STUDIED_YEAR.has(f)));
  const y10 = filmsFor('y10'), y11 = filmsFor('y11a'), y12 = filmsFor('y12a');
  for (const f of y10) assert.equal(STUDIED_YEAR.get(f), 10);
  for (const f of y11) assert.ok(STUDIED_YEAR.get(f) <= 11, `${f} leaked into Year 11`);
  for (const f of y10) { assert.ok(y11.has(f), `Year 11 includes ${f}`); assert.ok(y12.has(f), `Year 12 includes ${f}`); }
  for (const f of y11) assert.ok(y12.has(f), `Year 12 includes ${f}`);
  assert.equal(y12.size, 12, 'all twelve studied films reach Year 12');
});

test('malformed socket messages never crash the server', { timeout: 60000 }, async () => {
  const srv = await boot();
  let crashed = null;
  const onCrash = (e) => { crashed = e; };
  process.on('uncaughtException', onCrash);
  const s = io(srv.url, { transports: ['websocket'], forceNew: true });
  await new Promise((r) => s.once('connect', r));
  const events = ['time', 'host:create', 'host:join', 'host:action', 'display:join', 'player:join', 'player:answer', 'player:challenge', 'player:director', 'player:emote', 'player:leave'];
  for (const ev of events) for (const junk of [null, 0, 'x', [], [null], true, { choices: 'x' }]) s.emit(ev, junk, () => {});
  await new Promise((r) => setTimeout(r, 400));
  process.off('uncaughtException', onCrash);
  assert.equal(crashed, null, crashed && crashed.stack);
  assert.equal((await fetch(srv.url + '/healthz').then((r) => r.json())).ok, true);
  s.close(); await srv.close();
});

test('teacher PIN guessing is throttled, but the right PIN works after a short wait', { timeout: 60000 }, async () => {
  const srv = await boot({ teacherPin: '4821' });
  const tryPin = (pin) => fetch(srv.url + '/api/pin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) }).then((r) => r.json());
  for (let i = 0; i < 5; i++) assert.equal((await tryPin('0000')).ok, false);
  const throttled = await tryPin('4821');
  assert.equal(throttled.ok, false, 'correct PIN refused while throttled');
  assert.match(throttled.error, /wait/i);
  await new Promise((r) => setTimeout(r, 3100));
  assert.equal((await tryPin('4821')).ok, true, 'correct PIN accepted after the wait');
  await srv.close();
});
