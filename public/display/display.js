// FINAL CUT — projector display.
import { connect, h } from '/shared/net.js';
import { avatarSVG, esc, GLYPHS, LETTER_COLOR, COLOR_HEX } from '/shared/art.js';
import * as SC from '/shared/scenes.js';
import { Sound } from '/shared/audio.js';
import { ENVS, PROJECTIONIST } from './envs.js';

const params = new URLSearchParams(location.search);
const hostToken = new URLSearchParams(location.hash.slice(1)).get('host');
let code = (params.get('room') || '').toUpperCase();
const sound = new Sound();
const stage = document.getElementById('stage');
const world = document.getElementById('world');
const screenEl = document.getElementById('screen');
const content = document.getElementById('content');
const castEl = document.getElementById('cast');
const hud = document.getElementById('hud');
const fx = document.getElementById('fx');
let net, S = null, prevS = null, lastPhaseId = -1, currentEnv = null, lastLineId = 0, hostNet = null;
const actors = new Map();

// ───────── stage scaling ─────────
function fit() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px, ${(innerHeight - 1080 * k) / 2}px) scale(${k})`;
}
addEventListener('resize', fit); fit();

// ───────── environments ─────────
for (const name of Object.keys(ENVS)) {
  const el = h('section', { class: `env env-${name}`, 'data-env': name, html: ENVS[name]() });
  world.append(el);
}
const envEl = (n) => world.querySelector(`[data-env="${n}"]`);
const CAMERA = {
  LOBBY: 'scale(1)', INTRO: 'scale(1)', QUESTION: 'scale(1.035) translateY(8px)', REVEAL: 'scale(1.035) translateY(8px)',
  RESULTS: 'scale(1.02)', ROUND_INTRO: 'scale(1.06)', FINALE_QUESTION: 'scale(1.04)', WINNER: 'scale(1.12) translateY(30px)',
  CHALLENGE: 'scale(1.04)', DIRECTORS_PICK: 'scale(1.05)',
};
function setEnv(name, phase) {
  const reduced = document.body.classList.contains('reduced-motion');
  if (currentEnv !== name) {
    const old = currentEnv && envEl(currentEnv);
    const nu = envEl(name);
    if (old) {
      old.classList.add('whip-out');
      old.classList.remove('on');
      setTimeout(() => old.classList.remove('whip-out'), 600);
      if (!reduced) { sound.play('whoosh'); filmBurn(); }
    }
    nu.classList.add('whip-in');
    requestAnimationFrame(() => requestAnimationFrame(() => { nu.classList.remove('whip-in'); nu.classList.add('on'); }));
    currentEnv = name;
  }
  envEl(name).style.transform = CAMERA[phase] || 'scale(1)';
}
function filmBurn() {
  const b = h('div', { style: { position: 'absolute', inset: 0, background: 'radial-gradient(circle at 70% 40%, #fff8e0 0%, #ffb347 25%, rgba(120,30,0,.6) 50%, transparent 75%)', mixBlendMode: 'screen', opacity: 0, transition: 'opacity .25s' } });
  fx.append(b);
  requestAnimationFrame(() => { b.style.opacity = 1; setTimeout(() => { b.style.opacity = 0; setTimeout(() => b.remove(), 400); }, 220); });
}
function flash() {
  const b = h('div', { style: { position: 'absolute', inset: 0, background: '#fff', opacity: 0.55, transition: 'opacity .3s' } });
  fx.append(b);
  requestAnimationFrame(() => { b.style.opacity = 0; setTimeout(() => b.remove(), 350); });
}

// ───────── projectionist & subtitles ─────────
const pj = h('div', { class: 'pj', html: PROJECTIONIST });
const subs = h('div', { class: 'subs' });
stage.append(pj, subs);
let subTimer = null, lineQueue = [];
function sayLine(line) {
  if (!line || line.id === lastLineId) return;
  lastLineId = line.id;
  lineQueue = line.lines ? line.lines.slice() : [line.text];
  nextSub();
  if (S?.settings?.narration) sound.speak(line.lines ? line.lines.join(' ') : line.text);
}
function nextSub() {
  clearTimeout(subTimer);
  const t = lineQueue.shift();
  if (!t) { subs.classList.remove('on'); pj.classList.remove('on', 'talk'); return; }
  if (S?.settings?.subtitles !== false) { subs.textContent = t; subs.classList.toggle('long', t.length > 110); subs.classList.add('on'); }
  pj.classList.add('on', 'talk');
  const ms = 1600 + t.length * 52;
  setTimeout(() => pj.classList.remove('talk'), ms - 600);
  subTimer = setTimeout(nextSub, ms);
}

// ───────── timer ─────────
const timer = h('div', { class: 'reel-timer', html: `<svg viewBox="0 0 170 170"><defs><radialGradient id="reelMetal" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#d8dde2"/><stop offset=".45" stop-color="#7d848c"/><stop offset="1" stop-color="#2b2f34"/></radialGradient></defs><circle cx="85" cy="85" r="80" fill="url(#reelMetal)" stroke="#1b1d20" stroke-width="5"/><g class="spool">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${85 + Math.cos(a * Math.PI / 180) * 46}" cy="${85 + Math.sin(a * Math.PI / 180) * 46}" r="13" fill="#070203"/>`).join('')}</g><circle class="arc" cx="85" cy="85" r="68" fill="none" stroke="#e8b04b" stroke-width="12" stroke-dasharray="427" stroke-dashoffset="0" transform="rotate(-90 85 85)"/><circle cx="85" cy="85" r="47" fill="#1d1012" stroke="#0b0506" stroke-width="3"/></svg><div class="num"></div>` });
timer.style.display = 'none';
stage.append(timer);
let lastTick = null;
function tickTimer() {
  requestAnimationFrame(tickTimer);
  if (!S || !net) return;
  const timed = ['QUESTION', 'CHALLENGE', 'FINALE_QUESTION', 'DIRECTORS_PICK'].includes(S.phase);
  timer.style.display = timed ? '' : 'none';
  if (!timed) return;
  const rem = net.remaining(S);
  const frac = Math.max(0, Math.min(1, rem / (S.durationMs || 1)));
  const secs = Math.ceil(rem / 1000);
  timer.querySelector('.num').textContent = secs;
  timer.querySelector('.arc').setAttribute('stroke-dashoffset', String(427 * (1 - frac)));
  timer.querySelector('.spool').style.transform = `rotate(${(1 - frac) * 720}deg)`;
  timer.classList.toggle('urgent', secs <= 5 && !S.paused);
  if (secs <= 5 && secs > 0 && secs !== lastTick && !S.paused) { lastTick = secs; sound.play(secs <= 3 ? 'tock' : 'tick'); }
}
requestAnimationFrame(tickTimer);

