// FINAL CUT — student controller.
import { connect, h } from '/shared/net.js';
import { avatarSVG, AVATAR_INFO, COLOR_HEX, GLYPHS, LETTER_COLOR, esc } from '/shared/art.js';
import * as SC from '/shared/scenes.js';
import { Sound } from '/shared/audio.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const sound = new Sound();
let net = null, S = null, me = null, code = (params.get('room') || localStorage.getItem('fc:last') || '').toUpperCase();
let lastPhaseId = -1, local = {}, emotes = [];
const AVATARS = Object.keys(AVATAR_INFO);
const COLORS = Object.keys(COLOR_HEX);
const buzz = (ms = 30) => { try { navigator.vibrate?.(ms); } catch { /* ignore */ } };
const tokKey = (c) => `fc:tok:${c}`;

// ───────── join ─────────
function joinScreen(err = '') {
  const pick = { avatar: localStorage.getItem('fc:avatar') || AVATARS[Math.floor(Math.random() * AVATARS.length)], color: localStorage.getItem('fc:color') || COLORS[Math.floor(Math.random() * COLORS.length)] };
  app.innerHTML = '';
  const form = h('form', { autocomplete: 'off' });
  const codeIn = h('input', { class: 'big', maxlength: 4, value: code, placeholder: 'ABCD', 'aria-label': 'Room code', inputmode: 'text', autocapitalize: 'characters' });
  const nameIn = h('input', { class: 'big name', maxlength: 14, value: localStorage.getItem('fc:name') || '', placeholder: 'Your first name', 'aria-label': 'Name' });
  const grid = h('div', { class: 'avgrid', role: 'group', 'aria-label': 'Choose a character' });
  const sw = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Choose a colour' });
  const preview = h('div', { class: 'wait' });
  const drawPicker = () => {
    grid.innerHTML = '';
    for (const a of AVATARS) grid.append(h('button', { type: 'button', 'aria-pressed': String(a === pick.avatar), 'aria-label': AVATAR_INFO[a].name, html: avatarSVG(a, pick.color), onclick: () => { pick.avatar = a; drawPicker(); buzz(); } }));
    sw.innerHTML = '';
    for (const c of COLORS) sw.append(h('button', { type: 'button', style: { background: COLOR_HEX[c] }, 'aria-label': c, 'aria-pressed': String(c === pick.color), onclick: () => { pick.color = c; drawPicker(); } }));
    preview.innerHTML = `<p><b style="font-family:var(--f-marquee);color:var(--gold-hi)">${esc(AVATAR_INFO[pick.avatar].name)}</b> — ${esc(AVATAR_INFO[pick.avatar].blurb)}</p>`;
  };
  drawPicker();
  const errEl = h('div', { class: 'err', role: 'alert' }, err);
  const btn = h('button', { class: 'cta', type: 'submit' }, 'ENTER THE CINEMA ▶');
  form.append(h('label', { class: 'f' }, 'ROOM CODE'), codeIn, h('label', { class: 'f' }, 'NAME'), nameIn, h('label', { class: 'f' }, 'CHARACTER'), grid, preview, h('label', { class: 'f' }, 'COLOUR'), sw, btn, errEl,
    h('p', { class: 'sub', style: { fontSize: '14px' } }, 'No account needed. Your name is only shown in this game and is deleted when the room closes.'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    sound.unlock();
    btn.disabled = true;
    code = codeIn.value.toUpperCase().trim();
    localStorage.setItem('fc:name', nameIn.value.trim());
    localStorage.setItem('fc:avatar', pick.avatar);
    localStorage.setItem('fc:color', pick.color);
    const r = await join({ name: nameIn.value, avatar: pick.avatar, color: pick.color });
    btn.disabled = false;
    if (r?.error) errEl.textContent = r.error === 'need-name' ? 'Type your name first.' : r.error;
  });
  app.append(h('h1', { class: 'brand' }, 'FINAL CUT'), h('p', { class: 'sub' }, 'The last screening. Survive it.'), form);
}

