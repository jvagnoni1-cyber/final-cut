// FINAL CUT — teacher question editor.
import { h } from '/shared/net.js';
import { esc } from '/shared/art.js';
import * as SC from '/shared/scenes.js';

let meta, all = [], issues = {}, cur = null, pin = (() => { try { return localStorage.getItem('fc:pin'); } catch { return null; } })() || '';
const $ = (id) => document.getElementById(id);
const api = async (url, opts = {}) => {
  const r = await fetch(url, { ...opts, headers: { 'content-type': 'application/json', 'x-teacher-pin': pin, ...(opts.headers || {}) } });
  if (r.status === 401) { askPin(); throw new Error('PIN required'); }
  return r.headers.get('content-type')?.includes('json') ? r.json() : r.text();
};
const toast = (m) => { const t = h('div', { class: 'toast' }, m); document.body.append(t); setTimeout(() => t.remove(), 2800); };
function askPin() {
  const p = prompt('Teacher PIN');
  if (p) { pin = p; try { localStorage.setItem('fc:pin', p); } catch { /* private window: ask again next time */ } load(); }
}

const TYPE_HELP = {
  mcq: 'Standard trivia. Exactly one correct choice.',
  multi: 'Finale "select all". Tick every correct choice (2+), leave at least one wrong.',
  narrator: 'Three statements. Mark the LIE as correct.',
  script: 'Script Doctor. Mark the strongest revision. Media: {"kind":"script","lines":[{"who":"MUM","line":"…"}],"highlight":1}',
  sound: 'Sound Design. Media: {"kind":"sound","sound":"heartbeat","caption":"A slow heartbeat"}. Sounds: heartbeat, drone, stinger, footsteps, sizzle, crunch, creak, musicbox, phone, clock, wind, whoosh, thunder, static, hooves, rain',
  missing: 'Missing Shot. Choices are panels "SIZE|caption|icon". Media: {"kind":"storyboard","panels":["WS|…|bus","?","CU|…|face"]}',
  sequence: 'Editing Room. Enter the shots IN THE CORRECT ORDER as panels "SIZE|caption|icon". Prompt format "Title: objective".',
  sort: 'Genre Panic. Tick the cards that belong to the LEFT bin. Media: {"kind":"sort","bins":["Western","Sci-fi"],"poster":{"title":"…","tagline":"…","palette":"dust"}}',
};

async function load() {
  meta = await fetch('/api/meta').then((r) => r.json());
  try { all = await api('/api/questions'); } catch { return; }
  const fill = (sel, entries) => { const s = $(sel); const keep = s.value; s.length = 1; for (const [v, l] of entries) s.append(h('option', { value: v }, l)); s.value = keep; };
  fill('fLevel', Object.entries(meta.levels));
  fill('fType', Object.entries(meta.types));
  fill('fTopic', meta.topics.map((t) => [t, t]));
  draw();
}
function filtered() {
  const s = $('search').value.toLowerCase();
  return all.filter((q) => (!$('fLevel').value || q.level === $('fLevel').value) && (!$('fType').value || q.type === $('fType').value) && (!$('fTopic').value || q.topic === $('fTopic').value) && (!$('fStatus').value || q.status === $('fStatus').value)
    && (!s || (q.prompt + ' ' + q.choices.join(' ') + ' ' + q.film + ' ' + q.id).toLowerCase().includes(s)));
}
function draw() {
  const list = filtered();
  $('count').textContent = `${list.length} of ${all.length} questions · ${all.filter((q) => q.status === 'draft').length} in draft queue`;
  const tb = $('rows');
  tb.innerHTML = '';
  for (const q of list.slice(0, 600)) {
    const tr = h('tr', { class: cur?.id === q.id ? 'cur' : '', onclick: (e) => { if (e.target.type !== 'checkbox') edit(q); } },
      h('td', {}, h('input', { type: 'checkbox', class: 'sel', value: q.id, 'aria-label': 'select' })),
      h('td', { html: `${esc(q.prompt).slice(0, 140)}${q.film ? ` <i class="hint">(${esc(q.film)})</i>` : ''}${issues[q.id] ? `<div class="issue">⚠ ${issues[q.id].map((x) => esc(x.msg)).join('; ')}</div>` : ''}` }),
      h('td', {}, q.type), h('td', {}, meta.levels[q.level] || q.level), h('td', {}, q.topic), h('td', { class: q.status === 'draft' ? 'st-draft' : '' }, q.status));
    tb.append(tr);
  }
}

