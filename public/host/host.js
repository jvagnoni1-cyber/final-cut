// FINAL CUT — teacher control booth.
import { connect, h } from '/shared/net.js';
import { avatarSVG, esc } from '/shared/art.js';

const main = document.getElementById('main');
let meta = null, net = null, S = null, room = JSON.parse(localStorage.getItem('fc:host') || 'null');
let pin = (() => { try { return localStorage.getItem('fc:pin'); } catch { return null; } })() || '';
const TWISTS = { DOUBLE_FEATURE: 'Double Feature', DIRECTORS_CUT: 'Director\'s Cut', SECOND_TAKE: 'Second Take', SILENT_FILM: 'Silent Film', PLOT_TWIST: 'Plot Twist' };
const PHASE_LABEL = { LOBBY: 'Lobby — waiting for players', INTRO: 'Intro', ROUND_INTRO: 'Reel intro', TWIST: 'Twist!', DIRECTORS_PICK: 'Director choosing', QUESTION: 'Question live', REVEAL: 'Answer reveal', CHALLENGE_INTRO: 'Challenge intro', CHALLENGE: 'Challenge live', CHALLENGE_REVEAL: 'Challenge results', RESULTS: 'Cuts & standings', FINALE_INTRO: 'Finale intro', FINALE_QUESTION: 'Finale question', FINALE_REVEAL: 'Finale reveal', WINNER: 'Winner!' };

