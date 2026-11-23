// Question bank: storage, validation, selection.
import fs from 'node:fs';
import path from 'node:path';
import seed, { SEED_VERSION, STUDIED_FILMS } from './content/seed-questions.js';
import { shortId } from './util.js';

export const LEVELS = {
  y9: 'Year 9',
  y10: 'Year 10',
  y11g: 'Year 11 General',
  y11a: 'Year 11 ATAR',
  y12g: 'Year 12 General',
  y12a: 'Year 12 ATAR',
};
export const LEVEL_ORDER = Object.keys(LEVELS);
export const TYPES = {
  mcq: 'Multiple choice (trivia)',
  multi: 'Select-all (finale)',
  narrator: 'Unreliable Narrator (pick the lie)',
  script: 'Script Doctor',
  sound: 'Sound Design Disaster',
  missing: 'The Missing Shot',
  sequence: 'The Editing Room (shots in order)',
  sort: 'Genre Panic (two-bin sort)',
};
export const CATEGORIES = ['trivia', 'knowledge', 'application', 'analysis'];
export const TOPICS = ['camera', 'editing', 'sound', 'mise-en-scene', 'lighting', 'genre', 'narrative', 'history', 'production', 'advertising', 'industry', 'documentary', 'music-video', 'representation', 'theory', 'media-language', 'auteur', 'scriptwriting', 'audience', 'news', 'persuasion', 'pop-culture'];

const FIELDS = ['id', 'type', 'level', 'topic', 'category', 'difficulty', 'prompt', 'choices', 'correct', 'explanation', 'film', 'media', 'status', 'source'];

