// In-browser stand-in for server/index.js, used only by the preview page.
// It runs the REAL Room + Game engine; only the network layer is simulated.
import seed from '../server/content/seed-questions.js';
import { normalise, LEVELS } from '../server/bank.js';
import { Room, sanitiseSettings, EMOTES } from '../server/room.js';
import { makeRoomCode } from '../server/util.js';

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const later = (fn) => setTimeout(fn, 0);

class Hub {
  constructor() { this.groups = new Map(); }
  join(name, sock) { if (!this.groups.has(name)) this.groups.set(name, new Set()); this.groups.get(name).add(sock); }
  to(name) {
    return { emit: (ev, data) => { const set = this.groups.get(name); if (!set) return; const payload = JSON.stringify(data); for (const s of set) later(() => s._fire(ev, JSON.parse(payload))); } };
  }
}

/** Mimics the subset of the socket.io client API the game's clients use. */
class ClientSocket {
  constructor(server) {
    this.server = server;
    this.handlers = {};
    this.connected = false;
    this.ctx = { role: null, code: null, pid: null };
    this.io = { on() {} };
    later(() => { this.connected = true; this._fire('connect'); });
  }
  on(ev, fn) { (this.handlers[ev] ??= []).push(fn); return this; }
  once(ev, fn) { const w = (...a) => { this.off(ev, w); fn(...a); }; return this.on(ev, w); }
  off(ev, fn) { this.handlers[ev] = (this.handlers[ev] || []).filter((f) => f !== fn); return this; }
  _fire(ev, ...a) { for (const f of [...(this.handlers[ev] || [])]) { try { f(...a); } catch (e) { console.error(e); } } }
  emit(ev, data, cb) {
    const reply = typeof cb === 'function' ? (v) => later(() => cb(clone(v))) : () => {};
    later(() => this.server.handle(this, ev, clone(data), reply));
    return this;
  }
  timeout() { return { emit: (ev, data, cb) => this.emit(ev, data, (v) => cb(null, v)) }; }
  connect() {}
  disconnect() {}
  close() {}
}

export class PreviewServer {
  constructor() {
    this.hub = new Hub();
    this.rooms = new Map();
    this.bank = {
      questions: seed.map(normalise),
      history: { sessions: [] },
      recentIds: () => new Set(),
      recordSession() {},
      films: () => [],
    };
  }
  connect() { return new ClientSocket(this); }
  createRoom(settings) {
    const code = makeRoomCode(new Set(this.rooms.keys()));
    const room = new Room({ code, io: this.hub, bank: this.bank, settings, snapshotDir: null, joinBase: '' });
    this.rooms.set(code, room);
    return room;
  }
  closeRoom(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    room.destroy();
    this.rooms.delete(code);
  }

  handle(sock, ev, data = {}, ack) {
    const ctx = sock.ctx;
    const room = this.rooms.get(ctx.code);
    const join = (name) => this.hub.join(name, sock);
    switch (ev) {
      case 'time': return ack({ t0: data, server: Date.now() });
      case 'host:join': {
        const r = this.rooms.get(String(data.code || '').toUpperCase());
        if (!r || r.hostToken !== data.hostToken) return ack({ error: 'Room not found.' });
        Object.assign(ctx, { role: 'host', code: r.code });
        join(`h:${r.code}`);
        ack({ ok: true });
        return sock._fire('state', clone(r.hostState()));
      }
      case 'host:action': {
        if (ctx.role !== 'host' || !room) return ack({ error: 'Not the host.' });
        const g = room.game;
        switch (data.action) {
          case 'start': if (!['LOBBY', 'WINNER'].includes(g.s.phase)) return ack({ error: 'Already running.' }); g.start(); break;
          case 'pause': g.pause(); break;
          case 'resume': g.resume(); break;
          case 'skip': g.skip(); break;
          case 'extend': g.extend(Number(data.seconds) || 15); break;
          case 'finale': g.forceFinale(); break;
          case 'settings': room.settings = sanitiseSettings(data.settings, room.settings); room.dirty(true); break;
          case 'bots': return ack({ added: room.addBots(Math.min(39, Math.max(1, Number(data.count) || 6))) });
          default: return ack({ error: 'Unknown action' });
        }
        return ack({ ok: true });
      }
      case 'display:join': {
        const r = this.rooms.get(String(data.code || '').toUpperCase());
        if (!r) return ack({ error: 'No screening with that code.' });
        Object.assign(ctx, { role: 'display', code: r.code });
        join(`d:${r.code}`);
        ack({ ok: true });
        return sock._fire('state', clone(r.displayState()));
      }
      case 'player:join': {
        const r = this.rooms.get(String(data.code || '').toUpperCase().trim());
        if (!r) return ack({ error: 'No screening with that code. Check the big screen.' });
        let p = data.token ? [...r.players.values()].find((x) => x.token === data.token) : null;
        if (!p) {
          if (!data.name) return ack({ error: 'need-name' });
          const res = r.addPlayer({ name: data.name, avatar: data.avatar, color: data.color });
          if (res.error) return ack({ error: res.error });
          p = res.player;
        }
        Object.assign(ctx, { role: 'player', code: r.code, pid: p.id });
        join(`p:${r.code}:${p.id}`);
        join(`p:${r.code}`);
        r.setConnected(p.id, true);
        ack({ token: p.token, id: p.id, name: p.name, avatar: p.avatar, color: p.color, emotes: EMOTES });
        return later(() => sock._fire('state', clone(r.playerState(p.id))));
      }
      case 'player:answer': return ack({ ok: ctx.role === 'player' && room ? room.game.answer(ctx.pid, data) : false });
      case 'player:challenge': return ack({ ok: ctx.role === 'player' && room ? room.game.challengeInput(ctx.pid, data) : false });
      case 'player:director': return ack({ ok: ctx.role === 'player' && room ? room.game.directorChoose(ctx.pid, String(data.key)) : false });
      case 'player:emote': if (ctx.role === 'player' && room) room.emote(ctx.pid, data.emote); return ack();
      case 'player:leave': if (ctx.role === 'player' && room && room.game.s.phase === 'LOBBY') { room.players.delete(ctx.pid); room.dirty(true); } return ack();
      default: return ack({ error: 'unknown event' });
    }
  }
}

export { LEVELS };