let lastInfo = {};
async function join(info = lastInfo) {
  if (info.name) lastInfo = { name: info.name, avatar: info.avatar, color: info.color };
  if (!net) {
    net = connect({ onState, onStatus });
    net.socket.on('kicked', ({ reason }) => { localStorage.removeItem(tokKey(code)); me = null; S = null; joinScreen(reason); });
  }
  if (!net.socket.connected) await new Promise((r) => net.socket.once('connect', r));
  const token = localStorage.getItem(tokKey(code));
  const r = await net.emit('player:join', { code, token, ...info });
  if (r?.error) {
    if (token && r.error !== 'need-name') localStorage.removeItem(tokKey(code));
    return r;
  }
  me = r;
  emotes = r.emotes || [];
  localStorage.setItem(tokKey(code), r.token);
  localStorage.setItem('fc:last', code);
  try { await navigator.wakeLock?.request('screen'); } catch { /* optional */ }
  return r;
}
let joining = false;
function onStatus(st) {
  document.querySelector('.net-warn')?.remove();
  if (st !== 'online' && S) app.prepend(h('div', { class: 'net-warn' }, 'Connection lost — reconnecting…'));
  if (st === 'online' && me && !joining) { joining = true; join().finally(() => { joining = false; }); }
}

// ───────── state ─────────
function onState(s) {
  S = s;
  const fresh = s.phaseId !== lastPhaseId;
  if (fresh) { local = {}; lastPhaseId = s.phaseId; buzz(15); }
  render(fresh);
}