export class QuestionBank {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.file = path.join(dataDir, 'questions.json');
    this.historyFile = path.join(dataDir, 'history.json');
    this.questions = [];
    this.history = { sessions: [] };
    this.load();
  }

  load() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    if (fs.existsSync(this.file)) {
      this.questions = JSON.parse(fs.readFileSync(this.file, 'utf8')).map(normalise);
      this.upgradeSeed();
    } else {
      this.questions = seed.map(normalise);
      this.save();
      fs.writeFileSync(path.join(this.dataDir, 'seed-version.json'), JSON.stringify({ version: SEED_VERSION }));
    }
    if (fs.existsSync(this.historyFile)) {
      try { this.history = JSON.parse(fs.readFileSync(this.historyFile, 'utf8')); } catch { /* keep default */ }
    }
  }

  /**
   * Bring an existing bank up to the current seed version: seed questions the teacher
   * never edited are replaced by their new versions, new seed questions are added, and
   * anything the teacher wrote or changed is left exactly as it is.
   */
  upgradeSeed() {
    const vFile = path.join(this.dataDir, 'seed-version.json');
    let v = 1;
    try { v = JSON.parse(fs.readFileSync(vFile, 'utf8')).version; } catch { /* first upgrade */ }
    if (v >= SEED_VERSION) return;
    const current = new Map(this.questions.map((q) => [q.id, q]));
    for (const raw of seed) {
      const fresh = normalise(raw);
      const mine = current.get(fresh.id);
      if (!mine) this.questions.push(fresh);
      else if (mine.source === 'seed' || mine.source === 'seed-extension') Object.assign(mine, fresh);
    }
    this.save();
    fs.writeFileSync(vFile, JSON.stringify({ version: SEED_VERSION }));
  }

  save() {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.questions, null, 1));
    fs.renameSync(tmp, this.file);
  }
  saveHistory() {
    fs.writeFileSync(this.historyFile, JSON.stringify(this.history, null, 1));
  }

  get(id) { return this.questions.find((q) => q.id === id); }

  upsert(raw) {
    const q = normalise(raw);
    if (q.source === 'seed' || q.source === 'seed-extension') q.source = 'seed-edited';
    if (!q.id) q.id = `${q.level}-${q.type}-${shortId()}`;
    const i = this.questions.findIndex((x) => x.id === q.id);
    if (i >= 0) this.questions[i] = q; else this.questions.push(q);
    this.save();
    return q;
  }
  remove(ids) {
    const set = new Set(ids);
    const before = this.questions.length;
    this.questions = this.questions.filter((q) => !set.has(q.id));
    this.save();
    return before - this.questions.length;
  }
  bulk(ids, patch) {
    const set = new Set(ids);
    const allowed = ['level', 'topic', 'category', 'difficulty', 'status', 'film'];
    let n = 0;
    for (const q of this.questions) {
      if (!set.has(q.id)) continue;
      for (const k of allowed) if (k in patch) q[k] = patch[k];
      Object.assign(q, normalise(q));
      n++;
    }
    this.save();
    return n;
  }
  importMany(list, { asDraft = true, replace = false } = {}) {
    let added = 0, updated = 0;
    for (const raw of list) {
      const q = normalise({ ...raw, status: asDraft ? 'draft' : raw.status || 'reviewed', source: raw.source || 'import' });
      if (!q.id) q.id = `${q.level}-${q.type}-${shortId()}`;
      const i = this.questions.findIndex((x) => x.id === q.id);
      if (i >= 0) {
        if (replace) { this.questions[i] = q; updated++; }
        else { q.id = `${q.id}-${shortId()}`; this.questions.push(q); added++; }
      } else { this.questions.push(q); added++; }
    }
    this.save();
    return { added, updated };
  }

  /** Validation report across the whole bank (or a subset). */
  validate(list = this.questions) {
    const issues = [];
    const seen = new Map();
    for (const q of list) {
      const problems = validateOne(q);
      // Duplicate = same prompt at the same level, or identical prompt AND choices anywhere.
      const full = normText(q.prompt) + '|' + q.choices.map(normText).sort().join('|');
      // (Narrator / missing-shot items share a fixed prompt by design, so only trivia is checked by prompt alone.)
      const sameLevel = ['mcq', 'multi'].includes(q.type) ? q.level + '|' + normText(q.prompt) : full;
      const prior = seen.get(full) || seen.get(sameLevel);
      if (prior) problems.push({ level: 'warn', msg: `Possible duplicate of ${prior}` });
      else { seen.set(full, q.id); seen.set(sameLevel, q.id); }
      if (problems.length) issues.push({ id: q.id, problems });
    }
    return issues;
  }

  stats() {
    const byLevel = {};
    for (const q of this.questions) {
      byLevel[q.level] ??= { total: 0, reviewed: 0, byType: {} };
      byLevel[q.level].total++;
      if (q.status === 'reviewed') byLevel[q.level].reviewed++;
      byLevel[q.level].byType[q.type] = (byLevel[q.level].byType[q.type] || 0) + 1;
    }
    return byLevel;
  }

  films() {
    return [...new Set(this.questions.map((q) => q.film).filter(Boolean))].sort();
  }

  recentIds(limitSessions = 3) {
    const ids = new Set();
    for (const s of this.history.sessions.slice(-limitSessions)) for (const id of s.questionIds || []) ids.add(id);
    return ids;
  }
  recordSession(summary) {
    this.history.sessions.push(summary);
    this.history.sessions = this.history.sessions.slice(-50);
    this.saveHistory();
  }
  clearHistory() {
    this.history = { sessions: [] };
    this.saveHistory();
  }
}

/** Build a filtered, ready-to-draw pool for a room's settings. */
const yearOf = (level) => Number(String(level).match(/\d+/)?.[0] || 0);
/** Studied-film title → the year it is first taught. */
export const STUDIED_YEAR = new Map(Object.entries(STUDIED_FILMS).flatMap(([y, films]) => films.map((f) => [f, Number(y)])));

export function eligible(bank, settings, type) {
  const levels = new Set(settings.levels);
  const maxYear = Math.max(...settings.levels.map(yearOf));
  // Questions about a studied film carry forward into every later year's games.
  // General film & media trivia ("pop-culture") also carries forward into every later year.
  const inLevel = (q) => levels.has(q.level)
    || (STUDIED_YEAR.has(q.film) && STUDIED_YEAR.get(q.film) <= maxYear && yearOf(q.level) <= maxYear)
    || (q.topic === 'pop-culture' && yearOf(q.level) <= maxYear);
  const off = new Set(settings.disabledTopics || []);
  const films = settings.restrictFilms ? new Set(settings.studiedFilms || []) : null;
  return bank.questions.filter((q) =>
    q.status === 'reviewed' &&
    (!type || q.type === type) &&
    inLevel(q) &&
    !off.has(q.topic) &&
    (!films || !q.film || films.has(q.film)));
}

