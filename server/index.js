// FINAL CUT server: static clients + Socket.IO game rooms + teacher REST API.
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
import crypto from 'node:crypto';
import { QuestionBank, LEVELS, TYPES, TOPICS, CATEGORIES, toCSV, fromCSV, validateOne } from './bank.js';
import { Room, sanitiseSettings, AVATARS, COLORS, EMOTES, DEFAULT_SETTINGS } from './room.js';
import { MINIGAME_LIST } from './minigames/index.js';
import { makeRoomCode } from './util.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export function createServer({ port = 0, dataDir = path.join(ROOT, 'data'), teacherPin = process.env.TEACHER_PIN || '', publicUrl = process.env.PUBLIC_URL || '', quiet = false, restore = true } = {}) {
  const app = express();
  const bank = new QuestionBank(dataDir);
  const snapshotDir = path.join(dataDir, 'rooms');
  const rooms = new Map();
  const log = (...a) => { if (!quiet) console.log(...a); };

  // ── Teacher PIN checking, with brute-force protection ──
  // A whole school usually shares ONE public IP address, so we never lock an address out
  // (a student mashing guesses would lock the teacher out too). Instead, after 5 wrong
  // guesses an address may only try once every 3 seconds: the real PIN still works,
  // but guessing thousands of PINs becomes impractically slow.
  const pinFails = new Map(); // ip -> { n, last }
  const sameText = (a, b) => {
    const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b ?? ''));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
  };
  /** 'ok' | 'wrong' | 'slow' */
  function checkPin(ip, pin) {
    if (!teacherPin) return 'ok';
    const now = Date.now();
    const f = pinFails.get(ip);
    if (f && f.n >= 5 && now - f.last < 3000) return 'slow';
    if (sameText(pin, teacherPin)) { pinFails.delete(ip); return 'ok'; }
    pinFails.set(ip, { n: (f && now - f.last < 3600e3 ? f.n : 0) + 1, last: now });
    if (pinFails.size > 10000) pinFails.clear();
    return 'wrong';
  }
  const PIN_MSG = { wrong: 'Incorrect teacher PIN.', slow: 'Too many attempts — wait a few seconds and try again.' };

  // HTTPS if certs are provided (most hosts terminate TLS for you instead).
  let server;
  if (process.env.SSL_KEY && process.env.SSL_CERT) {
    server = https.createServer({ key: fs.readFileSync(process.env.SSL_KEY), cert: fs.readFileSync(process.env.SSL_CERT) }, app);
  } else server = http.createServer(app);
  const io = new Server(server, { pingInterval: 10000, pingTimeout: 8000, maxHttpBufferSize: 1e6, cors: { origin: false } });

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Render's / any host's HTTPS proxy: req.ip is the real client
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '4mb' }));
  app.use(express.text({ type: 'text/csv', limit: '4mb' }));
  app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'], maxAge: '5m' }));
  app.get('/healthz', (_req, res) => res.json({ ok: true, rooms: rooms.size }));

  const baseUrl = (req) => publicUrl || `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers['x-forwarded-host'] || req.headers.host}`;

  // ── meta & QR ──
  app.get('/api/meta', (_req, res) => {
    res.json({ levels: LEVELS, types: TYPES, topics: [...new Set([...TOPICS, ...bank.questions.map((q) => q.topic)])], categories: CATEGORIES, minigames: MINIGAME_LIST, avatars: AVATARS, colors: COLORS, emotes: EMOTES, films: bank.films(), defaults: DEFAULT_SETTINGS, pinRequired: !!teacherPin, stats: bank.stats(), lanUrls: lanUrls(server) });
  });
  app.get('/api/qr', async (req, res) => {
    const text = String(req.query.text || '').slice(0, 300);
    if (!/^https?:\/\//.test(text)) return res.status(400).end();
    const svg = await QRCode.toString(text, { type: 'svg', margin: 1, color: { dark: '#14080aff', light: '#f3e6c8ff' } });
    res.type('image/svg+xml').send(svg);
  });

  // ── teacher-only question bank API ──
  const teacher = (req, res, next) => {
    const r = checkPin(req.ip, req.headers['x-teacher-pin']);
    if (r === 'ok') return next();
    res.status(r === 'slow' ? 429 : 401).json({ error: r === 'slow' ? PIN_MSG.slow : 'Teacher PIN required' });
  };
  app.get('/api/questions', teacher, (_req, res) => res.json(bank.questions));
  app.post('/api/questions', teacher, (req, res) => {
    const q = bank.upsert(req.body || {});
    res.json({ question: q, problems: validateOne(q) });
  });
  app.delete('/api/questions', teacher, (req, res) => res.json({ removed: bank.remove(req.body?.ids || []) }));
  app.post('/api/questions/bulk', teacher, (req, res) => res.json({ updated: bank.bulk(req.body?.ids || [], req.body?.patch || {}) }));
  app.get('/api/questions/validate', teacher, (_req, res) => res.json(bank.validate()));
  app.post('/api/questions/import', teacher, (req, res) => {
    let list = [];
    try {
      if (typeof req.body === 'string') list = req.body.trim().startsWith('[') ? JSON.parse(req.body) : fromCSV(req.body);
      else list = Array.isArray(req.body) ? req.body : req.body?.questions || [];
    } catch (e) {
      return res.status(400).json({ error: 'Could not read that file: ' + e.message });
    }
    const asDraft = req.query.draft !== '0';
    res.json(bank.importMany(list, { asDraft, replace: req.query.replace === '1' }));
  });
  app.get('/api/questions/export', teacher, (req, res) => {
    const ids = req.query.ids ? new Set(String(req.query.ids).split(',')) : null;
    const list = ids ? bank.questions.filter((q) => ids.has(q.id)) : bank.questions;
    if (req.query.format === 'csv') {
      res.setHeader('Content-Disposition', 'attachment; filename="final-cut-questions.csv"');
      return res.type('text/csv').send(toCSV(list));
    }
    res.setHeader('Content-Disposition', 'attachment; filename="final-cut-questions.json"');
    res.type('application/json').send(JSON.stringify(list, null, 2));
  });
  app.get('/api/history', teacher, (_req, res) => res.json(bank.history));
  app.delete('/api/history', teacher, (_req, res) => { bank.clearHistory(); res.json({ ok: true }); });
  app.post('/api/pin', (req, res) => { const r = checkPin(req.ip, req.body?.pin); res.json({ ok: r === 'ok', error: r === 'ok' ? undefined : PIN_MSG[r] }); });

  // ── rooms ──
  function createRoom(settings, joinBase) {
    const code = makeRoomCode(new Set(rooms.keys()));
    const room = new Room({ code, io, bank, settings, snapshotDir, joinBase });
    rooms.set(code, room);
    log(`[room ${code}] created`);
    return room;
  }
  function closeRoom(code) {
    const room = rooms.get(code);
    if (!room) return;
    io.to(`p:${code}`).emit('kicked', { reason: 'The screening has ended. Thanks for playing!' });
    io.to(`d:${code}`).emit('closed');
    room.destroy();
    rooms.delete(code);
    log(`[room ${code}] closed`);
  }
  if (restore && fs.existsSync(snapshotDir)) {
    for (const f of fs.readdirSync(snapshotDir).filter((x) => x.endsWith('.json'))) {
      try {
        const room = Room.restore(path.join(snapshotDir, f), { io, bank, snapshotDir });
        if (Date.now() - room.createdAt > 12 * 3600e3) { room.deleteSnapshot(); continue; }
        rooms.set(room.code, room);
        log(`[room ${room.code}] restored from snapshot (paused)`);
      } catch (e) { log('Could not restore', f, e.message); }
    }
  }
  // Sweep idle rooms (no activity for 4 hours).
  const sweeper = setInterval(() => {
    for (const [code, room] of rooms) if (Date.now() - room.lastActivity > 4 * 3600e3) closeRoom(code);
  }, 10 * 60e3);
  sweeper.unref();

  // ── sockets ──
  io.on('connection', (socket) => {
    const ctx = { role: null, code: null, pid: null };
    const getRoom = () => rooms.get(ctx.code);
    const ack = (cb, v) => { if (typeof cb === 'function') cb(v); };
    const ipOf = () => String(socket.handshake.headers['x-forwarded-for'] || socket.handshake.address || '').split(',')[0].trim();
    // Guard every handler: a malformed message (null, a string, an array…) from any client
    // must never throw — an uncaught exception would take the server down for every room.
    const on = (ev, fn, { raw = false } = {}) => socket.on(ev, (data, cb) => {
      const payload = raw ? data : data && typeof data === 'object' && !Array.isArray(data) ? data : {};
      try { fn(payload, typeof cb === 'function' ? cb : undefined); } catch (e) {
        console.error(`[socket ${ev}]`, e);
        ack(cb, { error: 'Something went wrong. Try again.' });
      }
    });

    on('time', (t0, cb) => ack(cb, { t0: Number(t0) || 0, server: Date.now() }), { raw: true });

    on('host:create', ({ pin, settings } = {}, cb) => {
      const pr = checkPin(ipOf(), pin);
      if (pr !== 'ok') return ack(cb, { error: PIN_MSG[pr] });
      const origin = publicUrl || originOf(socket);
      const room = createRoom(settings, origin);
      Object.assign(ctx, { role: 'host', code: room.code });
      socket.join(`h:${room.code}`);
      ack(cb, { code: room.code, hostToken: room.hostToken });
      room.dirty(true);
    });
    on('host:join', ({ code, hostToken } = {}, cb) => {
      const room = rooms.get(String(code || '').toUpperCase());
      if (!room || room.hostToken !== hostToken) return ack(cb, { error: 'Room not found or not yours.' });
      Object.assign(ctx, { role: 'host', code: room.code });
      socket.join(`h:${room.code}`);
      ack(cb, { ok: true });
      socket.emit('state', room.hostState());
    });
    on('host:action', (msg = {}, cb) => {
      const room = getRoom();
      if (ctx.role !== 'host' || !room) return ack(cb, { error: 'Not the host.' });
      const g = room.game;
      try {
        switch (msg.action) {
          case 'start':
            if (g.s.phase !== 'LOBBY' && g.s.phase !== 'WINNER') return ack(cb, { error: 'Already running.' });
            if (room.publicPlayers().length < 1) return ack(cb, { error: 'Nobody has joined yet.' });
            if (g.s.phase === 'WINNER') room.sessionId = Math.random().toString(36).slice(2, 10);
            g.start();
            break;
          case 'pause': g.pause(); break;
          case 'resume': g.resume(); break;
          case 'skip': g.skip(); break;
          case 'extend': g.extend(Number(msg.seconds) || 15); break;
          case 'finale': g.forceFinale(); break;
          case 'lobby':
            g.stop();
            room.game = new (g.constructor)(room);
            for (const p of room.players.values()) Object.assign(p, { score: 0, alive: true, atRisk: false, fragments: 0, finalePos: 0 });
            for (const [id, p] of room.players) if (p.removed) room.players.delete(id);
            room.dirty(true);
            break;
          case 'settings':
            room.settings = sanitiseSettings(msg.settings, room.settings);
            room.dirty(true);
            break;
          case 'kick': room.kick(String(msg.id)); break;
          case 'rename': if (!room.rename(String(msg.id), msg.name)) return ack(cb, { error: 'That name was not allowed.' }); break;
          case 'accept': if (!g.acceptAnswer(String(msg.key))) return ack(cb, { error: 'Can only accept during the answer reveal.' }); break;
          case 'bots': ack(cb, { added: room.addBots(Math.min(39, Math.max(1, Number(msg.count) || 6))) }); return;
          case 'removeBots': room.removeBots(); break;
          case 'close': closeRoom(room.code); return ack(cb, { ok: true });
          default: return ack(cb, { error: 'Unknown action' });
        }
        ack(cb, { ok: true });
      } catch (e) {
        console.error(e);
        ack(cb, { error: 'Something went wrong: ' + e.message });
      }
    });

    on('display:join', ({ code } = {}, cb) => {
      const room = rooms.get(String(code || '').toUpperCase());
      if (!room) return ack(cb, { error: 'No screening with that code.' });
      Object.assign(ctx, { role: 'display', code: room.code });
      socket.join(`d:${room.code}`);
      if (!room.joinBase) room.joinBase = publicUrl || originOf(socket);
      ack(cb, { ok: true });
      socket.emit('state', room.displayState());
    });

    on('player:join', ({ code, name, avatar, color, token: tok } = {}, cb) => {
      const room = rooms.get(String(code || '').toUpperCase().trim());
      if (!room) return ack(cb, { error: 'No screening with that code. Check the big screen.' });
      let p = tok ? [...room.players.values()].find((x) => x.token === tok) : null;
      if (p && p.removed) return ack(cb, { error: 'You were removed from this game by the teacher.' });
      if (!p) {
        if (!name) return ack(cb, { error: 'need-name' });
        const res = room.addPlayer({ name, avatar, color });
        if (res.error) return ack(cb, { error: res.error });
        p = res.player;
      }
      Object.assign(ctx, { role: 'player', code: room.code, pid: p.id });
      socket.join(`p:${room.code}:${p.id}`);
      socket.join(`p:${room.code}`);
      room.setConnected(p.id, true);
      ack(cb, { token: p.token, id: p.id, name: p.name, avatar: p.avatar, color: p.color, emotes: EMOTES });
      socket.emit('state', room.playerState(p.id));
    });
    on('player:answer', (data, cb) => {
      const room = getRoom();
      if (ctx.role !== 'player' || !room) return ack(cb, { ok: false });
      ack(cb, { ok: room.game.answer(ctx.pid, data) });
    });
    on('player:challenge', (data, cb) => {
      const room = getRoom();
      if (ctx.role !== 'player' || !room) return ack(cb, { ok: false });
      ack(cb, { ok: room.game.challengeInput(ctx.pid, data) });
    });
    on('player:director', ({ key } = {}, cb) => {
      const room = getRoom();
      if (ctx.role !== 'player' || !room) return ack(cb, { ok: false });
      ack(cb, { ok: room.game.directorChoose(ctx.pid, String(key)) });
    });
    on('player:emote', ({ emote } = {}) => {
      const room = getRoom();
      if (ctx.role === 'player' && room) room.emote(ctx.pid, emote);
    });
    on('player:leave', () => {
      const room = getRoom();
      if (ctx.role === 'player' && room && room.game.s.phase === 'LOBBY') { room.players.delete(ctx.pid); room.dirty(true); }
    });

    socket.on('disconnect', () => {
      const room = getRoom();
      if (!room || ctx.role !== 'player') return;
      // only mark offline if no other socket for this player remains
      const left = io.sockets.adapter.rooms.get(`p:${room.code}:${ctx.pid}`);
      if (!left || left.size === 0) room.setConnected(ctx.pid, false);
    });
  });

  return new Promise((resolve) => {
    server.listen(port, () => {
      const actual = server.address().port;
      log(`\n  FINAL CUT is running on port ${actual}`);
      for (const u of lanUrls(server)) log(`   → ${u}/host   (teacher)`);
      if (teacherPin) log('   Teacher PIN is enabled.');
      resolve({ app, server, io, rooms, bank, port: actual, close: () => new Promise((r) => { clearInterval(sweeper); for (const room of rooms.values()) room.game.stop(); io.close(); server.close(() => r()); }) });
    });
  });
}

function originOf(socket) {
  const h = socket.handshake.headers;
  const proto = h['x-forwarded-proto'] || (socket.handshake.secure ? 'https' : 'http');
  return `${proto}://${h['x-forwarded-host'] || h.host}`;
}
function lanUrls(server) {
  const addr = server.address();
  if (!addr) return [];
  const proto = server instanceof https.Server ? 'https' : 'http';
  const out = [`${proto}://localhost:${addr.port}`];
  for (const list of Object.values(os.networkInterfaces())) for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(`${proto}://${i.address}:${addr.port}`);
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  createServer({ port: Number(process.env.PORT) || 3000 });
}