function topbar() {
  const p = S.me || {};
  document.documentElement.style.setProperty('--me', p.alive === false ? '#7fe8d8' : COLOR_HEX[p.color] || '#e8b04b');
  const status = !p.alive ? `<span class="status-pill ghost">GHOST · ${p.fragments}/3 FRAGMENTS</span>` : p.atRisk ? '<span class="status-pill risk">AT RISK</span>' : '';
  return h('div', { class: 'topbar', html: `<div class="mini av ${p.alive ? '' : 'ghost'}">${avatarSVG(p.avatar, p.color, { ghost: !p.alive })}</div><div class="who">${esc(p.name)}<small>${status || 'Room ' + esc(S.code)}</small></div><div class="sc">${p.score ?? 0}</div>` });
}
const timerBar = () => {
  const bar = h('div', { class: 'timerbar' }, h('i'));
  const i = bar.firstChild;
  const tick = () => {
    if (!bar.isConnected) return;
    const f = Math.max(0, Math.min(1, net.remaining() / (S.durationMs || 1)));
    i.style.transform = `scaleX(${S.paused ? f : f})`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return bar;
};
const waitCard = (title, text, mood = 'idle') => h('div', { class: 'wait', html: `<div class="hero av ${S.me?.alive ? '' : 'ghost'}">${avatarSVG(S.me?.avatar, S.me?.color, { ghost: !S.me?.alive, mood })}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>` });

function render(fresh) {
  if (!S.me) return;
  const d = S.data || {};
  // In-phase updates only re-render when the screen depends on server feedback
  const live = ['LOBBY'].includes(S.phase) || (S.phase === 'CHALLENGE' && ['continuity', 'script'].includes(d.game?.id)) || S.phase === 'DIRECTORS_PICK';
  if (!fresh && !live) { const tb = app.querySelector('.topbar'); if (tb) tb.replaceWith(topbar()); return; }
  app.innerHTML = '';
  app.append(topbar());
  if (S.paused) app.append(h('div', { class: 'card', html: '<h2>INTERMISSION</h2><p>The teacher has paused the film. Hold tight.</p>' }));
  const fn = VIEWS[S.phase];
  if (fn) fn(d);
  decorate();
}

// ───────── laptop layer: two-column layout + keyboard shortcuts ─────────
// Laptops are the main student device, so every view is arranged for a wide screen
// (question on the left, big answers on the right) and every control has a key.
const ANCHOR = ':scope > .pad, :scope > .strike, :scope > .mgrid, :scope > .reorder';
function decorate() {
  // continuity: put both takes side by side
  const frames = [...app.querySelectorAll(':scope > .frame-tap')];
  if (frames.length === 2) {
    const wrap = h('div', { class: 'takes2' });
    frames.forEach((f) => { const col = h('div'); const lbl = f.previousElementSibling; if (lbl?.classList.contains('cap-lbl')) col.append(lbl); col.append(f); wrap.append(col); });
    app.querySelector('.timerbar')?.after(wrap) || app.append(wrap);
  }
  // two columns: everything before the first control on the left, controls on the right
  const anchor = app.querySelector(ANCHOR);
  if (anchor) {
    const keep = (n) => n.classList.contains('topbar') || n.classList.contains('timerbar') || n.classList.contains('net-warn');
    const nodes = [...app.children].filter((n) => !keep(n));
    const left = h('div', { class: 'qleft' }), right = h('div', { class: 'qright' });
    let toRight = false;
    for (const n of nodes) { if (n === anchor) toRight = true; (toRight ? right : left).append(n); }
    if (left.children.length) app.append(h('div', { class: 'qgrid' }, left, right));
    else app.append(right);
  }
  // key hints
  app.querySelectorAll('.pad .abtn').forEach((b, i) => b.setAttribute('data-hint', String(i + 1)));
  app.querySelectorAll('.strike').forEach((b, i) => b.setAttribute('data-hint', 'ABCDEF'[i]));
  app.querySelectorAll('.wager button').forEach((b, i) => b.setAttribute('data-hint', String(i + 1)));
  const bins = app.querySelectorAll('.bins button');
  if (bins.length === 2) { bins[0].setAttribute('data-hint', '←'); bins[1].setAttribute('data-hint', '→'); }
  app.querySelectorAll('.cta:not(.alt)').forEach((b) => b.setAttribute('data-hint', 'Enter'));
}
const keyIndex = (k) => { const i = 'abcdefgh'.indexOf(k.toLowerCase()); if (k.length === 1 && i >= 0) return i; const n = Number(k); return Number.isInteger(n) && n >= 1 && n <= 8 ? n - 1 : -1; };
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input[type=text], input:not([type]), textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  const click = (el) => { if (el && !el.disabled) { el.click(); e.preventDefault(); return true; } return false; };
  const k = e.key;
  // focus ring: arrows nudge, Space/Enter locks
  const ring = app.querySelector('.ring input');
  if (ring && (k === 'ArrowLeft' || k === 'ArrowRight')) {
    ring.value = String(Math.max(0, Math.min(100, Number(ring.value) + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 6 : 1.5))));
    ring.dispatchEvent(new Event('input')); e.preventDefault(); return;
  }
  // genre panic: arrows sort
  const bins = app.querySelectorAll('.bins button');
  if (bins.length === 2 && (k === 'ArrowLeft' || k === 'ArrowRight')) return void click(bins[k === 'ArrowLeft' ? 0 : 1]);
  if (k === 'Enter' || (k === ' ' && ring)) return void click(app.querySelector('.cta:not(.alt):not([disabled])'));
  const idx = keyIndex(k);
  if (idx < 0) return;
  // narrator: letters pick the statement, numbers pick the wager
  const wager = app.querySelectorAll('.wager button');
  if (wager.length && /^[1-3]$/.test(k)) return void click(wager[idx]);
  const sets = [app.querySelectorAll('.pad .abtn'), app.querySelectorAll('.strike'), app.querySelectorAll('.mgrid .panelbtn')];
  for (const set of sets) if (set.length) return void click(set[idx]);
});

const answerButton = (c, { onclick, selected, picked } = {}) => h('button', { class: `abtn ${selected ? 'sel' : ''} ${picked ? 'picked' : ''}`, style: { '--c': LETTER_COLOR[c.label] }, onclick, 'aria-label': `${c.label}: ${c.text}`, html: `<span class="L">${c.label}<span class="glyph">${GLYPHS[c.label] || ''}</span></span><span>${esc(c.text)}</span>` });