/**
 * Pick a question of `type` honouring content balance, difficulty ramp,
 * in-session de-duplication and cross-session recency.
 * progress: 0..1 through the game (raises preferred difficulty).
 */
export function draw(bank, settings, { type, used, recent, rng, progress = 0, topic = null, preferIds = null }) {
  let pool = eligible(bank, settings, type).filter((q) => !used.has(q.id));
  if (topic) {
    const t = pool.filter((q) => q.topic === topic);
    if (t.length) pool = t;
  }
  if (preferIds) {
    const p = pool.filter((q) => preferIds.has(q.id));
    if (p.length) pool = p;
  }
  if (!pool.length) {
    // Recycle: allow repeats rather than stall the game.
    pool = eligible(bank, settings, type);
    if (!pool.length) return null;
  }
  const fresh = pool.filter((q) => !recent.has(q.id));
  if (fresh.length >= 3) pool = fresh;

  // Keep studied-film questions to a small share of picks so general knowledge dominates.
  const onFilm = pool.filter((q) => STUDIED_YEAR.has(q.film));
  if (onFilm.length && onFilm.length < pool.length && !topic) {
    pool = rng() < (settings.studiedShare ?? 0.15) ? onFilm : pool.filter((q) => !STUDIED_YEAR.has(q.film));
  }
  // Give general film & media knowledge a guaranteed slice of the trivia questions.
  const pop = pool.filter((q) => q.topic === 'pop-culture');
  if (type === 'mcq' && !topic && pop.length && pop.length < pool.length && rng() < (settings.popShare ?? 0.3)) pool = pop;

  // Content balance (only meaningful for trivia mcq picks).
  if (type === 'mcq') {
    const bal = settings.balance || { trivia: 35, knowledge: 40, applied: 25 };
    const weights = { trivia: bal.trivia, knowledge: bal.knowledge, application: bal.applied / 2, analysis: bal.applied / 2 };
    const byCat = {};
    for (const q of pool) (byCat[q.category] ??= []).push(q);
    const cats = Object.keys(byCat);
    const total = cats.reduce((s, c) => s + (weights[c] ?? 1), 0);
    let r = rng() * total;
    for (const c of cats) {
      r -= weights[c] ?? 1;
      if (r <= 0) { pool = byCat[c]; break; }
    }
  }

  // Difficulty ramp: weight questions near the target difficulty.
  const ds = pool.map((q) => q.difficulty);
  const lo = Math.min(...ds), hi = Math.max(...ds);
  const target = lo + (hi - lo) * Math.min(1, progress * 1.1);
  const weighted = pool.map((q) => ({ q, w: 1 / (1 + Math.abs(q.difficulty - target) * 1.5) }));
  const sum = weighted.reduce((s, x) => s + x.w, 0);
  let r = rng() * sum;
  for (const x of weighted) {
    r -= x.w;
    if (r <= 0) return x.q;
  }
  return weighted[weighted.length - 1].q;
}

// ── normalisation & validation ──

export function normalise(raw) {
  const q = {};
  for (const f of FIELDS) q[f] = raw[f];
  q.id = q.id ? String(q.id).trim() : '';
  q.type = TYPES[q.type] ? q.type : 'mcq';
  q.level = LEVELS[q.level] ? q.level : 'y9';
  q.topic = String(q.topic || 'general').toLowerCase().trim();
  q.category = CATEGORIES.includes(q.category) ? q.category : 'knowledge';
  q.difficulty = Math.max(1, Math.min(5, Number(q.difficulty) || 2));
  q.prompt = String(q.prompt || '').trim();
  q.choices = Array.isArray(q.choices) ? q.choices.map((c) => String(c).trim()).filter((c) => c.length) : [];
  q.correct = Array.isArray(q.correct) ? q.correct.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < q.choices.length) : [0];
  q.explanation = String(q.explanation || '').trim();
  q.film = String(q.film || '').trim();
  q.media = q.media && typeof q.media === 'object' ? q.media : null;
  q.status = q.status === 'draft' ? 'draft' : 'reviewed';
  q.source = q.source || 'manual';
  return q;
}

