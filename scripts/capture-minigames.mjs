// Screenshot every minigame's play board and reveal board on the projector (dev tool).
// Usage: node scripts/capture-minigames.mjs <outdir> [level]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io } from 'socket.io-client';
import { createServer } from '../server/index.js';
const pw = createRequire('/opt/')('playwright');
const OUT = process.argv[2]; const level = process.argv[3] || 'y10';
fs.mkdirSync(OUT, { recursive: true });
const srv = await createServer({ port: 0, dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'fc-')), quiet: true, restore: false });
const URL = `http://localhost:${srv.port}`;
const b = await pw.chromium.launch();
const GAMES = ['continuity', 'editing', 'sound', 'missing', 'genre', 'script', 'focus', 'narrator'];
const errs = [];
for (const g of GAMES) {
  const host = io(URL, { forceNew: true });
  const emit = (ev, d) => new Promise((r) => host.emit(ev, d, r));
  const { code } = await emit('host:create', { settings: { levels: [level], mode: 'short', timeScale: 0.5, disabledMinigames: GAMES.filter((x) => x !== g), disabledTwists: ['DOUBLE_FEATURE', 'DIRECTORS_CUT', 'SECOND_TAKE', 'SILENT_FILM', 'PLOT_TWIST'] } });
  await emit('host:action', { action: 'bots', count: 10 });
  const page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (e) => errs.push(`${g}: ${e.message}`));
  await page.goto(`${URL}/display/?room=${code}`);
  await page.uncheck('#fs'); await page.click('button[type=submit]');
  const waitPhaseOrNow = (ph) => (last && last.phase === ph ? Promise.resolve(last) : waitPhase(ph));
  const waitPhase = (ph) => new Promise((res) => { const f = (s) => { if (s.phase === ph) { host.off('state', f); res(s); } }; host.on('state', f); });
  let last = null; host.on('state', (s) => { last = s; });
  await emit('host:action', { action: 'start' });
  // fast-forward to the challenge with Skip, then let it run in real time (no pause overlay)
  while (!last || !last.phase.startsWith('CHALLENGE')) { await new Promise((r) => setTimeout(r, 250)); if (last && !last.phase.startsWith('CHALLENGE') && last.phase !== 'LOBBY') await emit('host:action', { action: 'skip' }); }
  if (last.phase === 'CHALLENGE_INTRO') { await page.waitForTimeout(1800); if (g === 'continuity') await page.screenshot({ path: `${OUT}/${g}-0-intro.png` }); }
  await waitPhaseOrNow('CHALLENGE'); await page.waitForTimeout(1600);
  await page.screenshot({ path: `${OUT}/${g}-1-play.png` });
  await waitPhaseOrNow('CHALLENGE_REVEAL'); await page.waitForTimeout(2600);
  await page.screenshot({ path: `${OUT}/${g}-2-reveal.png` });
  await page.close(); host.close();
  console.log('captured', g);
}
console.log('errors:', errs.length ? errs : 'none');
await b.close(); await srv.close(); process.exit(0);