function edit(q) {
  cur = q ? JSON.parse(JSON.stringify(q)) : { id: '', type: 'mcq', level: 'y9', topic: 'camera', category: 'knowledge', difficulty: 2, prompt: '', choices: ['', '', '', ''], correct: [0], explanation: '', film: '', media: null, status: 'draft' };
  draw();
  const box = $('editor');
  box.innerHTML = '';
  const form = h('form', { class: 'ed' });
  const sel = (name, opts, val) => h('select', { name }, ...opts.map(([v, l]) => h('option', { value: v, selected: String(val) === String(v) }, l)));
  const choicesBox = h('div');
  const drawChoices = () => {
    choicesBox.innerHTML = '';
    cur.choices.forEach((c, i) => {
      const inp = h('input', { type: 'text', value: c, oninput: (e) => { cur.choices[i] = e.target.value; } });
      const isMany = cur.type === 'multi' || cur.type === 'sort';
      const mark = h('input', { type: isMany ? 'checkbox' : 'radio', name: 'correct', checked: cur.correct.includes(i), title: 'Correct', onchange: () => { cur.correct = isMany ? [...choicesBox.querySelectorAll('[name=correct]')].map((x, k) => (x.checked ? k : -1)).filter((k) => k >= 0) : [i]; } });
      choicesBox.append(h('div', { class: 'choice' }, cur.type === 'sequence' ? h('b', {}, `${i + 1}.`) : mark, inp, h('button', { type: 'button', class: 'b', style: { padding: '2px 8px' }, onclick: () => { cur.choices.splice(i, 1); cur.correct = cur.correct.filter((k) => k !== i).map((k) => (k > i ? k - 1 : k)); drawChoices(); } }, '✕')));
    });
    choicesBox.append(h('button', { type: 'button', class: 'b', onclick: () => { cur.choices.push(''); drawChoices(); } }, '+ choice'));
  };
  drawChoices();
  const media = h('textarea', { name: 'media', rows: 4 }, cur.media ? JSON.stringify(cur.media) : '');
  const preview = h('div', { class: 'preview' });
  const showPreview = () => {
    try {
      const m = media.value ? JSON.parse(media.value) : null;
      let html = '';
      if (m?.kind === 'storyboard') html = `<div style="display:flex;gap:4px">${m.panels.map((p) => `<div style="flex:1">${SC.storyboardPanel(p)}</div>`).join('')}</div>`;
      else if (m?.kind === 'script') html = SC.screenplayHTML(m);
      else if (m?.kind === 'sort' && m.poster) html = `<div style="width:160px">${SC.posterSVG(m.poster)}</div>`;
      if (cur.type === 'sequence' || cur.type === 'missing') html += `<div style="display:flex;gap:4px;margin-top:4px">${cur.choices.filter(Boolean).map((p) => `<div style="flex:1">${SC.storyboardPanel(p)}</div>`).join('')}</div>`;
      preview.innerHTML = html;
    } catch { preview.innerHTML = '<span class="issue">Media is not valid JSON.</span>'; }
  };
  media.oninput = showPreview;
  showPreview();
  const typeSel = sel('type', Object.entries(meta.types), cur.type);
  const help = h('p', { class: 'hint' }, TYPE_HELP[cur.type]);
  typeSel.onchange = () => { cur.type = typeSel.value; help.textContent = TYPE_HELP[cur.type]; drawChoices(); };
  form.append(
    h('h2', {}, cur.id ? `EDIT ${cur.id}` : 'NEW QUESTION'),
    h('label', {}, 'Type'), typeSel, help,
    h('label', {}, 'Question text'), h('textarea', { name: 'prompt', rows: 3 }, cur.prompt),
    h('label', {}, cur.type === 'sequence' ? 'Shots in correct order' : 'Choices (mark the correct one)'), choicesBox,
    h('label', {}, 'Explanation (shown at the reveal)'), h('textarea', { name: 'explanation', rows: 3 }, cur.explanation),
    h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
      h('div', {}, h('label', {}, 'Year level'), sel('level', Object.entries(meta.levels), cur.level)),
      h('div', {}, h('label', {}, 'Difficulty (1–5)'), sel('difficulty', [1, 2, 3, 4, 5].map((d) => [d, d]), cur.difficulty)),
      h('div', {}, h('label', {}, 'Topic'), h('input', { type: 'text', name: 'topic', value: cur.topic, list: 'topics' })),
      h('div', {}, h('label', {}, 'Content category'), sel('category', meta.categories.map((c) => [c, c]), cur.category)),
      h('div', {}, h('label', {}, 'Film tag (optional)'), h('input', { type: 'text', name: 'film', value: cur.film, placeholder: 'e.g. Psycho (1960)' })),
      h('div', {}, h('label', {}, 'Review status'), sel('status', [['draft', 'Draft — not used in games'], ['reviewed', 'Reviewed — live']], cur.status))),
    h('datalist', { id: 'topics' }, ...meta.topics.map((t) => h('option', { value: t }))),
    h('label', {}, 'Media (JSON, optional)'), media, preview,
    h('div', { class: 'controls', style: { marginTop: '14px' } },
      h('button', { class: 'b gold', type: 'submit' }, 'Save'),
      cur.id ? h('button', { class: 'b', type: 'button', onclick: () => { cur.id = ''; cur.status = 'draft'; form.querySelector('h2').textContent = 'NEW QUESTION (copy)'; } }, 'Duplicate') : null,
      cur.id ? h('button', { class: 'b red', type: 'button', onclick: async () => { if (!confirm('Delete this question?')) return; await api('/api/questions', { method: 'DELETE', body: JSON.stringify({ ids: [cur.id] }) }); toast('Deleted'); cur = null; $('editor').innerHTML = ''; load(); } }, 'Delete') : null),
    h('p', { class: 'hint', style: { marginTop: '12px' } }, 'Answer positions are shuffled automatically in every game. Never invent film facts or dialogue — keep examples verifiable.'),
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    let m = null;
    try { m = media.value.trim() ? JSON.parse(media.value) : null; } catch { return toast('Media must be valid JSON'); }
    const body = { ...cur, prompt: f.get('prompt'), explanation: f.get('explanation'), level: f.get('level'), difficulty: Number(f.get('difficulty')), topic: f.get('topic'), category: f.get('category'), film: f.get('film'), status: f.get('status'), media: m, choices: cur.choices.map((c) => c.trim()).filter(Boolean) };
    if (body.type === 'sequence') body.correct = body.choices.map((_, i) => i);
    const r = await api('/api/questions', { method: 'POST', body: JSON.stringify(body) });
    toast(r.problems?.length ? `Saved — but check: ${r.problems.map((p) => p.msg).join('; ')}` : 'Saved');
    issues[r.question.id] = r.problems?.length ? r.problems : undefined;
    await load();
    edit(r.question);
  });
  box.append(form);
}

