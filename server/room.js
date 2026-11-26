// A room: players, settings, sockets, broadcasting, bots and persistence.
import fs from 'node:fs';
import path from 'node:path';
import { Game } from './game.js';
import { MINIGAMES } from './minigames/index.js';
import { cleanName, token, shortId, makeRng } from './util.js';

export const AVATARS = ['camcorder', 'reel', 'boom', 'clapper', 'popcorn', 'vhs', 'spotlight', 'ticket', 'glasses', 'megaphone', 'chair', 'projector', 'soda', 'canister'];
export const COLORS = ['crimson', 'amber', 'teal', 'violet', 'lime', 'rose', 'sky', 'bone'];
export const EMOTES = ['BRAVO!', 'NOOO!', 'HA!', 'BOO!', 'EEK!', 'CUT!'];
const BOT_NAMES = ['Reel Rita', 'Dolly Zoom', 'Key Grip', 'Best Boy', 'Foley Fred', 'Gaffer Gus', 'Clapper Kim', 'Boom Bo', 'Extra #4', 'Stunt Double', 'Script Sue', 'Focus Puller', 'Matte Pat', 'Rush Rae', 'Cue Card', 'Dailies Dee', 'Splice', 'Sprocket', 'Nitrate Nan', 'Lens Cap', 'Popcorn Pete', 'Usher Una', 'Trailer Tom', 'Credits Cass', 'Cameo Carl', 'Montage Mo', 'Jump Cut', 'Iris Out', 'Wipe Wendy', 'Dissolve Dan', 'Fade Fay', 'Cutaway Cy', 'Long Take', 'Close Up Cal', 'Wide Shot Will', 'Insert Ivy', 'Pan Pam', 'Tilt Tilly', 'Crane Cora', 'Grip Greg'];

export const DEFAULT_SETTINGS = {
  levels: ['y9'], mode: 'standard', timerMultiplier: 1,
  disabledMinigames: [], disabledTwists: [], disabledTopics: [],
  balance: { trivia: 35, knowledge: 40, applied: 25 },
  restrictFilms: false, studiedFilms: [],
  intensity: 'full', reducedMotion: false, lowSpec: false,
  music: 0.6, sfx: 0.8, narration: false, subtitles: true,
  allowLateJoin: true, maxPlayers: 40, timeScale: 1,
};

export function sanitiseSettings(input = {}, base = DEFAULT_SETTINGS) {
  const s = { ...base, ...input };
  const levels = ['y9', 'y10', 'y11g', 'y11a', 'y12g', 'y12a'];
  s.levels = (Array.isArray(s.levels) ? s.levels : [s.levels]).filter((l) => levels.includes(l));
  if (!s.levels.length) s.levels = ['y9'];
  s.mode = ['short', 'standard', 'extended'].includes(s.mode) ? s.mode : 'standard';
  s.timerMultiplier = Math.min(3, Math.max(0.5, Number(s.timerMultiplier) || 1));
  s.disabledMinigames = (s.disabledMinigames || []).filter((g) => g in MINIGAMES);
  if (s.disabledMinigames.length >= Object.keys(MINIGAMES).length) s.disabledMinigames = s.disabledMinigames.slice(1);
  s.disabledTwists = Array.isArray(s.disabledTwists) ? s.disabledTwists.map(String) : [];
  s.disabledTopics = Array.isArray(s.disabledTopics) ? s.disabledTopics.map(String) : [];
  const b = s.balance || {};
  s.balance = { trivia: clampN(b.trivia, 35), knowledge: clampN(b.knowledge, 40), applied: clampN(b.applied, 25) };
  if (s.balance.trivia + s.balance.knowledge + s.balance.applied === 0) s.balance = { ...DEFAULT_SETTINGS.balance };
  s.restrictFilms = !!s.restrictFilms;
  s.studiedFilms = Array.isArray(s.studiedFilms) ? s.studiedFilms.map(String) : [];
  s.intensity = s.intensity === 'mild' ? 'mild' : 'full';
  for (const k of ['reducedMotion', 'lowSpec', 'narration', 'subtitles', 'allowLateJoin']) s[k] = !!s[k];
  for (const k of ['music', 'sfx']) s[k] = Math.min(1, Math.max(0, Number(s[k]) || 0));
  s.maxPlayers = Math.min(40, Math.max(2, Number(s.maxPlayers) || 40));
  s.timeScale = Math.min(1, Math.max(0.005, Number(s.timeScale) || 1));
  return s;
}
const clampN = (v, d) => Math.min(100, Math.max(0, Number.isFinite(Number(v)) ? Number(v) : d));