const toast = (msg) => { const t = h('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); setTimeout(() => t.remove(), 2600); };
const act = async (action, extra = {}) => { const r = await net.emit('host:action', { action, ...extra }); if (r?.error) toast(r.error); return r; };

document.getElementById('newRoom').onclick = (e) => { e.preventDefault(); if (room && !confirm('Leave the current room? (It keeps running until you close it.)')) return; localStorage.removeItem('fc:host'); room = null; setup(); };

async function boot() {
  meta = await fetch('/api/meta').then((r) => r.json());
  net = connect({ onState: (s) => { S = s; live(); }, onStatus: (st) => { if (st === 'online' && room) rejoin(); } });
  if (meta.pinRequired && !pin) return pinGate();
  if (room) return; // rejoin happens on connect
  setup();
}
async function rejoin() {
  const r = await net.emit('host:join', room);
  if (r?.error) { localStorage.removeItem('fc:host'); room = null; setup(); }
}
function pinGate() {
  main.innerHTML = '';
  const inp = h('input', { type: 'password', placeholder: 'Teacher PIN', 'aria-label': 'Teacher PIN' });
  main.append(h('section', { class: 'box', style: { maxWidth: '420px', margin: '40px auto' } }, h('h2', {}, 'TEACHER PIN'), inp, ' ', h('button', { class: 'b gold', onclick: async () => {
    const ok = await fetch('/api/pin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: inp.value }) }).then((r) => r.json());
    if (!ok.ok) return toast(ok.error || 'Incorrect PIN');
    pin = inp.value; try { localStorage.setItem('fc:pin', pin); } catch { /* private window: ask again next time */ } room ? rejoin() : setup();
  } }, 'Unlock')));
}

// ───────── setup ─────────
function setup() {
  const saved = JSON.parse(localStorage.getItem('fc:settings') || 'null') || meta.defaults;
  const st = { ...meta.defaults, ...saved };
  main.innerHTML = '';
  const chk = (name, value, checked, label) => h('label', {}, h('input', { type: 'checkbox', name, value, checked }), label);
  const levels = h('div', { class: 'chips' }, ...Object.entries(meta.levels).map(([k, v]) => chk('levels', k, st.levels.includes(k), v)));
  const mode = h('select', { name: 'mode' }, ...[['short', 'Short (~12 min)'], ['standard', 'Standard (~20 min)'], ['extended', 'Extended (~28 min)']].map(([v, l]) => h('option', { value: v, selected: st.mode === v }, l)));
  const timer = h('select', { name: 'timerMultiplier' }, ...[[1, 'Standard timers'], [1.5, 'Extended timers (×1.5)'], [2, 'Very generous (×2)']].map(([v, l]) => h('option', { value: v, selected: Number(st.timerMultiplier) === v }, l)));
  const games = h('div', { class: 'chips' }, ...meta.minigames.map((g) => chk('games', g.id, !st.disabledMinigames.includes(g.id), g.title)));
  const twists = h('div', { class: 'chips' }, ...Object.entries(TWISTS).map(([k, v]) => chk('twists', k, !st.disabledTwists.includes(k), v)));
  const topics = h('div', { class: 'chips' }, ...meta.topics.map((t) => chk('topics', t, !st.disabledTopics.includes(t), t)));
  const bal = (k, label) => { const r = h('input', { type: 'range', min: 0, max: 100, value: st.balance[k], name: `bal-${k}` }); const out = h('b', {}, `${st.balance[k]}%`); r.oninput = () => { out.textContent = `${r.value}%`; }; return h('label', { class: 'row' }, h('span', { style: { width: '190px' } }, label), r, out); };
  const films = h('div', { class: 'chips', style: { maxHeight: '220px', overflow: 'auto' } }, ...meta.films.map((f) => chk('films', f, st.studiedFilms.includes(f), f)));
  const tog = (k, label) => h('label', { class: 'row' }, h('input', { type: 'checkbox', name: k, checked: !!st[k] }), label);
  const vol = (k, label) => h('label', { class: 'row' }, h('span', { style: { width: '120px' } }, label), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: st[k], name: k }));
  const stats = Object.entries(meta.stats).map(([l, s]) => `${meta.levels[l]}: ${s.reviewed} reviewed`).join(' · ');

  main.append(
    h('section', { class: 'box', style: { marginBottom: '16px' } }, h('h2', {}, 'TONIGHT\'S SCREENING'), h('p', { class: 'hint' }, 'Choose one year level, or several for a Mixed Levels game. Bank: ' + stats), levels,
      h('div', { style: { display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '12px' } }, mode, timer),
      h('div', { style: { marginTop: '16px' } }, h('button', { class: 'b gold big', onclick: create }, 'OPEN THE DOORS ▶'))),
    h('div', { class: 'grid' },
      h('section', { class: 'box' }, h('h2', {}, 'CONTENT BALANCE'), h('p', { class: 'hint' }, 'Relative weighting for trivia questions. Default 35 / 40 / 25.'), bal('trivia', 'Film trivia & history'), bal('knowledge', 'Media terminology & knowledge'), bal('applied', 'Applied decisions & analysis')),
      h('section', { class: 'box' }, h('h2', {}, 'MINIGAMES'), h('p', { class: 'hint' }, 'Untick any you don\'t want.'), games, h('h2', { style: { marginTop: '14px' } }, 'TWISTS'), twists),
      h('section', { class: 'box' }, h('h2', {}, 'CURRICULUM TOPICS'), h('p', { class: 'hint' }, 'Untick topics your class hasn\'t covered yet.'), topics),
      h('section', { class: 'box' }, h('h2', {}, 'STUDIED FILMS'), tog('restrictFilms', 'Only ask film-specific questions about films ticked below'), films),
      h('section', { class: 'box' }, h('h2', {}, 'PRESENTATION'), vol('music', 'Music'), vol('sfx', 'Effects'), tog('narration', 'Read lines aloud (browser voice)'), tog('subtitles', 'Subtitles'), tog('reducedMotion', 'Reduced motion'), tog('lowSpec', 'Simplified mode for slower computers'),
        h('label', { class: 'row' }, 'Intensity', h('select', { name: 'intensity' }, h('option', { value: 'full', selected: st.intensity === 'full' }, 'Full theatrics'), h('option', { value: 'mild', selected: st.intensity === 'mild' }, 'Mild')))),
      h('section', { class: 'box' }, h('h2', {}, 'ROOM'), tog('allowLateJoin', 'Allow late arrivals to join mid-game'), h('label', { class: 'row' }, 'Max players', h('input', { type: 'number', name: 'maxPlayers', min: 2, max: 40, value: st.maxPlayers }))),
    ),
  );
  async function create() {
    const q = (sel) => [...main.querySelectorAll(sel)];
    const val = (n) => main.querySelector(`[name="${n}"]`);
    const settings = {
      levels: q('input[name=levels]:checked').map((i) => i.value),
      mode: val('mode').value, timerMultiplier: Number(val('timerMultiplier').value),
      disabledMinigames: q('input[name=games]:not(:checked)').map((i) => i.value),
      disabledTwists: q('input[name=twists]:not(:checked)').map((i) => i.value),
      disabledTopics: q('input[name=topics]:not(:checked)').map((i) => i.value),
      balance: { trivia: Number(val('bal-trivia').value), knowledge: Number(val('bal-knowledge').value), applied: Number(val('bal-applied').value) },
      restrictFilms: val('restrictFilms').checked, studiedFilms: q('input[name=films]:checked').map((i) => i.value),
      music: Number(val('music').value), sfx: Number(val('sfx').value), narration: val('narration').checked, subtitles: val('subtitles').checked,
      reducedMotion: val('reducedMotion').checked, lowSpec: val('lowSpec').checked, intensity: val('intensity').value,
      allowLateJoin: val('allowLateJoin').checked, maxPlayers: Number(val('maxPlayers').value),
    };
    if (!settings.levels.length) return toast('Pick at least one year level.');
    localStorage.setItem('fc:settings', JSON.stringify(settings));
    const r = await net.emit('host:create', { pin, settings });
    if (r?.error) return toast(r.error);
    room = { code: r.code, hostToken: r.hostToken };
    localStorage.setItem('fc:host', JSON.stringify(room));
  }
}

// ───────── live control ─────────
let liveBuilt = false;
let botCount = 8, pointerDown = false;
addEventListener('pointerdown', () => { pointerDown = true; }, true);
addEventListener('pointerup', () => { setTimeout(() => { pointerDown = false; }); }, true);
function live() {
  // Don't wipe what the teacher is typing/dragging; redraw once they leave the field.
  const a = document.activeElement;
  if (a && main.contains(a) && (a.tagName === 'SELECT' || (a.tagName === 'INPUT' && !['checkbox', 'button'].includes(a.type)))) {
    if (!a.dataset.deferred) { a.dataset.deferred = '1'; a.addEventListener('blur', () => (pointerDown ? addEventListener('pointerup', () => setTimeout(live, 30), { once: true }) : setTimeout(live)), { once: true }); }
    return;
  }
  if (!S || !room) return;
  const projector = `/display/?room=${S.code}#host=${encodeURIComponent(room.hostToken)}`;
  const joinUrl = S.joinUrl || `${location.origin}/?room=${S.code}`;
  const g = S.host || {};
  const running = !['LOBBY', 'WINNER'].includes(S.phase);
  main.innerHTML = '';
  const remaining = net.remaining(S);
  main.append(h('section', { class: 'box', style: { marginBottom: '16px' } },
    h('div', { class: 'live-head' },
      h('div', {}, h('div', { class: 'hint', style: { margin: 0 } }, 'ROOM CODE'), h('div', { class: 'code' }, S.code)),
      h('img', { src: `/api/qr?text=${encodeURIComponent(joinUrl)}`, alt: 'Join QR code' }),
      h('div', {}, h('div', { class: 'hint' }, 'Students join at'), h('div', { style: { fontWeight: 700, fontSize: '22px' } }, joinUrl.replace(/\?room=.*/, '')),
        h('p', {}, h('a', { href: projector, target: '_blank', class: 'b gold', style: { display: 'inline-block', textDecoration: 'none', padding: '10px 16px', borderRadius: '6px', color: '#1a0c0e', fontWeight: 800 } }, '🎬 Open projector screen ↗')),
        h('div', { class: 'hint' }, 'On the projector: Space = pause · S = skip · E = +15s · F = full screen')),
      h('div', { class: 'phase', style: { marginLeft: 'auto' } }, PHASE_LABEL[S.phase] || S.phase, h('small', {}, `${S.paused ? 'PAUSED · ' : ''}${S.rounds ? `Reel ${S.round}/${S.rounds} · ` : ''}${Number.isFinite(remaining) ? Math.ceil(remaining / 1000) + 's left' : ''}`))),
    h('div', { class: 'controls', style: { marginTop: '14px' } },
      S.phase === 'LOBBY' || S.phase === 'WINNER' ? h('button', { class: 'b gold big', onclick: () => act('start'), disabled: !S.players.length }, S.phase === 'WINNER' ? 'PLAY AGAIN ▶' : 'START THE FILM ▶') : null,
      running ? h('button', { class: 'b big', onclick: () => act(S.paused ? 'resume' : 'pause') }, S.paused ? '▶ RESUME' : '⏸ PAUSE') : null,
      running ? h('button', { class: 'b', onclick: () => act('skip') }, '⏭ Skip / next') : null,
      running ? h('button', { class: 'b', onclick: () => act('extend', { seconds: 15 }) }, '+15 s') : null,
      running && !S.phase.startsWith('FINALE') ? h('button', { class: 'b', onclick: () => confirm('Jump straight to the Final Screening?') && act('finale') }, 'Force finale') : null,
      running || S.phase === 'WINNER' ? h('button', { class: 'b ghost', onclick: () => confirm('End this game and return everyone to the lobby?') && act('lobby') }, 'End game → lobby') : null,
      h('button', { class: 'b red', onclick: async () => { if (!confirm('Close the room? Everyone will be disconnected and the session is deleted.')) return; await act('close'); localStorage.removeItem('fc:host'); room = null; setup(); } }, 'Close room'),
    ),
    g.plan?.length ? h('div', { class: 'plan', style: { marginTop: '12px' }, html: g.plan.map((r, i) => `<span class="${i === g.round && running ? 'now' : ''}">Reel ${i + 1}: ${esc(r.minigameTitle)}${r.twist ? ' · ' + esc(TWISTS[r.twist]) : ''}</span>`).join('') }) : null,
  ));

  const grid = h('div', { class: 'grid' });
  main.append(grid);

  // current question + review
  if (g.question) {
    const q = g.question;
    const total = Object.values(q.tally).reduce((a, b) => a + b, 0);
    const box = h('section', { class: 'box qbox' }, h('h2', {}, `QUESTION ${q.number} · ${esc(q.id)}`), h('p', { style: { fontWeight: 700, fontSize: '18px' } }, q.prompt));
    for (const c of q.choices) {
      const right = q.correctKeys.includes(c.key);
      box.append(h('div', { class: `opt ${right ? 'right' : ''}` }, h('b', {}, c.label), c.text, h('span', { class: 'n' }, String(q.tally[c.key] || 0)),
        S.phase === 'REVEAL' && !right ? h('button', { class: 'b', style: { fontSize: '13px', padding: '4px 8px' }, onclick: () => confirm(`Also accept "${c.text}" as correct? Scores will be recalculated.`) && act('accept', { key: c.key }) }, 'Accept too') : null));
    }
    box.append(h('p', { class: 'hint' }, `${total} answered. ${esc(q.explanation || '')}`));
    if (S.phase === 'REVEAL') box.append(h('p', { class: 'hint' }, 'Spotted a questionable answer? Use "Accept too" — then fix it later in the Question bank.'));
    grid.append(box);
  }

  // players
  const tbody = h('tbody');
  const sorted = S.players.slice().sort((a, b) => b.score - a.score);
  for (const p of sorted) {
    tbody.append(h('tr', { class: p.connected ? '' : 'off' },
      h('td', { html: `<div class="mini av">${avatarSVG(p.avatar, p.color, { ghost: !p.alive })}</div>` }),
      h('td', {}, p.name, ' ', p.isBot ? h('span', { class: 'pill bot' }, 'BOT') : null, !p.alive ? h('span', { class: 'pill ghost' }, `GHOST ${p.fragments}/3`) : p.atRisk ? h('span', { class: 'pill risk' }, 'AT RISK') : null, !p.connected ? ' (offline)' : ''),
      h('td', {}, String(p.score)),
      h('td', {}, h('button', { class: 'b', style: { fontSize: '13px', padding: '4px 8px' }, onclick: () => { const n = prompt(`Rename ${p.name} to:`, p.name); if (n) act('rename', { id: p.id, name: n }); } }, 'Rename'), ' ',
        h('button', { class: 'b red', style: { fontSize: '13px', padding: '4px 8px' }, onclick: () => confirm(`Remove ${p.name} from the game?`) && act('kick', { id: p.id }) }, 'Remove'))));
  }
  grid.append(h('section', { class: 'box' }, h('h2', {}, `AUDIENCE (${S.players.length})`),
    S.players.length ? h('table', { class: 'players' }, tbody) : h('p', { class: 'hint' }, 'Nobody yet. Put the projector on screen and have students scan the QR code.')));

  // test mode + live settings
  const n = h('input', { type: 'number', value: botCount, min: 1, max: 39, style: { width: '70px' }, oninput: (e) => { botCount = e.target.value; } });
  grid.append(h('section', { class: 'box' }, h('h2', {}, 'TEST GAME'), h('p', { class: 'hint' }, 'Add simulated players to rehearse a full game on your own. They answer with varied skill.'),
    h('div', { class: 'controls' }, n, h('button', { class: 'b', onclick: async () => { const r = await act('bots', { count: Number(n.value) }); if (r?.added != null) toast(`${r.added} bots joined`); } }, 'Add bots'), h('button', { class: 'b ghost', onclick: () => act('removeBots') }, 'Remove bots'))));

  const sf = S.settingsFull || {};
  const setNow = (patch) => act('settings', { settings: { ...sf, ...patch } });
  const t = (k, label) => h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: !!sf[k], onchange: (e) => setNow({ [k]: e.target.checked }) }), label);
  const v = (k, label) => h('label', { class: 'row' }, h('span', { style: { width: '90px' } }, label), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: sf[k], onchange: (e) => setNow({ [k]: Number(e.target.value) }) }));
  grid.append(h('section', { class: 'box' }, h('h2', {}, 'LIVE SETTINGS'), v('music', 'Music'), v('sfx', 'Effects'), t('narration', 'Narration voice'), t('subtitles', 'Subtitles'), t('reducedMotion', 'Reduced motion'), t('lowSpec', 'Simplified mode'), t('allowLateJoin', 'Allow late join'),
    h('label', { class: 'row' }, 'Timers', h('select', { onchange: (e) => setNow({ timerMultiplier: Number(e.target.value) }) }, ...[[1, '×1'], [1.5, '×1.5'], [2, '×2']].map(([x, l]) => h('option', { value: x, selected: Number(sf.timerMultiplier) === x }, l))))));
}
setInterval(() => { if (S && room && ['QUESTION', 'CHALLENGE', 'FINALE_QUESTION'].includes(S.phase)) { const el = document.querySelector('.phase small'); const r = net.remaining(S); if (el && Number.isFinite(r)) el.textContent = el.textContent.replace(/\d+s left/, `${Math.ceil(r / 1000)}s left`); } }, 500);
boot();