$('new').onclick = () => edit(null);
for (const id of ['search', 'fLevel', 'fType', 'fTopic', 'fStatus']) $(id).addEventListener('input', draw);
$('selAll').onchange = (e) => document.querySelectorAll('.sel').forEach((c) => { c.checked = e.target.checked; });
const selected = () => [...document.querySelectorAll('.sel:checked')].map((c) => c.value);
$('bulkApply').onclick = async () => {
  const ids = selected(); if (!ids.length) return toast('Select some questions first');
  const field = $('bulkField').value; let v = $('bulkVal').value.trim();
  if (field === 'difficulty') v = Number(v);
  const r = await api('/api/questions/bulk', { method: 'POST', body: JSON.stringify({ ids, patch: { [field]: v } }) });
  toast(`Updated ${r.updated}`); load();
};
$('bulkDel').onclick = async () => {
  const ids = selected(); if (!ids.length) return toast('Select some questions first');
  if (!confirm(`Delete ${ids.length} questions? This cannot be undone (export first if unsure).`)) return;
  const r = await api('/api/questions', { method: 'DELETE', body: JSON.stringify({ ids }) }); toast(`Deleted ${r.removed}`); load();
};
$('validate').onclick = async () => {
  const list = await api('/api/questions/validate');
  issues = Object.fromEntries(list.map((x) => [x.id, x.problems]));
  toast(list.length ? `${list.length} questions need attention (marked ⚠)` : 'No problems found 🎬');
  draw();
};
$('file').onchange = async (e) => {
  const file = e.target.files[0]; if (!file) return;
  const text = await file.text();
  const r = await api(`/api/questions/import?draft=${$('asDraft').checked ? 1 : 0}`, { method: 'POST', headers: { 'content-type': file.name.endsWith('.csv') ? 'text/csv' : 'application/json' }, body: text });
  toast(r.error || `Imported ${r.added} new, ${r.updated} updated${$('asDraft').checked ? ' — review them in the draft queue' : ''}`);
  e.target.value = ''; load();
};
const download = async (fmt) => {
  const ids = selected();
  const text = await api(`/api/questions/export?format=${fmt}${ids.length ? '&ids=' + ids.join(',') : ''}`);
  const blob = new Blob([typeof text === 'string' ? text : JSON.stringify(text, null, 2)], { type: fmt === 'csv' ? 'text/csv' : 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `final-cut-questions.${fmt}` }); a.click();
};
$('expJson').onclick = (e) => { e.preventDefault(); download('json'); };
$('expCsv').onclick = (e) => { e.preventDefault(); download('csv'); };
$('history').onclick = async () => { if (!confirm('Delete all stored session history? (Used only to avoid repeating questions.)')) return; await api('/api/history', { method: 'DELETE' }); toast('Session history deleted'); };
load();