export class Room {
  constructor({ code, io, bank, settings, snapshotDir, hostToken, joinBase }) {
    this.code = code;
    this.io = io;
    this.bank = bank;
    this.snapshotDir = snapshotDir;
    this.hostToken = hostToken || token();
    this.sessionId = shortId();
    this.settings = sanitiseSettings(settings);
    this.players = new Map();
    this.createdAt = Date.now();
    this.lastActivity = Date.now();
    this.joinBase = joinBase || '';
    this.emotes = [];
    this.botTimers = new Set();
    this.botRng = makeRng();
    this.game = new Game(this);
    this.flushTimer = null;
  }

  // ───────────── players ─────────────
  addPlayer({ name, avatar, color }) {
    const clean = cleanName(name);
    if (!clean) return { error: 'Please choose a different name.' };
    const phase = this.game.s.phase;
    let active = [...this.players.values()].filter((p) => !p.removed);
    if (active.length >= this.settings.maxPlayers && phase === 'LOBBY') {
      // In the lobby, a seat held by someone who has dropped off is freed for a new arrival.
      const gone = active.filter((p) => !p.connected && !p.isBot).sort((a, b) => a.joinedAt - b.joinedAt)[0];
      if (gone) { this.players.delete(gone.id); active = active.filter((p) => p !== gone); }
    }
    if (active.length >= this.settings.maxPlayers) return { error: 'This screening is full.' };
    if (phase !== 'LOBBY' && !this.settings.allowLateJoin) return { error: 'The film has already started. Ask your teacher to allow late entry.' };
    let unique = clean;
    for (let i = 2; active.some((p) => p.name.toLowerCase() === unique.toLowerCase()); i++) unique = `${clean.slice(0, 12)} ${i}`;
    const p = {
      id: shortId(), token: token(), name: unique,
      avatar: AVATARS.includes(avatar) ? avatar : AVATARS[active.length % AVATARS.length],
      color: COLORS.includes(color) ? color : COLORS[active.length % COLORS.length],
      score: 0, alive: !phase.startsWith('FINALE') && phase !== 'WINNER', atRisk: false, fragments: 0, finalePos: 0,
      connected: true, removed: false, isBot: false, joinedAt: Date.now(), lateJoin: phase !== 'LOBBY',
    };
    this.players.set(p.id, p);
    this.game.say('join', { name: p.name });
    this.dirty(true);
    return { player: p };
  }
  addBots(n) {
    const names = this.botRng.shuffle(BOT_NAMES);
    let added = 0;
    for (let i = 0; i < n; i++) {
      const res = this.addPlayer({ name: names[i % names.length], avatar: this.botRng.pick(AVATARS), color: this.botRng.pick(COLORS) });
      if (res.player) { res.player.isBot = true; res.player.skill = 0.35 + this.botRng() * 0.5; added++; }
    }
    return added;
  }
  removeBots() {
    for (const p of this.players.values()) if (p.isBot) this.players.delete(p.id);
    this.dirty(true);
  }
  kick(id) {
    const p = this.players.get(id);
    if (!p) return;
    p.removed = true;
    p.connected = false;
    this.io.to(`p:${this.code}:${id}`).emit('kicked', { reason: 'The teacher has removed you from this game.' });
    if (this.game.s.phase === 'LOBBY' || p.isBot) this.players.delete(id);
    this.dirty(true);
  }
  rename(id, name) {
    const p = this.players.get(id);
    const clean = cleanName(name);
    if (!p || !clean) return false;
    p.name = clean;
    this.dirty(true);
    return true;
  }
  setConnected(id, on) {
    const p = this.players.get(id);
    if (!p || p.removed) return;
    p.connected = on;
    this.lastActivity = Date.now();
    this.dirty();
  }
  emote(id, emote) {
    const p = this.players.get(id);
    if (!p || p.removed || !EMOTES.includes(emote)) return;
    const now = Date.now();
    if (p.lastEmote && now - p.lastEmote < 2500) return; // rate-limit
    p.lastEmote = now;
    this.io.to(`d:${this.code}`).emit('emote', { id, emote });
  }