const VIEWS = {
  LOBBY() {
    app.append(waitCard("You're in!", 'Look for yourself on the big screen. The film starts when your teacher is ready.', 'happy'));
    const em = h('div', { class: 'emotes' });
    for (const e of emotes) em.append(h('button', { onclick: () => { net.socket.emit('player:emote', { emote: e }); buzz(); } }, e));
    app.append(em, h('button', { class: 'cta alt', onclick: () => { net.socket.emit('player:leave'); localStorage.removeItem(tokKey(code)); me = null; location.reload(); } }, 'Change name / character'));
  },
  INTRO() { app.append(waitCard('Lights down…', 'Eyes on the big screen. The Projectionist is speaking.')); },
  ROUND_INTRO(d) { app.append(waitCard(`Reel ${d.roundInfo?.n}`, d.roundInfo?.minigame ? `Tonight's challenge: ${d.roundInfo.minigame}` : 'Get ready.')); },
  TWIST(d) {
    const t = d.twistInfo || {};
    app.append(waitCard(t.twist?.replace('_', ' ') || 'TWIST', d.amDirector ? 'YOU are the director. Get ready to choose a reel!' : t.plotText || 'Watch the big screen.', 'shock'));
  },
  DIRECTORS_PICK(d) {
    if (!d.amDirector) return app.append(waitCard('Director\'s Cut', `${d.director} is choosing the next reel…`));
    app.append(h('div', { class: 'card', html: '<h2>YOU ARE THE DIRECTOR</h2><p>Pick the next question\'s reel. One of them is harder — but which?</p>' }));
    const pad = h('div', { class: 'pad', style: { marginTop: '12px' } });
    for (const r of d.reels) pad.append(h('button', { class: `abtn ${d.chosen === r.key ? 'sel' : ''}`, style: { '--c': r.key === 'A' ? 'var(--a)' : 'var(--b)' }, onclick: () => { net.emit('player:director', { key: r.key }); buzz(); }, html: `<span class="L">${r.key}</span><span>REEL ${r.key}: ${esc(r.topic.toUpperCase())}</span>` }));
    app.append(pad);
  },
  QUESTION(d) {
    const q = d.question;
    if (q.imDoomed) app.append(h('div', { class: 'role risk' }, 'SECOND TAKE — get this right to survive!'));
    app.append(timerBar());
    app.append(h('div', { class: 'prompt' }, q.silent ? '🎞 SILENT FILM — read the image on the big screen.' : q.prompt));
    if (q.media?.kind === 'shot') app.append(h('div', { html: SC.shotStill(q.media), style: { marginBottom: '10px' } }));
    const pad = h('div', { class: `pad ${q.choices.length === 4 && q.choices.every((c) => c.text.length < 26) ? 'two' : ''}` });
    const mine = d.myAnswer?.[0];
    if (mine) pad.classList.add('locked');
    for (const c of q.choices) pad.append(answerButton(c, { selected: mine === c.key, onclick: async (ev) => {
      if (pad.classList.contains('locked')) return;
      pad.classList.add('locked');
      const btn = ev.currentTarget;
      pad.querySelectorAll('.abtn').forEach((b) => b.classList.toggle('sel', b === btn));
      buzz(40);
      const r = await net.emit('player:answer', { phaseId: S.phaseId, choice: c.key });
      if (!r?.ok) pad.classList.remove('locked');
    } }));
    app.append(pad, h('div', { class: 'lockmsg' }, mine ? 'LOCKED IN. No take-backs.' : ''));
    pad.addEventListener('click', () => { const m = app.querySelector('.lockmsg'); if (m) m.textContent = 'LOCKED IN. No take-backs.'; });
  },
  REVEAL(d) {
    if (d.secondTake && !d.myAnswer) return app.append(waitCard('Second take', 'Watch the big screen to see who survives.'));
    const yes = d.correct;
    app.append(h('div', { class: `verdict ${yes ? 'yes' : 'no'}`, html: `<div class="big">${yes ? 'CORRECT!' : d.myAnswer ? 'WRONG!' : 'NO ANSWER'}</div><div class="pts">${yes ? '+' + d.points : ''}</div>` }));
    if (d.saved) app.append(h('div', { class: 'role safe' }, 'SAVED! You stay in the picture.'));
    else if (!yes && S.me.alive && S.me.atRisk && !d.secondTake) app.append(h('div', { class: 'role risk', html: 'YOU ARE AT RISK<small>Do well in the next challenge to avoid being cut.</small>' }));
    else if (yes && !S.me.alive) app.append(h('div', { class: 'role ghost', html: `+1 REEL FRAGMENT<small>${S.me.fragments}/3 — collect 3 to come back to life.</small>` }));
    app.append(h('div', { class: 'card', html: `<h2>ANSWER</h2><p><b>${d.correctTexts.map(esc).join(' / ')}</b></p><p>${esc(d.explanation)}</p>` }));
    buzz(yes ? 60 : [40, 60, 40]);
  },
  CHALLENGE_INTRO(d) {
    const roles = { risk: ['YOU ARE AT RISK', 'Score under 50% and you could be cut.'], safe: ['YOU ARE SAFE', 'Play for bonus points.'], ghost: ['YOU ARE A GHOST', 'Score 80%+ to earn a reel fragment.'] };
    const [t, s] = roles[d.role];
    app.append(h('div', { class: 'card', html: `<h2>${esc(d.game.title)}</h2><ol class="howto">${d.game.howTo.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` }), h('div', { class: `role ${d.role}`, html: `${t}<small>${s}</small>` }));
    if (d.plot) app.append(h('div', { class: 'role risk', html: `PLOT TWIST<small>${esc(d.plot)}</small>` }));
  },
  CHALLENGE(d) {
    if (d.done && !['continuity', 'script'].includes(d.game.id)) return app.append(waitCard('Take complete!', 'Wait for everyone else to finish.', 'happy'));
    app.append(timerBar());
    CONTROLS[d.game.id]?.(d.view, d);
  },
  CHALLENGE_REVEAL(d) {
    const pct = Math.round(d.score * 100);
    app.append(h('div', { class: `verdict ${d.passed ? 'yes' : 'no'}`, html: `<div class="big">${pct}%</div><div class="pts">${esc(d.game.title)}</div>` }));
    if (d.doomed) app.append(h('div', { class: 'role risk', html: 'ON THE CHOPPING BLOCK<small>You failed the take while at risk…</small>' }));
    else if (d.spared) app.append(h('div', { class: 'role safe', html: 'SPARED<small>The Projectionist kept you — this time.</small>' }));
    else if (d.willRevive) app.append(h('div', { class: 'role safe', html: 'GHOST WRITER!<small>You are coming back to life.</small>' }));
    const r = d.reveal || {};
    if (r.explanation) app.append(h('div', { class: 'card', html: `<p>${esc(r.explanation)}</p>` }));
    if (r.description) app.append(h('div', { class: 'card', html: `<p>${esc(r.description)}</p>` }));
  },
  RESULTS(d) {
    if (d.cut) app.append(waitCard('YOU\'VE BEEN CUT!', 'You\'re a ghost now. Keep answering — 3 correct answers brings you back. Ghosts can still win the finale.', 'sad'));
    else if (d.revived) app.append(waitCard('YOU\'RE BACK!', 'Spliced back into the picture. Don\'t waste it.', 'happy'));
    else app.append(waitCard(`#${d.place} of ${d.of}`, S.me.alive ? 'Still alive. For now.' : `Ghost status: ${S.me.fragments}/3 fragments to revive.`));
  },
  FINALE_INTRO() {
    app.append(waitCard('THE FINAL SCREENING', 'Race for the exit! Pick ALL answers that fit. One wrong pick and you don\'t move. The leader must be perfect.', 'shock'));
  },
  FINALE_QUESTION(d) {
    const q = d.question;
    if (q.inSpotlight) app.append(h('div', { class: 'role risk', html: 'YOU\'RE IN THE SPOTLIGHT<small>Only a PERFECT answer moves you.</small>' }));
    app.append(timerBar(), h('div', { class: 'prompt' }, q.prompt));
    const submitted = d.myAnswer;
    const picks = new Set(submitted || []);
    const pad = h('div', { class: 'pad' });
    const btn = h('button', { class: 'cta', disabled: !!submitted }, submitted ? 'SUBMITTED' : q.multi ? 'RUN! (submit picks)' : 'RUN!');
    const draw = () => { pad.innerHTML = ''; for (const c of q.choices) pad.append(answerButton(c, { picked: picks.has(c.key), onclick: () => { if (submitted) return; if (!q.multi) picks.clear(); picks.has(c.key) ? picks.delete(c.key) : picks.add(c.key); buzz(); draw(); } })); btn.disabled = !!submitted || !picks.size; };
    draw();
    btn.onclick = async () => { btn.disabled = true; const r = await net.emit('player:answer', { phaseId: S.phaseId, choices: [...picks] }); if (r?.ok) { btn.textContent = 'SUBMITTED'; buzz(50); } else btn.disabled = false; };
    app.append(pad, btn);
  },
  FINALE_REVEAL(d) {
    const m = d.move || {};
    app.append(h('div', { class: `verdict ${m.steps ? 'yes' : 'no'}`, html: `<div class="big">${m.steps ? `+${m.steps} STEP${m.steps > 1 ? 'S' : ''}` : m.stumble ? 'STUMBLED!' : m.spotlight ? 'NOT PERFECT' : 'STUCK'}</div><div class="pts">Position ${m.to ?? 0}</div>` }));
    app.append(h('div', { class: 'card', html: `<h2>ANSWER</h2><p><b>${d.correctTexts.map(esc).join(' · ')}</b></p><p>${esc(d.explanation)}</p>` }));
  },
  WINNER(d) {
    app.append(waitCard(d.won ? 'YOU ESCAPED!' : `#${d.place} of ${d.of}`, d.won ? 'You survived the final screening. Take a bow.' : 'The doors closed. There\'s always the sequel.', d.won ? 'happy' : 'sad'));
    app.append(h('div', { class: 'card', html: `<h2>TONIGHT'S AWARDS</h2>${(d.stats || []).map((s) => `<div class="stat"><span>${esc(s.label)}</span><b>${esc(s.name)} ${esc(s.value)}</b></div>`).join('')}` }));
  },
};