const normText = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

export function validateOne(q) {
  const p = [];
  const err = (msg) => p.push({ level: 'error', msg });
  const warn = (msg) => p.push({ level: 'warn', msg });
  if (!q.prompt) err('Missing question text');
  if (q.choices.length < 2) err('Needs at least two choices');
  if (!q.correct.length) err('No correct answer marked');
  if (!q.explanation) warn('No explanation — students learn most from the reveal');
  const norm = q.choices.map(normText);
  if (new Set(norm).size !== norm.length) err('Two choices are identical');
  if (/\b(all|none) of the above\b/i.test(q.choices.join(' '))) warn('"All/none of the above" breaks when answers are shuffled');
  if (/\bnot\b.*\bnot\b/i.test(q.prompt) || /\bnever\b.*\bnot\b/i.test(q.prompt)) warn('Double negative in the prompt may be ambiguous');
  if (q.type === 'mcq' || q.type === 'sound' || q.type === 'script' || q.type === 'missing') {
    if (q.correct.length !== 1) err('This type needs exactly one correct answer');
    if (q.choices.length > 6) warn('More than six choices is hard to read on phones');
    // Giveaway check: correct answer far longer than every distractor.
    const lens = q.choices.map((c) => c.length);
    const c = lens[q.correct[0]] ?? 0;
    const others = lens.filter((_, i) => i !== q.correct[0]);
    if (others.length && c > 2.2 * Math.max(...others) && c > 40) warn('Correct answer is much longer than the others — it may give itself away');
    const tiny = q.choices.filter((ch) => ch.length < 2);
    if (tiny.length) warn('Very short choice(s) may be implausible');
  }
  if (q.type === 'narrator' && (q.choices.length !== 3 || q.correct.length !== 1)) err('Narrator needs three statements with exactly one lie');
  if (q.type === 'multi' && (q.correct.length < 2 || q.correct.length >= q.choices.length)) warn('Select-all works best with 2+ correct and at least one wrong');
  if (q.type === 'sequence' && q.choices.length < 3) err('Sequences need at least three shots');
  if (q.type === 'sort' && (!q.media?.bins || q.media.bins.length !== 2)) err('Sort needs media.bins with two labels');
  if (q.type === 'sound' && !q.media?.sound) err('Sound question needs media.sound');
  if (q.type === 'missing' && !(q.media?.panels || []).includes('?')) err('Missing shot needs a "?" panel in media.panels');
  return p;
}

// ── CSV helpers (RFC4180-ish) ──
const CSV_COLS = ['id', 'type', 'level', 'topic', 'category', 'difficulty', 'prompt', 'choices', 'correct', 'explanation', 'film', 'status', 'media'];
export function toCSV(list) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const rows = [CSV_COLS.join(',')];
  for (const q of list) {
    rows.push(CSV_COLS.map((c) => {
      if (c === 'choices') return esc(q.choices.join(' || '));
      if (c === 'correct') return esc(q.correct.map((i) => i + 1).join(';'));
      if (c === 'media') return esc(q.media ? JSON.stringify(q.media) : '');
      return esc(q[c]);
    }).join(','));
  }
  return rows.join('\n');
}
export function fromCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) return [];
  const idx = Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), i]));
  return body.map((r) => {
    const get = (k) => (idx[k] != null ? r[idx[k]] ?? '' : '');
    let media = null;
    try { media = get('media') ? JSON.parse(get('media')) : null; } catch { media = null; }
    return {
      id: get('id'), type: get('type') || 'mcq', level: get('level'), topic: get('topic'), category: get('category'),
      difficulty: Number(get('difficulty')) || 2, prompt: get('prompt'),
      choices: get('choices').split('||').map((s) => s.trim()).filter(Boolean),
      correct: get('correct').split(/[;|]/).map((s) => Number(s.trim()) - 1).filter((n) => n >= 0),
      explanation: get('explanation'), film: get('film'), status: get('status') || 'draft', media,
    };
  });
}