  publicPlayer(id) {
    const p = this.players.get(id);
    if (!p) return null;
    return { id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score, alive: p.alive, atRisk: p.atRisk, fragments: p.fragments, finalePos: p.finalePos, connected: p.connected, isBot: !!p.isBot };
  }
  publicPlayers() {
    return [...this.players.values()].filter((p) => !p.removed).map((p) => this.publicPlayer(p.id));
  }

  // ───────────── lifecycle hooks ─────────────
  onPhase(phase) {
    this.lastActivity = Date.now();
    for (const t of this.botTimers) clearTimeout(t);
    this.botTimers.clear();
    this.scheduleBots(phase);
    this.dirty(true);
    this.snapshot();
  }

  // ───────────── bots (teacher "test game") ─────────────
  scheduleBots(phase) {
    const bots = [...this.players.values()].filter((p) => p.isBot && !p.removed);
    if (!bots.length) return;
    const g = this.game;
    const s = g.s;
    const span = Math.max(200, s.durationMs * 0.75);
    const later = (fn, frac) => {
      const t = setTimeout(() => { this.botTimers.delete(t); try { if (g.s.phaseId === s.phaseId) fn(); } catch (e) { console.error('[bot]', e); } }, Math.max(20, span * frac));
      this.botTimers.add(t);
    };
    const rng = this.botRng;
    for (const b of bots) {
      if (phase === 'QUESTION' || phase === 'FINALE_QUESTION') {
        later(() => {
          const c = g.s.current;
          const right = rng() < b.skill;
          if (c.multi) {
            const keys = right ? c.correctKeys.slice() : rng.shuffle(c.choices.map((x) => x.key)).slice(0, 1 + rng.int(3));
            g.answer(b.id, { phaseId: g.s.phaseId, choices: keys });
          } else {
            const key = right ? c.correctKeys[0] : rng.pick(c.choices).key;
            g.answer(b.id, { phaseId: g.s.phaseId, choice: key });
          }
        }, 0.15 + rng() * 0.8);
      } else if (phase === 'CHALLENGE') {
        const mod = MINIGAMES[s.challenge.id];
        const acts = mod.bot(s.challenge.state, b.id, rng, b.skill);
        acts.forEach((a, i) => later(() => g.challengeInput(b.id, { ...a, phaseId: g.s.phaseId }), Math.min(0.95, 0.2 + rng() * 0.4 + i * 0.08)));
      } else if (phase === 'DIRECTORS_PICK' && s.directors?.directorId === b.id) {
        later(() => g.directorChoose(b.id, rng.pick(s.directors.reels).key), 0.3);
      }
    }
  }