// ───────── minigame controls ─────────
const send = (data) => net.emit('player:challenge', { phaseId: S.phaseId, ...data });
const CONTROLS = {
  continuity(v) {
    app.append(h('div', { class: 'cap-lbl' }, 'TAKE 1 (reference)'), h('div', { class: 'frame-tap small', html: SC.continuityFrame(v.take1) }));
    const box = h('div', { class: 'frame-tap', html: SC.continuityFrame(v.take2) });
    app.append(h('div', { class: 'cap-lbl' }, v.done ? 'DONE' : `TAKE 2 — click the error (${2 - v.taps.length} ${2 - v.taps.length === 1 ? 'try' : 'tries'} left)`), box);
    for (const t of v.taps) box.append(h('div', { class: `mk ${t.hit ? 'hit' : 'miss'}`, style: { left: `${(t.x / 160) * 100}%`, top: `${(t.y / 90) * 100}%` } }));
    if (v.done) app.append(h('div', { class: 'lockmsg' }, v.taps.some((t) => t.hit) ? 'SPOTTED IT! 🎬' : 'Out of tries. The critics will notice.'));
    box.addEventListener('click', async (e) => {
      if (v.done || local.busy) return;
      const r = box.getBoundingClientRect();
      local.busy = true;
      buzz();
      await send({ x: ((e.clientX - r.left) / r.width) * 160, y: ((e.clientY - r.top) / r.height) * 90 });
      local.busy = false;
    });
  },
  editing(v) {
    const order = local.order || (local.order = v.shown.map((c) => c.key));
    const byKey = Object.fromEntries(v.shown.map((c) => [c.key, c.panel]));
    app.append(h('div', { class: 'prompt' }, `${v.title}: ${v.objective}`), h('p', { class: 'sub', style: { margin: '0 0 8px' } }, 'Drag shots into order, or click one then another to swap.'));
    const list = h('ol', { class: 'reorder' });
    const draw = () => {
      list.innerHTML = '';
      order.forEach((k, i) => list.append(h('li', { 'data-k': k, class: local.sel === k ? 'sel' : '', html: `<span class="n">${i + 1}</span>${SC.storyboardPanel(byKey[k])}<span class="t">${esc(SC.panelCaption(byKey[k]))}</span>` })));
    };
    draw();
    // pointer drag + tap-to-swap
    let drag = null;
    list.addEventListener('pointerdown', (e) => {
      const li = e.target.closest('li'); if (!li) return;
      drag = { li, k: li.dataset.k, y0: e.clientY, moved: false };
      li.setPointerCapture(e.pointerId);
    });
    list.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dy = e.clientY - drag.y0;
      if (Math.abs(dy) > 8) drag.moved = true;
      if (!drag.moved) return;
      drag.li.classList.add('drag');
      drag.li.style.transform = `translateY(${dy}px)`;
      const h0 = drag.li.offsetHeight + 8;
      const from = order.indexOf(drag.k);
      const to = Math.max(0, Math.min(order.length - 1, from + Math.round(dy / h0)));
      if (to !== from) { order.splice(from, 1); order.splice(to, 0, drag.k); drag.y0 += (to - from) * h0; draw(); drag.li = list.querySelector(`[data-k="${drag.k}"]`); drag.li.classList.add('drag'); buzz(10); }
    });
    const end = () => {
      if (!drag) return;
      if (!drag.moved) {
        if (local.sel && local.sel !== drag.k) { const a = order.indexOf(local.sel), b = order.indexOf(drag.k); [order[a], order[b]] = [order[b], order[a]]; local.sel = null; buzz(); }
        else local.sel = local.sel === drag.k ? null : drag.k;
      }
      drag = null; draw();
    };
    list.addEventListener('pointerup', end);
    list.addEventListener('pointercancel', end);
    const btn = h('button', { class: 'cta', onclick: async () => { btn.disabled = true; const r = await send({ order }); if (r?.ok) { buzz(60); render(true); } else btn.disabled = false; } }, 'PRINT IT! 🎞');
    app.append(list, btn);
  },
  sound(v) {
    app.append(h('div', { class: 'card', html: `<p><b>[SOUND: ${esc(v.media.caption)}]</b></p><p>${esc(v.prompt)}</p>` }));
    app.append(h('button', { class: 'cta alt', onclick: () => { sound.unlock(); sound.cue(v.media.sound); } }, '▶ Replay on my device (headphones)'));
    choicePad(v.options);
  },
  missing(v) {
    app.append(h('div', { class: 'prompt' }, v.prompt));
    app.append(h('div', { class: 'stripmini', html: v.media.panels.map((p) => `<div>${SC.storyboardPanel(p, { showLabel: false })}</div>`).join('') }));
    const grid = h('div', { class: 'mgrid', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } });
    app.append(grid);
    v.options.forEach((o, i) => {
      const L = 'ABCD'[i];
      grid.append(h('button', { class: 'panelbtn', style: { '--c': LETTER_COLOR[L] }, onclick: async (e) => { e.currentTarget.classList.add('sel'); buzz(40); await send({ choice: o.key }); }, html: `${SC.storyboardPanel(o.text)}<div class="t">${L}. ${esc(SC.panelCaption(o.text))}</div>` }));
    });
  },
  narrator(v) {
    app.append(h('div', { class: 'prompt' }, 'Which statement is the LIE?'));
    const pad = h('div', { class: 'pad' });
    const draw = () => { pad.innerHTML = ''; v.options.forEach((o, i) => pad.append(answerButton({ key: o.key, text: o.text, label: 'ABC'[i] }, { selected: local.choice === o.key, onclick: () => { local.choice = o.key; buzz(); draw(); wbtn(); } }))); };
    draw();
    const wager = h('div', { class: 'wager' });
    local.wager ??= 1;
    const dw = () => { wager.innerHTML = ''; for (const w of [1, 2, 3]) wager.append(h('button', { 'aria-pressed': String(local.wager === w), onclick: () => { local.wager = w; dw(); buzz(); } }, `${w}×`)); };
    dw();
    const btn = h('button', { class: 'cta', disabled: true, onclick: async () => { btn.disabled = true; const r = await send({ choice: local.choice, wager: local.wager }); if (r?.ok) render(true); else btn.disabled = false; } }, 'ACCUSE!');
    const wbtn = () => { btn.disabled = !local.choice; };
    app.append(pad, h('label', { class: 'f' }, 'HOW SURE ARE YOU? (3× wrong costs 200 points)'), wager, btn);
  },
  script(v) {
    app.append(h('div', { html: SC.screenplayHTML(v.media) }), h('div', { class: 'prompt', style: { marginTop: '10px' } }, v.prompt));
    if (v.fired) app.append(h('div', { class: 'role risk' }, 'YOU STRUCK THE BEST DRAFT. FIRED!'));
    else if (v.done) app.append(h('div', { class: 'role safe' }, 'SCRIPT SAVED! Only the best draft remains.'));
    else app.append(h('p', { class: 'sub', style: { margin: '4px 0 8px' } }, 'Strike out the WEAK drafts (click, or press A–D).'));
    for (const o of v.options) {
      const struck = v.struck.includes(o.key);
      app.append(h('button', { class: `strike ${struck ? 'struck' : ''}`, disabled: struck || v.done, onclick: async () => { buzz(); await send({ strike: o.key }); } }, o.text));
    }
  },
  genre(v) {
    const remaining = v.deck.filter((c) => !(c.key in v.sorted) && !(local.sent || {})[c.key]);
    local.sent ??= {};
    if (!remaining.length) return app.append(waitCard('All sorted!', 'Waiting for the others…', 'happy'));
    const card = remaining[0];
    const total = v.deck.length, done = total - remaining.length;
    const el = h('div', { class: 'swipe-card', html: `<span class="of">${done + 1}/${total}</span>${esc(card.text)}` });
    const pick = async (bin) => {
      local.sent[card.key] = true;
      el.style.transform = `translateX(${bin ? 140 : -140}%) rotate(${bin ? 20 : -20}deg)`;
      el.style.opacity = 0;
      buzz(20);
      send({ key: card.key, bin });
      setTimeout(() => { app.innerHTML = ''; app.append(topbar()); app.append(timerBar()); CONTROLS.genre(v); decorate(); }, 200);
    };
    let x0 = null;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (x0 != null) el.style.transform = `translateX(${e.clientX - x0}px) rotate(${(e.clientX - x0) / 20}deg)`; });
    el.addEventListener('pointerup', (e) => { const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 70) pick(dx > 0 ? 1 : 0); else el.style.transform = ''; });
    app.append(el, h('div', { class: 'bins' }, h('button', { onclick: () => pick(0) }, `◀ ${v.bins[0]}`), h('button', { onclick: () => pick(1) }, `${v.bins[1]} ▶`)));
  },
  focus(v) {
    const step = local.step ?? v.step;
    local.step = step;
    if (step >= v.cues.length) return app.append(waitCard('Focus locked!', 'Waiting for the others…', 'happy'));
    local.val ??= v.start;
    const lens = h('div', { class: 'lens', html: SC.focusScene(v, local.val) });
    const svg = lens.querySelector('svg');
    const slider = h('input', { type: 'range', min: 0, max: 100, step: 0.5, value: local.val, 'aria-label': 'Focus ring: near to far' });
    slider.addEventListener('input', () => { local.val = Number(slider.value); SC.setFocus(svg, local.val); });
    app.append(h('div', { class: 'cue', html: `<b>CUE ${step + 1}/${v.cues.length}:</b> ${esc(v.cues[step])}` }), lens,
      h('div', { class: 'ring' }, slider, h('div', { class: 'scale', html: '<span>NEAR</span><span>FOCUS RING</span><span>FAR ∞</span>' })),
      h('button', { class: 'cta', onclick: async () => { sound.unlock(); sound.play('lock'); buzz(50); const r = await send({ value: local.val }); if (r?.ok) { local.step = step + 1; app.innerHTML = ''; app.append(topbar(), timerBar()); CONTROLS.focus(v); decorate(); } } }, '🔒 LOCK FOCUS'));
  },
};
function choicePad(options) {
  const pad = h('div', { class: 'pad', style: { marginTop: '10px' } });
  options.forEach((o, i) => pad.append(answerButton({ key: o.key, text: o.text, label: 'ABCDEF'[i] }, { onclick: async (e) => { if (pad.classList.contains('locked')) return; pad.classList.add('locked'); e.currentTarget.classList.add('sel'); buzz(40); const r = await send({ choice: o.key }); if (!r?.ok) pad.classList.remove('locked'); } })));
  app.append(pad);
}

// ───────── boot ─────────
(async () => {
  const tok = code && localStorage.getItem(tokKey(code));
  if (tok) {
    const r = await join();
    if (!r?.error) return;
  }
  joinScreen();
})();
addEventListener('pageshow', () => { if (net && !net.socket.connected) net.socket.connect(); });