// ───────── cast ─────────
const nameOf = (id) => S.players.find((p) => p.id === id)?.name || '?';
function actorFor(p) {
  let a = actors.get(p.id);
  if (!a) {
    const el = h('div', { class: 'actor', style: { '--pc': COLOR_HEX[p.color] } }, h('div', { class: 'av' }), h('div', { class: 'nm' }), h('div', { class: 'tags' }));
    castEl.append(el);
    a = { el, key: '' };
    actors.set(p.id, a);
    el.style.transform = 'translate(960px, 1300px)';
  }
  return a;
}
function setMood(p, mood) {
  const a = actorFor(p);
  const key = `${p.avatar}|${p.color}|${p.alive}|${mood}`;
  if (a.key !== key) {
    a.el.querySelector('.av').innerHTML = avatarSVG(p.avatar, p.color, { ghost: !p.alive, mood });
    a.key = key;
  }
  a.el.classList.toggle('ghost', !p.alive);
  a.el.querySelector('.av').classList.toggle('ghost', !p.alive);
  a.el.querySelector('.av').classList.toggle('offline', !p.connected);
  a.el.querySelector('.nm').textContent = p.name;
}
function setTag(id, cls, text) {
  const a = actors.get(id);
  if (!a) return;
  const t = a.el.querySelector('.tags');
  t.innerHTML = cls ? `<div class="tag ${cls}">${esc(text)}</div>` : '';
}
function react(id, yes) {
  const a = actors.get(id);
  if (!a) return;
  const av = a.el.querySelector('.av');
  av.classList.remove('react-yes', 'react-no');
  void av.offsetWidth;
  av.classList.add(yes ? 'react-yes' : 'react-no');
}

/** Layout modes return { id: {x, y(feet), s} } */
function layout(mode, players) {
  const out = {};
  const n = players.length;
  if (mode === 'lobby') {
    const s = n <= 8 ? 1.35 : n <= 16 ? 1.1 : n <= 28 ? 0.9 : 0.78;
    const perRow = Math.max(6, Math.ceil(n / 3));
    players.forEach((p, i) => {
      const row = Math.floor(i / perRow), col = i % perRow, rowN = Math.min(perRow, n - row * perRow);
      const span = Math.min(1100, rowN * 120 * s);
      out[p.id] = { x: 960 - span / 2 + (span / Math.max(1, rowN)) * (col + 0.5) + (row % 2) * 30, y: 820 + row * 105 * s, s };
    });
  } else if (mode === 'seats' || mode === 'strip') {
    const rows = n > 18 ? 2 : 1;
    const perRow = Math.ceil(n / rows);
    const s = Math.min(mode === 'strip' ? 0.85 : 1.0, 1700 / perRow / 112);
    players.forEach((p, i) => {
      const row = Math.floor(i / perRow), col = i % perRow, rowN = Math.min(perRow, n - row * perRow);
      const span = rowN * 112 * s;
      out[p.id] = { x: 960 - span / 2 + 112 * s * (col + 0.5), y: rows === 2 ? (row === 0 ? 975 : 1055) : 1045, s, z: row };
    });
  } else if (mode === 'top') {
    // players line up along the top of the set, names above in their colour
    const rows = n > 16 ? 2 : 1;
    const perRow = Math.ceil(n / rows);
    const s = Math.min(1.05, 1500 / perRow / 118);
    players.forEach((p, i) => {
      const row = Math.floor(i / perRow), col = i % perRow, rowN = Math.min(perRow, n - row * perRow);
      const span = rowN * 118 * s;
      out[p.id] = { x: 960 - span / 2 + 118 * s * (col + 0.5) + (row ? 59 * s : 0), y: rows === 2 ? 150 + row * 128 : 210, s, z: row };
    });
  } else if (mode === 'track') {
    const f = S.data.finale;
    const frames = f.track + 1;
    const fw = (1800 - 6 * f.track) / (frames + 0.3);
    const byPos = {};
    for (const p of players) (byPos[Math.min(f.track, p.finalePos)] ??= []).push(p);
    for (const [pos, list] of Object.entries(byPos)) {
      const cols = list.length > 8 ? 3 : list.length > 2 ? 2 : 1;
      const rowsNeeded = Math.ceil(list.length / cols);
      const s = Math.min(0.9, (fw - 6) / cols / 100, 440 / rowsNeeded / 175);
      const fx0 = 60 + pos * (fw + 6);
      list.forEach((p, i) => {
        const c = i % cols, r = Math.floor(i / cols);
        out[p.id] = { x: fx0 + (fw / cols) * (c + 0.5) + (Number(pos) === f.track ? fw * 0.15 : 0), y: 590 + (r + 1) * Math.min(175 * s, 440 / rowsNeeded), s };
      });
    }
  } else if (mode === 'winner') {
    const w = S.data.winner?.winnerId;
    const rest = players.filter((p) => p.id !== w);
    const perRow = Math.max(1, rest.length);
    const s = Math.min(0.75, 1700 / perRow / 110);
    rest.forEach((p, i) => { out[p.id] = { x: 960 - (perRow * 110 * s) / 2 + 110 * s * (i + 0.5), y: 1060, s }; });
    if (w) out[w] = { x: 620, y: 860, s: 4.2, z: 5 };
  } else if (mode === 'spot') {
    // at-risk players in a spotlight row, the rest in a strip
    const risk = players.filter((p) => S.data.atRisk?.includes(p.id));
    const rest = players.filter((p) => !S.data.atRisk?.includes(p.id));
    Object.assign(out, layout('strip', rest));
    const s = Math.min(1.3, 1500 / Math.max(1, risk.length) / 115);
    risk.forEach((p, i) => { out[p.id] = { x: 960 - (risk.length * 115 * s) / 2 + 115 * s * (i + 0.5), y: 745, s: Math.min(s, 1.0), z: 3 }; });
  }
  return out;
}
function placeCast(mode) {
  const players = S.players;
  const ids = new Set(players.map((p) => p.id));
  for (const [id, a] of actors) if (!ids.has(id)) { a.el.remove(); actors.delete(id); }
  castEl.classList.toggle('top', mode === 'top');
  const pos = mode === 'hidden' ? {} : layout(mode, players);
  for (const p of players) {
    const a = actorFor(p);
    const ps = pos[p.id];
    if (!ps) { a.el.classList.add('hidden'); continue; }
    a.el.classList.remove('hidden');
    a.el.style.transform = `translate(${ps.x - 50}px, ${ps.y - 120}px) scale(${ps.s})`;
    a.el.style.zIndex = String(ps.z || 0);
    a.el.querySelector('.nm').style.display = ps.s < 0.42 || ps.s > 2 ? 'none' : '';
  }
}

