// Builds preview/dist/final-cut-preview.html: the whole game in one self-contained page.
// The real engine runs in the page; bots stand in for the class; you play on the phone panel.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const pub = path.join(root, 'public');
const shims = { 'node:crypto': 'crypto.js', 'node:fs': 'fs.js', 'node:path': 'path.js', 'node:os': 'fs.js', 'node:url': 'path.js' };

const resolver = {
  name: 'resolver',
  setup(b) {
    b.onResolve({ filter: /^node:/ }, (a) => ({ path: path.join(here, 'shims', shims[a.path] || 'fs.js') }));
    b.onResolve({ filter: /^\/(shared|display|play)\// }, (a) => ({ path: path.join(pub, a.path) }));
  },
};
async function bundle(entry, globalName) {
  const r = await esbuild.build({ entryPoints: [entry], bundle: true, format: 'iife', globalName, write: false, minify: true, target: 'es2020', plugins: [resolver], logLevel: 'error' });
  return r.outputFiles[0].text;
}

const serverJs = await bundle(path.join(here, 'fake-server.js'), 'FCServer');
// Let the preview's room code win over the URL/localStorage.
const preview = (js) => js.replace(/(\w+)\.get\("room"\)/g, '(window.PREVIEW_CODE||$1.get("room"))');
const displayJs = preview(await bundle(path.join(pub, 'display/display.js')));
const playJs = preview(await bundle(path.join(pub, 'play/play.js')));

// Fonts → data URIs
let base = fs.readFileSync(path.join(pub, 'shared/base.css'), 'utf8');
base = base.replace(/url\('\/fonts\/([^']+)'\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(pub, 'fonts', f)).toString('base64')})`);
const css = (p) => fs.readFileSync(path.join(pub, p), 'utf8');

const BOOT = `<script>
(function(){
  function mem(){var m={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}}}}
  ['localStorage','sessionStorage'].forEach(function(n){try{var s=window[n];s.setItem('__t','1');s.removeItem('__t')}catch(e){try{Object.defineProperty(window,n,{value:mem(),configurable:true})}catch(_){}}});
  window.io=function(){return parent.FCP.connect()};
  window.PREVIEW_CODE=parent.FCP.code;
})();
</script>`;
const END = '%%ENDSCRIPT%%';
const doc = (bodyHtml, styles, js) => `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${base}\n${styles}</style></head><body>${bodyHtml}${BOOT}<script>${js}</script></body></html>`.replace(/<\/script/gi, END);

const displayBody = fs.readFileSync(path.join(pub, 'display/index.html'), 'utf8')
  .replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  .replace('id="fs" checked', 'id="fs"')
  .replace(/<p style="font-size:16px;opacity:\.7">[\s\S]*?<\/p>/, '<p style="font-size:16px;opacity:.7">Sound starts when you press Roll film.</p>');
const FORWARD = `<script>addEventListener('keydown', function (e) { if (!e.repeat && parent.FCP && parent.FCP.forwardKey) parent.FCP.forwardKey(e); });</script>`;
const displayDoc = doc(displayBody + FORWARD, css('display/display.css') + '\n.booth-panel img{display:none}', displayJs);
const playDoc = doc('<main id="app"><h1 class="brand">FINAL CUT</h1></main>', css('play/play.css'), playJs);

const page = fs.readFileSync(path.join(here, 'page.html'), 'utf8')
  .replace('/*SERVER*/', () => serverJs.replace(/<\/script/gi, '<\\/script'))
  .replace('"%%DISPLAY%%"', () => JSON.stringify(displayDoc))
  .replace('"%%PLAY%%"', () => JSON.stringify(playDoc));
fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
const out = path.join(here, 'dist', 'final-cut-preview.html');
fs.writeFileSync(out, page);
console.log(`wrote ${out} (${(page.length / 1024).toFixed(0)} KB)`);