  // ───────────── broadcasting ─────────────
  /** Coalesce bursts of changes (30 students answering at once) into one broadcast. */
  dirty(immediate = false) {
    if (immediate) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
      this.broadcast();
      return;
    }
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => { this.flushTimer = null; try { this.broadcast(); } catch (e) { console.error('[broadcast]', e); } }, 60);
  }
  base() {
    const s = this.game.s;
    return {
      code: this.code, phase: s.phase, phaseId: s.phaseId, endsAt: s.endsAt, durationMs: s.durationMs, paused: s.paused,
      remainingMs: s.remainingMs, serverNow: Date.now(), round: s.round + 1, rounds: s.plan.length, qNumber: s.qNumber,
      line: s.line, settings: this.publicSettings(),
    };
  }
  publicSettings() {
    const st = this.settings;
    return { levels: st.levels, mode: st.mode, intensity: st.intensity, reducedMotion: st.reducedMotion, lowSpec: st.lowSpec, music: st.music, sfx: st.sfx, narration: st.narration, subtitles: st.subtitles };
  }
  displayState() {
    return { ...this.base(), players: this.publicPlayers(), data: this.game.displayData(), joinUrl: this.joinBase ? `${this.joinBase}/?room=${this.code}` : null };
  }
  playerState(id) {
    const p = this.players.get(id);
    return { ...this.base(), me: this.publicPlayer(id), data: p && !p.removed ? this.game.playerData(id) : {} };
  }
  hostState() {
    return { ...this.displayState(), settingsFull: this.settings, host: this.game.hostData(), sessionId: this.sessionId };
  }
  broadcast() {
    const io = this.io;
    if (!io) return;
    const disp = this.displayState();
    io.to(`d:${this.code}`).emit('state', disp);
    io.to(`h:${this.code}`).emit('state', { ...disp, settingsFull: this.settings, host: this.game.hostData(), sessionId: this.sessionId });
    for (const p of this.players.values()) {
      if (p.isBot || p.removed) continue;
      io.to(`p:${this.code}:${p.id}`).emit('state', this.playerState(p.id));
    }
  }

  // ───────────── persistence ─────────────
  snapshotPath() { return path.join(this.snapshotDir, `${this.code}.json`); }
  snapshot() {
    if (!this.snapshotDir) return;
    try {
      const data = {
        code: this.code, hostToken: this.hostToken, sessionId: this.sessionId, settings: this.settings, createdAt: this.createdAt, joinBase: this.joinBase,
        players: [...this.players.values()].filter((p) => !p.isBot).map(({ lastEmote, ...p }) => ({ ...p, connected: false })),
        game: this.game.s,
      };
      fs.mkdirSync(this.snapshotDir, { recursive: true });
      fs.writeFileSync(this.snapshotPath() + '.tmp', JSON.stringify(data));
      fs.renameSync(this.snapshotPath() + '.tmp', this.snapshotPath());
    } catch (e) {
      console.warn('snapshot failed', e.message);
    }
  }
  deleteSnapshot() {
    try { fs.unlinkSync(this.snapshotPath()); } catch { /* none */ }
  }
  static restore(file, { io, bank, snapshotDir }) {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const room = new Room({ code: data.code, io, bank, settings: data.settings, snapshotDir, hostToken: data.hostToken, joinBase: data.joinBase });
    room.sessionId = data.sessionId;
    room.createdAt = data.createdAt;
    for (const p of data.players) room.players.set(p.id, { ...p, connected: false });
    // Bots don't survive a restart; strip any references then resume paused.
    room.game = new Game(room, data.game);
    const g = room.game;
    if (!['LOBBY', 'WINNER'].includes(g.s.phase) && !g.s.paused) {
      g.s.paused = true;
      g.s.pausedAt = Date.now();
      g.s.remainingMs = Math.max(5000, (g.s.endsAt || Date.now()) - Date.now());
      g.s.endsAt = null;
    }
    g.s.line = { key: 'restore', text: 'The projector jammed, but the film survived. Your teacher can resume when everyone is back.', at: Date.now(), id: (g.s.line?.id || 0) + 1 };
    return room;
  }

  destroy() {
    this.game.stop();
    for (const t of this.botTimers) clearTimeout(t);
    clearTimeout(this.flushTimer);
    this.deleteSnapshot();
  }
}