// ───────── helpers for phases ─────────
const answerBox = (c, opts = {}) => {
  const letter = c.label || 'A';
  const col = LETTER_COLOR[letter];
  return `<div class="ans ${opts.small ? 'small' : ''} ${opts.cls || ''}" data-key="${c.key}" style="--lc:${col}"><div class="badge" style="background:${col}">${letter}<span class="glyph" style="background:${col}">${GLYPHS[letter] || ''}</span></div><div class="t">${esc(c.text)}</div><div class="pile"></div>${opts.count != null ? `<div class="count">${opts.count}</div>` : ''}<div class="bar"></div></div>`;
};
function mediaHTML(m) {
  if (!m) return '';
  if (m.kind === 'shot') return SC.shotStill(m);
  if (m.kind === 'storyboard') return `<div class="strip" style="gap:8px">${m.panels.map((p) => `<div style="width:150px">${SC.storyboardPanel(p, { showLabel: true })}</div>`).join('')}</div>`;
  return '';
}
function promptClass(t) { return t.length > 150 ? 'xlong' : t.length > 95 ? 'long' : ''; }

// ───────── phase renderers ─────────
const ENV_OF = { LOBBY: 'lobby', INTRO: 'auditorium', ROUND_INTRO: 'auditorium', TWIST: 'auditorium', DIRECTORS_PICK: 'booth', QUESTION: 'auditorium', REVEAL: 'auditorium', RESULTS: 'auditorium', FINALE_INTRO: 'corridor', FINALE_QUESTION: 'corridor', FINALE_REVEAL: 'corridor', WINNER: 'corridor' };
// Rotating B-movie poster colourways for question screens: [glow, deep].
const POSTER_PALETTES = [['#b3202d', '#2a0408'], ['#1f7a8c', '#06222a'], ['#6b3fb3', '#170a2e'], ['#c2661c', '#2e1204'], ['#2f8a4a', '#07210f']];
// Each minigame's poster colourway: [glow, deep].
const GAME_PAL = { continuity: ['#c8402f', '#2a0606'], editing: ['#1f8a8c', '#03201f'], sound: ['#6b3fb3', '#140829'], missing: ['#c98a1c', '#2a1604'], genre: ['#c23a78', '#2a0616'], script: ['#8f6a2e', '#1f1306'], focus: ['#2c6fb3', '#06182e'], narrator: ['#2f8a4a', '#07210f'] };
function gameBg(id) {
  const [a, b] = GAME_PAL[id] || GAME_PAL.continuity;
  return h('div', { class: 'game-bg', style: { '--c1': a, '--c2': b } });
}
const GAME_COLOR = { continuity: '#ff6b5a', editing: '#7fe8d8', sound: '#b48cff', missing: '#ffd98a', genre: '#ef6f97', script: '#f3e6c8', focus: '#4fb3e8', narrator: '#8de36b' };

function render(fresh) {
  const d = S.data || {};
  const env = ENV_OF[S.phase] || d.game?.scene || 'auditorium';
  setEnv(env === 'editing' || env === 'booth' || env === 'auditorium' || ENVS[env] ? env : 'auditorium', S.phase);
  document.body.classList.toggle('alarm', S.phase === 'TWIST');
  document.body.className = document.body.className.replace(/\b(phase|env-is)-\S+/g, '').trim();
  document.body.classList.add(`phase-${S.phase}`, `env-is-${currentEnv}`);
  envEl('auditorium').classList.toggle('closed', S.phase === 'INTRO' && fresh && false);
  envEl('corridor').classList.toggle('escape', S.phase === 'WINNER');
  for (const p of S.players) setMood(p, 'idle');

  // HUD
  hud.innerHTML = '';
  if (S.joinUrl && S.phase !== 'LOBBY') hud.append(h('div', { class: 'hud-code', html: `${esc(S.joinUrl.replace(/^https?:\/\//, '').replace(/\/\?room=.*/, ''))} &nbsp;<b>${esc(S.code)}</b>` }));
  if (S.rounds && !['LOBBY', 'WINNER'].includes(S.phase)) hud.append(h('div', { class: 'hud-round' }, S.phase.startsWith('FINALE') ? 'THE FINAL SCREENING' : `REEL ${Math.min(S.round, S.rounds)} / ${S.rounds}`));
  if (S.paused) hud.append(h('div', { class: 'paused-banner', html: '<div class="card"><h1>INTERMISSION</h1><p>The projectionist is changing reels. Please stay in your seats.</p></div>' }));

  if (!fresh) return update();
  screenEl.className = '';
  screenEl.innerHTML = '';
  content.innerHTML = '';
  const fn = PHASES[S.phase];
  if (fn) fn(d);
  sounds();
}
function update() {
  const d = S.data || {};
  if (S.phase === 'LOBBY') { PHASES.LOBBY(d, true); return; }
  if (S.phase === 'QUESTION' || S.phase === 'FINALE_QUESTION') {
    const ans = new Set(d.answered || []);
    for (const p of S.players) if (S.phase === 'QUESTION') setTag(p.id, ans.has(p.id) ? 'in' : (p.atRisk && p.alive ? 'risk' : ''), ans.has(p.id) ? 'LOCKED IN' : 'AT RISK');
    const l = document.querySelector('.locked');
    if (l) l.textContent = `${ans.size} / ${S.players.filter((p) => p.connected).length} LOCKED IN`;
  }
  if (S.phase === 'CHALLENGE') {
    const done = new Set(d.done || []);
    for (const p of S.players) setTag(p.id, done.has(p.id) ? 'in' : (d.atRisk?.includes(p.id) ? 'risk' : ''), done.has(p.id) ? 'DONE' : 'AT RISK');
    const dc = document.querySelector('.done-count b');
    if (dc) dc.textContent = `${done.size}/${S.players.filter((p) => p.connected).length}`;
    if (d.game.id === 'focus') drawHist(d.view.locks || []);
  }
  if (S.phase === 'DIRECTORS_PICK' && d.chosen) document.querySelectorAll('.can').forEach((c) => c.classList.toggle('chosen', c.dataset.key === d.chosen));
  if (S.phase === 'REVEAL') PHASES.REVEAL(d); // teacher override re-scores
}

const PHASES = {
  LOBBY(d, partial) {
    placeCast('lobby');
    for (const p of S.players) setTag(p.id, '', '');
    const url = S.joinUrl || location.origin + '/?room=' + S.code;
    const short = url.replace(/^https?:\/\//, '').replace(/\/\?room=.*/, '');
    if (!partial || !content.querySelector('.booth-panel')) {
      content.innerHTML = `
        <div class="lobby-left"><div class="kicker">NOW SEATING</div><div class="wait" id="lobbyWait">Grab your phone. Visit the address, type the code, pick a cursed character.</div></div>
        <div class="booth-panel"><div class="lbl">GO TO</div><div class="url">${esc(short)}</div><div class="lbl">ROOM CODE</div>
        <div class="code">${S.code.split('').map((c) => `<span>${c}</span>`).join('')}</div>
        <img alt="QR code to join" src="/api/qr?text=${encodeURIComponent(url)}"><div class="count" id="lobbyCount"></div></div>`;
    }
    const n = S.players.length;
    content.querySelector('#lobbyCount').textContent = n ? `${n} IN THE AUDIENCE` : 'THE AUDITORIUM IS EMPTY…';
    sound.music('lobby');
  },
  INTRO() {
    placeCast('seats');
    screenEl.className = 'on dark';
    screenEl.innerHTML = `<div class="scratches"></div><div class="center-card title-card"><div class="kicker">THE PARAMOUNT PALACE PRESENTS</div><div class="marquee-title" style="font-size:150px;line-height:1">FINAL CUT</div><div class="kicker" style="color:var(--bone)">THE LAST SCREENING</div></div>`;
    sound.play('projector');
    sound.music(null);
  },
  ROUND_INTRO(d) {
    placeCast('seats');
    const ri = d.roundInfo || {};
    screenEl.className = 'on';
    screenEl.innerHTML = `<div class="leader"><svg viewBox="0 0 600 600"><circle cx="300" cy="300" r="280" fill="none" stroke="#1a0c0e" stroke-width="6"/><circle cx="300" cy="300" r="220" fill="none" stroke="#1a0c0e" stroke-width="4"/><path d="M0 300H600M300 0V600" stroke="#1a0c0e" stroke-width="3"/><path class="sweep" d="M300 300 L300 20 A280 280 0 0 1 560 200 Z" fill="#000" opacity=".25"/><text x="300" y="370" text-anchor="middle" font-family="Bungee" font-size="220" fill="#1a0c0e" id="leaderNum">3</text></svg><div class="leader-info">REEL ${ri.n} OF ${ri.total}${ri.minigame ? ` · CHALLENGE: ${esc(ri.minigame)}` : ''}${ri.twist ? ' · ⚠ SOMETHING IS WRONG WITH THIS REEL' : ''}</div></div>`;
    let k = 3;
    const step = Math.max(200, (S.durationMs || 3000) / 3.4);
    sound.play('tock');
    const iv = setInterval(() => { k--; const el = document.getElementById('leaderNum'); if (!el || k < 1) return clearInterval(iv); el.textContent = k; sound.play('tock'); }, step);
  },
  TWIST(d) {
    placeCast('seats');
    const t = d.twistInfo || {};
    const names = { DOUBLE_FEATURE: 'DOUBLE<br>FEATURE', DIRECTORS_CUT: 'DIRECTOR\'S<br>CUT', SECOND_TAKE: 'SECOND<br>TAKE', SILENT_FILM: 'SILENT<br>FILM', PLOT_TWIST: 'PLOT<br>TWIST' };
    const desc = { DOUBLE_FEATURE: 'The next two questions are linked — and worth DOUBLE points.', DIRECTORS_CUT: `${esc(t.director?.name || 'Someone')} picks the next reel. One is harder. Nobody knows which.`, SECOND_TAKE: 'Anyone about to be cut this round gets one more question to save themselves.', SILENT_FILM: 'The next question is pictures only. Read the image.', PLOT_TWIST: esc(t.plotText || '') };
    content.innerHTML = `<div class="alarm-light" style="left:200px"></div><div class="alarm-light" style="right:200px;animation-delay:-.7s"></div><div class="center-card title-card twist-card"><div class="kicker">⚠ PROJECTOR MALFUNCTION ⚠</div><h1>${names[t.twist] || 'TWIST'}</h1><p>${desc[t.twist] || ''}</p></div>`;
    sound.play('twist');
  },
  DIRECTORS_PICK(d) {
    placeCast('hidden');
    const dir = d.director;
    content.innerHTML = `<div class="game-title"><h1 class="marquee-title">DIRECTOR'S CUT</h1><p>${esc(dir?.name)} — choose the next reel on your phone.</p></div>
      <div style="position:absolute;left:0;right:0;top:330px;display:flex;justify-content:center;gap:160px">${d.reels.map((r) => `<div class="can" data-key="${r.key}" style="text-align:center;transition:transform .5s, filter .5s"><svg viewBox="0 0 200 140" width="420"><ellipse cx="100" cy="110" rx="96" ry="26" fill="#3a3f46"/><rect x="4" y="50" width="192" height="60" fill="#6a6f76"/><ellipse cx="100" cy="50" rx="96" ry="26" fill="#aab0b8"/><rect x="40" y="70" width="120" height="30" fill="#f3e6c8"/><text x="100" y="92" text-anchor="middle" font-family="Bungee" font-size="20" fill="#1a0c0e">REEL ${r.key}</text></svg><div style="font-family:var(--f-marquee);font-size:52px;color:var(--gold-hi)">${esc(r.topic.toUpperCase())}</div></div>`).join('')}</div>
      <div class="risk-note" style="top:690px">One reel is harder. Only the projectionist knows which.</div>`;
    if (dir) { const p = S.players.find((x) => x.id === dir.id); if (p) { placeCast('strip'); } }
    if (!document.getElementById('dc-style')) document.head.append(h('style', { id: 'dc-style', html: '.can.chosen{transform:scale(1.15) rotate(-3deg);filter:drop-shadow(0 0 40px #ffd98a)}' }));
  },
  QUESTION(d) {
    placeCast('top');
    const q = d.question;
    const finale = false;
    void finale;
    screenEl.className = 'on hand' + (q.silent ? ' silent' : '');
    const chips = [`<span>QUESTION ${q.number}</span>`, q.topic && !q.silent ? `<span class="chip">${esc(q.topic.toUpperCase())}</span>` : '', q.double ? '<span class="chip hot">DOUBLE POINTS</span>' : '', q.secondTake ? `<span class="chip hot">SECOND TAKE: ${q.doomed.map(nameOf).map(esc).join(', ')}</span>` : '', q.director ? `<span class="chip">${esc(q.director.name)}'S PICK</span>` : '', q.film ? `<span class="chip">${esc(q.film)}</span>` : ''].join('');
    const media = mediaHTML(q.media);
    screenEl.innerHTML = `${q.silent ? '<div class="intertitle"></div><div class="scratches"></div>' : ''}<div class="q-wrap"><div class="q-meta">${chips}</div>
      <div class="q-prompt ${promptClass(q.prompt)}">${esc(q.prompt)}</div>
      <div class="q-body">${media ? `<div class="q-media">${media}</div>` : ''}<div class="answers ${media ? 'one-col' : ''}">${q.choices.map((c) => answerBox(c, { small: !!media || q.choices.length > 4 || Math.max(...q.choices.map((x) => x.text.length)) > 38 })).join('')}</div></div>
      <div class="locked"></div></div>`;
    update();
    sound.music(q.silent ? null : 'question');
  },
  REVEAL(d) {
    placeCast('top');
    const q = d.question;
    if (!screenEl.querySelector('.answers')) PHASES.QUESTION({ question: q, answered: [] });
    if (screenEl.dataset.revealed === String(S.phaseId) && !d.overrideRedraw) {
      // teacher override: just re-mark answers and scores
      markAnswers(q, true);
      return awardTags(d, q);
    }
    screenEl.dataset.revealed = String(S.phaseId);
    sound.music(null);
    const wrap = screenEl.querySelector('.q-wrap');
    screenEl.querySelector('.locked')?.remove();
    // 1. every character lands on the answer they picked
    const picks = Object.entries(d.picks || {});
    picks.forEach(([pid, key], i) => {
      const p = S.players.find((x) => x.id === pid);
      const pile = screenEl.querySelector(`.ans[data-key="${key}"] .pile`);
      if (!p || !pile) return;
      setTimeout(() => {
        pile.append(h('div', { class: 'head', title: p.name, html: avatarSVG(p.avatar, p.color, { ghost: !p.alive }) }));
        if (i % 3 === 0) sound.play('pop');
      }, 150 + i * Math.min(90, 1100 / Math.max(1, picks.length)));
    });
    // 2. the truth drops
    setTimeout(() => {
      wrap.classList.add('revealed');
      markAnswers(q, false);
      wrap.append(h('div', { class: 'explain' }, q.explanation || ''));
      awardTags(d, q);
    }, 1500);
  },
  CHALLENGE_INTRO(d) {
    placeCast('spot');
    const g = d.game;
    content.innerHTML = `<div class="burst" style="--c1:${GAME_COLOR[g.id]}"></div><div class="game-title title-card" style="position:absolute;left:50%;top:150px;transform:translate(-50%,-50%);width:1800px"><div class="kicker">THE CUTTING ROOM</div><h1 class="marquee-title" style="color:${GAME_COLOR[g.id]}">${esc(g.title)}</h1><p>${esc(g.tagline)}</p></div>
      <div class="howto">${g.howTo.map((t, i) => `<div style="--r:${[-1.5, 1, -0.5][i]}deg;animation-delay:${0.3 + i * 0.2}s"><b>${i + 1}</b>${esc(t)}</div>`).join('')}</div>
      ${d.plot ? `<div class="plot-banner">PLOT TWIST: ${esc(d.plot.text)}</div>` : `<div class="risk-note ${d.atRisk.length ? '' : 'calm'}">${d.atRisk.length ? `${d.atRisk.length} PLAYING FOR THEIR LIVES · EVERYONE ELSE PLAYS FOR POINTS` : 'NOBODY AT RISK · PLAY FOR POINTS & REEL FRAGMENTS'}</div>`}`;
    content.prepend(gameBg(g.id));
    for (const p of S.players) setTag(p.id, d.atRisk.includes(p.id) ? 'risk' : '', 'AT RISK');
    sound.play('sting');
    sound.music('challenge');
  },
  CHALLENGE(d) {
    placeCast('strip');
    const g = d.game, v = d.view;
    const board = h('div', { class: `board game-${g.id}` });
    content.append(gameBg(g.id), h('div', { class: 'game-tag' }, g.title), board, h('div', { class: 'done-count', html: `ON YOUR DEVICES<b>0</b>` }));
    GAMES[g.id]?.play(board, v);
    update();
  },
  CHALLENGE_REVEAL(d) {
    placeCast('strip');
    const board = h('div', { class: `board game-${d.game.id}` });
    content.append(gameBg(d.game.id), h('div', { class: 'game-tag' }, `${d.game.title} · RESULTS`), board);
    GAMES[d.game.id]?.reveal(board, d.reveal);
    for (const p of S.players) {
      const sc = d.scores[p.id] ?? 0;
      setMood(p, sc >= 0.5 ? 'happy' : 'shock');
      if (d.doomed.includes(p.id)) setTag(p.id, 'doomed', 'CHOPPING BLOCK');
      else if (d.spared.includes(p.id)) setTag(p.id, 'saved', 'SPARED');
      else if (d.revives.includes(p.id)) setTag(p.id, 'saved', 'REVIVED!');
      else setTag(p.id, 'score', `${Math.round(sc * 100)}%`);
    }
    if (d.secondTakeNext) content.append(h('div', { class: 'plot-banner', style: { top: '-30px', position: 'absolute' } }, 'SECOND TAKE INCOMING — the doomed get one more question!'));
    sound.music(null);
    sound.play('reveal');
  },
  RESULTS(d) {
    placeCast('seats');
    const r = d.results;
    screenEl.className = 'on';
    const lb = r.leaderboard.slice(0, 10);
    screenEl.innerHTML = `<div class="letterboard"><div class="lb-head">NOW SHOWING</div>${lb.map((id, i) => { const p = S.players.find((x) => x.id === id); if (!p) return ''; return `<div class="lb-row ${p.alive ? '' : 'ghost'} ${r.cut.includes(id) ? 'cut' : ''}" style="animation-delay:${i * 0.06}s"><span class="pos">${i + 1}</span><span class="mini">${avatarSVG(p.avatar, p.color, { ghost: !p.alive })}</span>${esc(p.name)}${r.cut.includes(id) ? ' ✂' : ''}<span class="sc">${p.score}</span></div>`; }).join('')}</div>`;
    for (const p of S.players) setTag(p.id, '', '');
    r.cut.forEach((id, i) => setTimeout(() => {
      const a = actors.get(id); if (!a) return;
      setTag(id, 'doomed', 'CUT!');
      a.el.classList.add('cut-anim'); sound.play('snip');
      setTimeout(() => { a.el.classList.remove('cut-anim'); const p = S.players.find((x) => x.id === id); if (p) { a.key = ''; setMood(p, 'ghost'); } sound.play('ghost'); }, 1600);
    }, 600 + i * 500));
    r.revived.forEach((id, i) => setTimeout(() => { const a = actors.get(id); if (!a) return; a.el.classList.add('revive-anim'); setTag(id, 'saved', 'BACK FROM THE DEAD'); sound.play('revive'); }, 900 + i * 500));
    sound.music('results');
  },
  FINALE_INTRO(d) {
    trackHTML(d.finale);
    placeCast('track');
    content.innerHTML += `<div class="game-title" style="top:-10px"><h1 class="marquee-title" style="font-size:84px">THE FINAL SCREENING</h1></div><div class="finale-rules">${[['PICK ALL', 'that fit the category'], ['ONE WRONG PICK', 'and you don\'t move'], ['THE LEADER', 'is in the spotlight: must be perfect'], ['GHOSTS', 'drift +1 step whenever they score']].map(([a, b], i) => `<div style="--r:${[-1.5, 1, -1, 1.5][i]}deg;animation-delay:${0.4 + i * 0.25}s"><b>${a}</b>${b}</div>`).join('')}</div>`;
    sound.music('finale');
  },
  FINALE_QUESTION(d) {
    trackHTML(d.finale);
    placeCast('track');
    const q = d.question;
    content.append(h('div', { class: 'fq', html: `<div class="q-meta"><span>FINAL ${q.number} / ${d.finale.maxQ}</span><span class="chip">${q.multi ? 'SELECT ALL THAT APPLY' : 'ONE ANSWER · 2 STEPS'}</span></div><div class="q-prompt">${esc(q.prompt)}</div><div class="answers">${q.choices.map((c) => answerBox(c, { small: true })).join('')}</div>` }));
    spotlights(q.spotlight);
    for (const p of S.players) setTag(p.id, q.spotlight.includes(p.id) ? 'risk' : '', 'SPOTLIGHT');
    sound.music('finale');
  },
  FINALE_REVEAL(d) {
    const q = d.question;
    trackHTML(d.finale);
    content.append(h('div', { class: 'fq', html: `<div class="q-meta"><span>FINAL ${q.number}</span></div><div class="q-prompt">${esc(q.prompt)}</div><div class="answers revealed q-wrap" style="position:static;padding:0">${q.choices.map((c) => answerBox(c, { small: true, cls: q.correctKeys.includes(c.key) ? 'right' : 'wrong', count: q.tally[c.key] || 0 })).join('')}</div><div class="explain" style="font-size:24px">${esc(q.explanation)}</div>` }));
    // animate: start at old positions, then move
    const moves = d.finale.moves || {};
    const realPos = new Map(S.players.map((p) => [p.id, p.finalePos]));
    for (const p of S.players) if (moves[p.id]) p.finalePos = moves[p.id].from;
    placeCast('track');
    setTimeout(() => {
      for (const p of S.players) p.finalePos = realPos.get(p.id);
      placeCast('track');
      for (const p of S.players) {
        const m = moves[p.id]; if (!m) continue;
        setMood(p, m.steps ? 'happy' : m.stumble ? 'shock' : 'sad');
        setTag(p.id, m.steps ? 'score' : m.stumble || m.spotlight ? 'risk' : '', m.steps ? `+${m.steps}` : m.stumble ? 'STUMBLED' : m.spotlight ? 'NOT PERFECT' : '');
      }
      sound.play('step');
      setTimeout(() => sound.play('step'), 180);
    }, 1400);
  },
  WINNER(d) {
    const w = d.winner;
    const wp = S.players.find((p) => p.id === w?.winnerId);
    placeCast('winner');
    if (wp) setMood(wp, 'happy');
    for (const p of S.players) setTag(p.id, '', '');
    const ranking = (w?.ranking || []).map((id) => S.players.find((p) => p.id === id)).filter(Boolean);
    content.innerHTML = `<div class="winner-name"><p>ESCAPED!</p><h1>${esc(wp?.name || 'NOBODY')}</h1>${w?.tieBreak ? `<p style="font-size:26px;letter-spacing:2px;color:var(--bone);text-shadow:none">${esc(w.tieBreak)}</p>` : ''}</div>
      <div class="credits"><div class="roll"><h3>STARRING</h3>${ranking.slice(0, 12).map((p, i) => `<p>${i + 1}. ${esc(p.name)} <small>${p.score} pts${p.alive ? '' : ' · ghost'}</small></p>`).join('')}
      <h3>TONIGHT'S AWARDS</h3>${(w?.stats || []).map((s) => `<p><small>${esc(s.label)}</small><br>${esc(s.name)} ${s.name ? '·' : ''} ${esc(s.value)}</p>`).join('')}
      <h3>PROJECTIONIST</h3><p>The Projectionist</p><h3>NO ANIMALS, STUDENTS OR USHERS</h3><p>were harmed. Most of them.</p></div></div>`;
    for (let i = 0; i < (document.body.classList.contains('low-spec') ? 0 : 60); i++) {
      const c = h('div', { class: 'confetti', style: { left: `${Math.random() * 1920}px`, animationDuration: `${3 + Math.random() * 4}s`, animationDelay: `${Math.random() * 3}s` } });
      fx.append(c); setTimeout(() => c.remove(), 9000);
    }
    flash();
    sound.play('fanfare');
    setTimeout(() => sound.music('victory'), 2500);
  },
};

function trackHTML(f) {
  content.innerHTML = `<div class="track">${Array.from({ length: f.track + 1 }, (_, i) => `<div class="frame ${i === f.track ? 'exit' : ''}"><div class="no">${i === f.track ? 'EXIT' : i === 0 ? 'SEATS' : i}</div></div>`).join('')}</div>`;
}
function spotlights(ids) {
  for (const id of ids) {
    const a = actors.get(id); if (!a) continue;
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(a.el.style.transform);
    if (m) content.append(h('div', { class: 'spot', style: { left: `${Number(m[1]) + 50 - 130}px`, top: `${Number(m[2]) + 120 - 900}px` } }));
  }
}

// A hand-drawn grease-pencil loop around the right answer, drawn on like an editor marking a take.
const SCRIBBLE = `<svg class="scribble" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M30 70 C 20 25, 140 6, 230 10 S 395 30, 388 64 S 300 116, 190 112 S 12 104, 26 58 C 34 34, 120 20, 200 22"/></svg>`;
function markAnswers(q, instant) {
  const total = Object.values(q.tally).reduce((a, b) => a + b, 0) || 1;
  for (const el of screenEl.querySelectorAll('.ans')) {
    const k = el.dataset.key;
    const right = q.correctKeys.includes(k);
    el.classList.toggle('right', right);
    el.classList.toggle('wrong', !right);
    if (instant) el.classList.add('instant');
    if (right && !el.querySelector('.scribble')) el.insertAdjacentHTML('beforeend', SCRIBBLE);
    if (!el.querySelector('.count')) el.append(h('div', { class: 'count' }, String(q.tally[k] || 0)));
    el.querySelector('.bar').style.width = `${(100 * (q.tally[k] || 0)) / total}%`;
  }
}
function awardTags(d, q) {
  for (const p of S.players) {
    const a = d.awards?.[p.id];
    if (!a) continue;
    setMood(p, a.correct ? 'happy' : a.answered ? 'sad' : 'shock');
    if (!q.secondTake) setTag(p.id, a.correct ? 'score' : p.atRisk && p.alive ? 'risk' : '', a.correct ? `+${a.points}` : 'AT RISK');
    else if (d.saved?.includes(p.id)) setTag(p.id, 'saved', 'SAVED!');
    react(p.id, a.correct);
  }
}

// ───────── minigame boards ─────────
let histEl = null;
function drawHist(locks, targets = []) {
  if (!histEl) return;
  histEl.innerHTML = locks.slice(-200).map((v) => `<i style="left:${(v / 100) * 1094}px"></i>`).join('') + targets.map((t) => `<div class="target" style="left:${(t / 100) * 1094}px"></div>`).join('');
}
const optList = (opts, tally, cls = () => '') => `<div class="opts">${opts.map((o, i) => `<div class="opt ${cls(o)}" style="animation-delay:${i * 0.1}s;--lc:${LETTER_COLOR['ABCDEF'[i]]}"><span class="k">${'ABCDEF'[i]}</span><span>${esc(o.text)}</span>${tally ? `<span class="n">${tally[o.key] ?? ''}</span>` : ''}</div>`).join('')}</div>`;
const GAMES = {
  continuity: {
    play(b, v) { b.innerHTML = `<div class="takes"><div class="take"><h3>TAKE 1</h3>${SC.continuityFrame(v.take1)}</div><div class="take"><h3>TAKE 2 — SPOT THE ERROR</h3>${SC.continuityFrame(v.take2)}</div></div><div class="game-hint">Tap the mistake in TAKE 2 on your phone</div>`; },
    reveal(b, r) {
      const v = S.data; void v;
      b.innerHTML = `<div class="takes" style="grid-template-columns:1fr;width:1100px;margin:0 auto"><div class="take" id="t2"><h3>THE BLUNDER</h3>${SC.continuityFrame(lastChallengeView.take2)}</div></div><div class="reveal-caption">${esc(r.description)} · ${r.hits}/${r.total} spotted it</div>`;
      const t = b.querySelector('#t2');
      const w = 1072, k = w / 160;
      for (const tap of r.taps) t.append(h('div', { class: `dot ${tap.hit ? 'hit' : ''}`, style: { left: `${14 + tap.x * k}px`, top: `${14 + tap.y * k}px` } }));
      const rr = (r.target.r + 3) * k * 2;
      t.append(h('div', { class: 'ring', style: { left: `${14 + r.target.x * k}px`, top: `${14 + r.target.y * k}px`, width: `${rr}px`, height: `${rr}px` } }));
    },
  },
  editing: {
    play(b, v) { b.innerHTML = `<div class="game-hint" style="position:static;margin-bottom:30px">${esc(v.title)} — ${esc(v.objective)}</div><div class="strip" style="flex-wrap:wrap">${v.shown.map((c, i) => `<div class="panel" style="animation-delay:${i * 0.1}s;width:310px">${SC.storyboardPanel(c.panel)}<div class="cap">${esc(SC.panelCaption(c.panel))}</div></div>`).join('')}</div>`; },
    reveal(b, r) {
      b.innerHTML = `<div class="film-screen"><span class="reel-no">${esc(r.title)} · FINAL CUT</span><div id="fs"></div><div class="cap" id="fsc"></div></div><div class="reveal-caption" style="bottom:-120px">${r.perfect}/${r.total} perfect edits · ${esc(r.explanation)}</div>`;
      let i = 0;
      const show = () => { const fs = b.querySelector('#fs'); if (!fs) return; fs.innerHTML = SC.storyboardPanel(r.sequence[i % r.sequence.length], { showLabel: true }); b.querySelector('#fsc').textContent = `${(i % r.sequence.length) + 1}. ${SC.panelCaption(r.sequence[i % r.sequence.length])}`; i++; if (i < r.sequence.length * 3) setTimeout(show, 1300); };
      show();
    },
  },
  sound: {
    play(b, v) {
      b.innerHTML = `<div style="display:flex;gap:60px;align-items:center"><div class="speaker" id="spk"></div><div style="flex:1"><div class="caption-box">[SOUND: ${esc(v.media.caption)}]</div><div class="q-prompt" style="color:var(--bone);font-size:44px;margin:20px 0">${esc(v.prompt)}</div>${optList(v.options)}</div></div>`;
      playCue(v.media.sound);
      const again = setTimeout(() => { if (S.phase === 'CHALLENGE') playCue(v.media.sound); }, 9000);
      void again;
    },
    reveal(b, r) { b.innerHTML = `<div style="display:flex;gap:60px;align-items:center"><div class="speaker quiet"></div><div style="flex:1"><div class="caption-box">[SOUND: ${esc(r.media.caption)}]</div><div style="height:20px"></div>${optList(r.options, r.tally, (o) => (o.key === r.correctKey ? 'right' : 'dim'))}<div class="explain">${esc(r.explanation)}</div></div></div>`; },
  },
  missing: {
    play(b, v) { b.innerHTML = `<div class="q-prompt" style="color:var(--bone);text-align:center;font-size:46px;margin:0 0 20px">${esc(v.prompt)}</div><div class="strip">${v.media.panels.map((p) => `<div class="panel">${SC.storyboardPanel(p)}<div class="cap">${esc(SC.panelCaption(p))}</div></div>`).join('')}</div><div class="strip" style="margin-top:40px">${v.options.map((o, i) => `<div class="panel" style="width:260px"><div class="cap"><span class="key">${'ABCD'[i]}</span></div>${SC.storyboardPanel(o.text)}<div class="cap">${esc(SC.panelCaption(o.text))}</div></div>`).join('')}</div>`; },
    reveal(b, r) {
      const right = r.options.find((o) => o.key === r.correctKey);
      b.innerHTML = `<div class="strip">${r.media.panels.map((p) => `<div class="panel ${p === '?' ? 'right' : ''}">${SC.storyboardPanel(p === '?' ? right.text : p)}<div class="cap">${esc(SC.panelCaption(p === '?' ? right.text : p))}</div></div>`).join('')}</div><div class="strip" style="margin-top:30px">${r.options.map((o, i) => `<div class="panel ${o.key === r.correctKey ? '' : 'dim'}" style="width:220px"><div class="cap"><span class="key">${'ABCD'[i]}</span> ${r.tally[o.key]} votes</div>${SC.storyboardPanel(o.text)}</div>`).join('')}</div><div class="explain" style="margin-top:20px">${esc(r.explanation)}</div>`;
    },
  },
  genre: {
    play(b, v) {
      b.innerHTML = `<div class="bin l"><h2>◀ ${esc(v.bins[0])}</h2></div><div class="bin r"><h2>${esc(v.bins[1])} ▶</h2></div><div class="poster-wrap">${SC.posterSVG(v.poster)}</div>`;
      v.cards.forEach((t, i) => b.append(h('div', { class: 'flycard', style: { animationDelay: `${i * 0.5}s`, '--dx': `${(i % 2 ? 1 : -1) * 600}px` } }, t)));
      b.append(h('div', { class: 'game-hint' }, 'Swipe each card LEFT or RIGHT on your phone'));
    },
    reveal(b, r) {
      const col = (bin) => r.perCard.filter((c) => c.bin === bin).map((c) => `<li>${esc(c.text)}<span>${c.pct}%</span></li>`).join('');
      b.innerHTML = `<div class="bin l" style="top:0;height:560px"><h2>${esc(r.bins[0])}</h2><ul class="binlist">${col(0)}</ul></div><div class="bin r" style="top:0;height:560px"><h2>${esc(r.bins[1])}</h2><ul class="binlist">${col(1)}</ul></div><div class="poster-wrap" style="width:300px;animation:none">${SC.posterSVG(r.poster)}</div><div class="explain" style="position:absolute;bottom:-70px;left:520px;right:520px;font-size:24px">${esc(r.explanation)}</div>`;
    },
  },
  script: {
    play(b, v) { b.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:50px"><div>${SC.screenplayHTML(v.media)}</div><div><div class="q-prompt" style="color:var(--bone);font-size:38px;margin:0 0 18px">${esc(v.prompt)}</div>${optList(v.options)}</div></div><div class="game-hint">Red-pen the WEAK drafts. Keep the best one.</div>`; },
    reveal(b, r) { b.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:50px"><div>${SC.screenplayHTML(r.media)}<div class="explain">${esc(r.explanation)}</div></div><div>${optList(r.options, null, (o) => (o.key === r.correctKey ? 'right' : 'dim'))}<div class="game-hint" style="position:static;margin-top:20px">${r.saved} saved the script · ${r.fired} got fired</div></div></div>`; },
  },
  focus: {
    play(b, v) {
      b.innerHTML = `<div class="focus-big">${SC.focusScene({ ...v, subjects: v.subjects.map((s) => ({ ...s, depth: undefined })) }, 50)}</div><div class="ring-hist"></div><div class="focus-cues">${v.cues.map((c, i) => `<div><b>${i + 1}</b>${esc(c)}</div>`).join('')}</div>`;
      b.querySelector('.focus-big svg').style.filter = 'blur(6px)';
      histEl = b.querySelector('.ring-hist');
    },
    reveal(b, r) {
      b.innerHTML = `<div class="focus-big">${SC.focusScene({ set: r.set, subjects: r.subjects }, r.targets[r.targets.length - 1].depth)}</div><div class="ring-hist"></div><div class="focus-cues">${r.targets.map((t, i) => `<div><b>${i + 1}</b>${esc(t.cue)}</div>`).join('')}</div><div class="reveal-caption">${r.sharp}/${r.total} pin-sharp</div>`;
      histEl = b.querySelector('.ring-hist');
      drawHist(r.locks, r.targets.map((t) => t.depth));
    },
  },
  narrator: {
    play(b, v) { b.innerHTML = `<div class="q-prompt" style="color:var(--gold-hi);text-align:center;font-size:56px;margin-bottom:30px">TWO TRUTHS. ONE LIE.</div>${optList(v.options)}<div class="game-hint">Find the lie — then wager 1×, 2× or 3×</div>`; },
    reveal(b, r) { b.innerHTML = `${optList(r.options, r.tally, (o) => (o.key === r.correctKey ? 'lie' : 'dim'))}<div class="explain">${esc(r.explanation)}</div><div class="game-hint" style="position:static;margin-top:16px">Wagers: 1× ${r.wagers[1]} · 2× ${r.wagers[2]} · 3× ${r.wagers[3]}</div>`; },
  },
};
let lastChallengeView = null;
function playCue(id) {
  const dur = sound.cue(id) * 1000;
  const spk = document.getElementById('spk');
  if (spk) { spk.classList.remove('quiet'); setTimeout(() => spk.classList.add('quiet'), dur || 3000); }
  if (sound.ready) sound.music(null);
}

// ───────── sound per phase ─────────
function sounds() {
  const d = S.data || {};
  if (S.phase === 'REVEAL') {
    sound.play('drumroll');
    const q = d.question;
    const total = Object.values(q.tally).reduce((a, b) => a + b, 0);
    const right = q.correctKeys.reduce((a, k) => a + (q.tally[k] || 0), 0);
    setTimeout(() => sound.play(total && right / total >= 0.5 ? 'correct' : 'wrong'), 1300);
  }
  if (S.phase === 'TWIST') document.body.classList.add('alarm');
  if (S.phase === 'QUESTION' && d.question?.silent) sound.music(null);
}

// ───────── main state handler ─────────
function onState(s) {
  prevS = S;
  S = s;
  document.body.classList.toggle('reduced-motion', !!s.settings?.reducedMotion);
  document.body.classList.toggle('low-spec', !!s.settings?.lowSpec);
  sound.setVolumes({ music: s.settings?.music, sfx: s.settings?.sfx });
  if (s.phase === 'CHALLENGE') lastChallengeView = s.data.view;
  const fresh = s.phaseId !== lastPhaseId;
  if (fresh && prevS && s.players.length > prevS.players.length && s.phase === 'LOBBY') sound.play('pop');
  lastPhaseId = s.phaseId;
  render(fresh);
  sayLine(s.line);
}

// ───────── boot ─────────
const start = document.getElementById('start');
function boot() {
  net = connect({
    onState,
    onStatus(st) {
      document.querySelector('.hud-net')?.remove();
      if (st !== 'online') stage.append(h('div', { class: 'hud-net' }, 'Reconnecting to the projector…'));
      else net.emit('display:join', { code });
    },
  });
  if (hostToken) {
    hostNet = io();
    hostNet.emit('host:join', { code, hostToken });
  }
  net.socket.on('emote', ({ id, emote }) => {
    const a = actors.get(id); if (!a) return;
    a.el.querySelector('.emote')?.remove();
    a.el.append(h('div', { class: 'emote' }, emote));
    sound.play('pop');
  });
  net.socket.on('closed', () => { content.innerHTML = '<div class="center-card"><h1 class="marquee-title" style="font-size:120px">THE END</h1></div>'; });
}
const go = async (e) => {
  e?.preventDefault();
  const input = document.getElementById('code');
  if (!code) code = (input.value || '').toUpperCase().trim();
  if (!code) return;
  sound.unlock();
  if (document.getElementById('fs').checked) document.documentElement.requestFullscreen?.().catch(() => {});
  start.remove();
  boot();
};
document.getElementById('startForm').addEventListener('submit', go);
if (code) document.getElementById('code').value = code;

// keyboard shortcuts for the teacher (when opened from the host panel)
addEventListener('keydown', (e) => {
  if (e.key === 'f') document.documentElement.requestFullscreen?.().catch(() => {});
  if (e.key === 'm') sound.setMuted(!sound.muted);
  if (!hostNet || !S) return;
  const act = (action, extra = {}) => hostNet.emit('host:action', { action, ...extra });
  if (e.key === ' ') { e.preventDefault(); act(S.paused ? 'resume' : 'pause'); }
  if (e.key === 's') act('skip');
  if (e.key === 'e') act('extend', { seconds: 15 });
});
stage.addEventListener('click', () => { if (S?.phase === 'CHALLENGE' && S.data.game.id === 'sound') playCue(S.data.view.media.sound); });
