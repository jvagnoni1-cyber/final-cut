// FINAL CUT — original character art, drawn in code.
// avatarSVG(kind, color, { mood, ghost, look }) → SVG string (viewBox 0 0 100 120, feet at y≈118)

export const COLOR_HEX = {
  crimson: '#d6403f', amber: '#f0a524', teal: '#1fa69c', violet: '#9466e8',
  lime: '#8ccb46', rose: '#ef6f97', sky: '#4fa9e8', bone: '#e9dcc0',
};
export const AVATAR_INFO = {
  camcorder: { name: 'Rec. Rewind', blurb: 'Haunted camcorder. Never stops recording.' },
  reel: { name: 'Sprocket', blurb: 'Angry film reel. Very wound up.' },
  boom: { name: 'Boomer', blurb: 'Possessed boom mic. Hears everything.' },
  clapper: { name: 'Slate', blurb: 'Sinister clapperboard. Snaps.' },
  popcorn: { name: 'Kernel', blurb: 'Popcorn creature. Pops under pressure.' },
  vhs: { name: 'Tracking', blurb: 'Cursed VHS. Be kind, rewind.' },
  spotlight: { name: 'Gaffer', blurb: 'One-eyed spotlight. Always on you.' },
  ticket: { name: 'Admit One', blurb: 'Torn ticket stub. Holds a grudge.' },
  glasses: { name: 'Anaglyph', blurb: '3D glasses. Sees double.' },
  megaphone: { name: 'Bullhorn', blurb: 'Megaphone. Inside voice: none.' },
  chair: { name: 'The Director', blurb: 'Director\'s chair. Has notes.' },
  projector: { name: 'Lumen', blurb: 'Old projector. Clatters when nervous.' },
  soda: { name: 'Fizz', blurb: 'Cinema soda. Mostly ice.' },
  canister: { name: 'Can Can', blurb: 'Film canister. Contents: unknown.' },
};

const O = '#1a0c0e'; // outline ink
const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
};

function eyes(x1, y1, x2, y2, r = 7, o = {}) {
  const lx = (o.look ?? 0) * r * 0.35;
  if (o.ghost) {
    return `<g class="eyes"><ellipse cx="${x1}" cy="${y1}" rx="${r * 0.75}" ry="${r}" fill="${O}"/><ellipse cx="${x2}" cy="${y2}" rx="${r * 0.75}" ry="${r}" fill="${O}"/></g>`;
  }
  const pupil = o.mood === 'shock' ? r * 0.32 : r * 0.48;
  const one = (x, y) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${O}" stroke-width="2.4"/><circle cx="${x + lx}" cy="${y + (o.mood === 'sad' ? r * 0.25 : 0)}" r="${pupil}" fill="${O}"/><circle cx="${x + lx - pupil * 0.35}" cy="${y - pupil * 0.4}" r="${pupil * 0.3}" fill="#fff"/>`;
  const brows = o.mood === 'angry' || o.kind === 'reel'
    ? `<path d="M${x1 - r} ${y1 - r - 3} L${x1 + r * 0.8} ${y1 - r + 2} M${x2 + r} ${y2 - r - 3} L${x2 - r * 0.8} ${y2 - r + 2}" stroke="${O}" stroke-width="3" stroke-linecap="round"/>`
    : o.mood === 'sad' ? `<path d="M${x1 - r} ${y1 - r + 1} L${x1 + r * 0.8} ${y1 - r - 3} M${x2 + r} ${y2 - r + 1} L${x2 - r * 0.8} ${y2 - r - 3}" stroke="${O}" stroke-width="2.6" stroke-linecap="round"/>` : '';
  return `<g class="eyes">${one(x1, y1)}${one(x2, y2)}</g>${brows}`;
}
function mouth(cx, cy, w, mood) {
  switch (mood) {
    case 'happy': return `<path d="M${cx - w} ${cy} Q${cx} ${cy + w * 1.3} ${cx + w} ${cy} Z" fill="${O}"/><path d="M${cx - w * 0.5} ${cy + w * 0.55} Q${cx} ${cy + w * 0.95} ${cx + w * 0.5} ${cy + w * 0.55}" fill="#e85a6a"/>`;
    case 'shock': return `<ellipse cx="${cx}" cy="${cy + w * 0.3}" rx="${w * 0.45}" ry="${w * 0.6}" fill="${O}"/>`;
    case 'sad': return `<path d="M${cx - w * 0.7} ${cy + w * 0.5} Q${cx} ${cy - w * 0.2} ${cx + w * 0.7} ${cy + w * 0.5}" stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    case 'smug': return `<path d="M${cx - w * 0.7} ${cy + 2} Q${cx + w * 0.2} ${cy + w * 0.6} ${cx + w * 0.8} ${cy - w * 0.15}" stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    case 'ghost': return `<ellipse cx="${cx}" cy="${cy + w * 0.2}" rx="${w * 0.35}" ry="${w * 0.45}" fill="${O}"/>`;
    default: return `<path d="M${cx - w * 0.65} ${cy} Q${cx} ${cy + w * 0.7} ${cx + w * 0.65} ${cy}" stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
}
function legs(ghost, col) {
  if (ghost) {
    return `<path d="M24 92 Q24 104 30 112 Q36 106 42 114 Q50 106 58 114 Q64 106 70 112 Q76 104 76 92 Z" fill="${col}" stroke="${O}" stroke-width="2.4" opacity=".9"/>`;
  }
  const limb = shade(col, -55);
  return `<g stroke-linecap="round"><path d="M40 96 L37 111 M60 96 L63 111" stroke="${O}" stroke-width="7"/><path d="M40 96 L37 111 M60 96 L63 111" stroke="${limb}" stroke-width="3.4"/></g>
    <path d="M27 115 q1 -7 9 -6 q6 0 6 6 z M73 115 q-1 -7 -9 -6 q-6 0 -6 6 z" fill="${shade(col, -80)}" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M30 111 q3 -2 6 -1 M70 111 q-3 -2 -6 -1" stroke="#fff" stroke-width="1.4" opacity=".45" fill="none"/>`;
}
function arms(col, mood) {
  const up = mood === 'happy' || mood === 'shock';
  const limb = shade(col, -55);
  const paths = up ? ['M20 62 Q10 50 12 38', 'M80 62 Q90 50 88 38'] : ['M20 66 Q12 74 14 84', 'M80 66 Q88 74 86 84'];
  const hands = up ? [[12, 36], [88, 36]] : [[14, 86], [86, 86]];
  return `<g stroke-linecap="round" fill="none">${paths.map((d) => `<path d="${d}" stroke="${O}" stroke-width="7"/><path d="${d}" stroke="${limb}" stroke-width="3.4"/>`).join('')}</g>${hands.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="${O}" stroke-width="2.4"/>`).join('')}`;
}

const BODIES = {
  camcorder: (c, d, o) => `
    <rect x="18" y="34" width="58" height="56" rx="10" fill="${c}" stroke="${O}" stroke-width="3"/>
    <rect x="70" y="46" width="22" height="30" rx="5" fill="${d}" stroke="${O}" stroke-width="3"/>
    <circle cx="92" cy="61" r="9" fill="#2b2b33" stroke="${O}" stroke-width="3"/><circle cx="92" cy="61" r="4" fill="#6ad1ff"/>
    <rect x="26" y="24" width="30" height="12" rx="3" fill="${d}" stroke="${O}" stroke-width="3"/>
    <circle cx="66" cy="42" r="4" fill="#ff3b30" class="rec"/>
    <rect x="24" y="76" width="44" height="8" rx="2" fill="${d}" opacity=".6"/>
    ${eyes(34, 54, 54, 54, 8, o)}${mouth(44, 68, 9, o.mood)}`,
  reel: (c, d, o) => `
    <path d="M78 76 Q96 86 92 108 L84 108 Q86 92 72 84 Z" fill="#3a2a22" stroke="${O}" stroke-width="2.4"/>
    <circle cx="50" cy="60" r="38" fill="${c}" stroke="${O}" stroke-width="3"/>
    ${[0, 72, 144, 216, 288].map((a) => { const r = (a * Math.PI) / 180; return `<circle cx="${50 + Math.cos(r) * 24}" cy="${60 + Math.sin(r) * 24}" r="7.5" fill="${d}" stroke="${O}" stroke-width="2"/>`; }).join('')}
    <circle cx="50" cy="60" r="16" fill="${shade(c, 30)}" stroke="${O}" stroke-width="2.5"/>
    ${eyes(42, 56, 58, 56, 6.5, { ...o, kind: 'reel' })}${mouth(50, 66, 7, o.mood === 'happy' ? 'happy' : o.mood === 'idle' ? 'sad' : o.mood)}`,
  boom: (c, d, o) => `
    <path d="M70 70 L96 18" stroke="${O}" stroke-width="5" stroke-linecap="round"/><path d="M70 70 L96 18" stroke="#999" stroke-width="2.5" stroke-linecap="round"/>
    <g>${Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; return `<circle cx="${50 + Math.cos(a) * 30}" cy="${58 + Math.sin(a) * 34}" r="7" fill="${shade(c, -15)}"/>`; }).join('')}</g>
    <ellipse cx="50" cy="58" rx="30" ry="34" fill="${c}" stroke="${O}" stroke-width="3"/>
    <path d="M26 46 q6 -6 12 0 M62 46 q6 -6 12 0" stroke="${shade(c, -40)}" stroke-width="2" fill="none"/>
    ${eyes(40, 54, 60, 54, 7.5, o)}${mouth(50, 70, 8, o.mood)}`,
  clapper: (c, d, o) => {
    const open = o.mood === 'happy' || o.mood === 'shock' ? -16 : -5;
    return `
    <rect x="16" y="40" width="68" height="54" rx="4" fill="${o.ghost ? d : '#2a2326'}" stroke="${O}" stroke-width="3"/>
    <rect x="20" y="62" width="60" height="1.5" fill="#bbb"/><rect x="20" y="76" width="60" height="1.5" fill="#bbb"/>
    <g transform="rotate(${open} 16 40)"><rect x="16" y="28" width="68" height="12" fill="#f5f5f5" stroke="${O}" stroke-width="3"/>
    ${[0, 1, 2, 3, 4].map((i) => `<path d="M${22 + i * 14} 28 l8 0 l-6 12 l-8 0 z" fill="${c}"/>`).join('')}</g>
    <rect x="16" y="40" width="68" height="6" fill="#f5f5f5" stroke="${O}" stroke-width="2"/>
    ${[0, 1, 2, 3, 4].map((i) => `<path d="M${18 + i * 14} 40 l8 0 l6 6 l-8 0 z" fill="${c}"/>`).join('')}
    ${eyes(38, 58, 62, 58, 7.5, o)}${mouth(50, 78, 9, o.mood)}`;
  },
  popcorn: (c, d, o) => `
    ${[[30, 26], [44, 18], [58, 20], [70, 28], [38, 34], [62, 34], [52, 30], [24, 36], [76, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="#fff6d8" stroke="${O}" stroke-width="2.2"/>`).join('')}
    <path d="M20 38 L80 38 L72 98 L28 98 Z" fill="#fff" stroke="${O}" stroke-width="3"/>
    <path d="M30 38 L36 98 M50 38 L50 98 M70 38 L64 98" stroke="${c}" stroke-width="8"/>
    <path d="M20 38 L80 38 L72 98 L28 98 Z" fill="none" stroke="${O}" stroke-width="3"/>
    <rect x="32" y="50" width="36" height="34" rx="8" fill="#fff" opacity=".85"/>
    ${eyes(42, 60, 58, 60, 6.5, o)}${mouth(50, 74, 7, o.mood)}`,
  vhs: (c, d, o) => `
    <rect x="12" y="34" width="76" height="56" rx="5" fill="${o.ghost ? d : '#2a2628'}" stroke="${O}" stroke-width="3"/>
    <rect x="18" y="40" width="64" height="16" rx="2" fill="${c}"/><text x="50" y="52" font-family="Bungee, sans-serif" font-size="9" text-anchor="middle" fill="${O}">E-180</text>
    <rect x="24" y="60" width="52" height="22" rx="4" fill="${o.ghost ? c : '#111'}" stroke="#555" stroke-width="1.5"/>
    ${o.ghost ? eyes(38, 71, 62, 71, 7, o) : `<g class="eyes"><circle cx="38" cy="71" r="8" fill="#fff" stroke="${O}" stroke-width="2"/><circle cx="62" cy="71" r="8" fill="#fff" stroke="${O}" stroke-width="2"/>${[38, 62].map((x) => `<g transform="translate(${x + (o.look ?? 0) * 2} 71)"><circle r="4.5" fill="${O}"/>${[0, 60, 120].map((a) => `<rect x="-0.8" y="-4.5" width="1.6" height="9" fill="#fff" transform="rotate(${a})"/>`).join('')}</g>`).join('')}</g>`}
    ${mouth(50, 84, 6, o.mood === 'idle' ? 'smug' : o.mood)}`,
  spotlight: (c, d, o) => `
    <path d="M50 88 L36 108 M50 88 L64 108 M50 88 L50 108" stroke="${O}" stroke-width="3"/>
    <rect x="22" y="30" width="56" height="58" rx="12" fill="${c}" stroke="${O}" stroke-width="3"/>
    <path d="M22 44 h56 M22 74 h56" stroke="${shade(c, -40)}" stroke-width="2"/>
    ${o.ghost ? `<ellipse class="eyes" cx="50" cy="58" rx="9" ry="12" fill="${O}"/>` : `<g class="eyes"><circle cx="50" cy="58" r="15" fill="#fff8d6" stroke="${O}" stroke-width="3"/><circle cx="${50 + (o.look ?? 0) * 4}" cy="58" r="${o.mood === 'shock' ? 4 : 7}" fill="${O}"/><circle cx="${47 + (o.look ?? 0) * 4}" cy="55" r="2.2" fill="#fff"/></g>`}
    ${o.mood === 'angry' ? '' : ''}${mouth(50, 80, 6, o.mood)}`,
  ticket: (c, d, o) => `
    <path d="M18 30 h64 v14 a6 6 0 0 0 0 12 v34 h-64 v-34 a6 6 0 0 0 0 -12 z" fill="${c}" stroke="${O}" stroke-width="3"/>
    <path d="M22 50 h56" stroke="${O}" stroke-width="2" stroke-dasharray="3 3"/>
    <text x="50" y="44" font-family="Bungee, sans-serif" font-size="9" text-anchor="middle" fill="${O}">ADMIT ONE</text>
    <path d="M18 90 l6 -5 l6 5 l6 -5 l6 5 l6 -5 l6 5 l6 -5 l6 5 l6 -5 l6 5 l4 -4" fill="none" stroke="${O}" stroke-width="2"/>
    ${eyes(39, 62, 61, 62, 7, o)}${mouth(50, 77, 8, o.mood)}`,
  glasses: (c, d, o) => `
    <rect x="24" y="44" width="52" height="54" rx="20" fill="${c}" stroke="${O}" stroke-width="3"/>
    <path d="M8 40 L16 46 M92 40 L84 46" stroke="${O}" stroke-width="3"/>
    <rect x="10" y="30" width="80" height="26" rx="4" fill="#fff" stroke="${O}" stroke-width="3"/>
    <rect x="16" y="34" width="30" height="18" rx="3" fill="#e5363b" opacity=".9"/><rect x="54" y="34" width="30" height="18" rx="3" fill="#2fc6d6" opacity=".9"/>
    ${o.ghost ? eyes(31, 43, 69, 43, 6, o) : `<g class="eyes"><circle cx="${31 + (o.look ?? 0) * 3}" cy="43" r="5" fill="${O}"/><circle cx="${69 + (o.look ?? 0) * 3}" cy="43" r="5" fill="${O}"/></g>`}
    ${mouth(50, 74, 9, o.mood)}`,
  megaphone: (c, d, o) => `
    <path d="M30 46 L84 24 L84 96 L30 74 Z" fill="${c}" stroke="${O}" stroke-width="3"/>
    <ellipse cx="84" cy="60" rx="8" ry="36" fill="${shade(c, -35)}" stroke="${O}" stroke-width="3"/>
    <rect x="14" y="46" width="18" height="28" rx="4" fill="#3a3436" stroke="${O}" stroke-width="3"/>
    <path d="M32 80 L32 96" stroke="${O}" stroke-width="5"/>
    ${eyes(46, 54, 64, 50, 6.5, o)}${mouth(56, 68, 8, o.mood)}`,
  chair: (c, d, o) => `
    <path d="M24 70 L76 106 M76 70 L24 106" stroke="#7a4a26" stroke-width="5"/>
    <rect x="18" y="22" width="64" height="34" fill="${c}" stroke="${O}" stroke-width="3"/>
    <path d="M18 18 L18 76 M82 18 L82 76" stroke="#7a4a26" stroke-width="6" stroke-linecap="round"/>
    <rect x="16" y="66" width="68" height="10" fill="${shade(c, -30)}" stroke="${O}" stroke-width="3"/>
    <text x="50" y="52" font-family="Bungee, sans-serif" font-size="7" text-anchor="middle" fill="${O}" opacity=".8">DIRECTOR</text>
    ${eyes(38, 34, 62, 34, 7, o)}${mouth(50, 44, 7, o.mood === 'idle' ? 'smug' : o.mood)}`,
  projector: (c, d, o) => `
    <circle cx="34" cy="26" r="15" fill="${shade(c, -20)}" stroke="${O}" stroke-width="3"/><circle cx="66" cy="22" r="15" fill="${shade(c, -20)}" stroke="${O}" stroke-width="3"/>
    <circle cx="34" cy="26" r="4" fill="${O}"/><circle cx="66" cy="22" r="4" fill="${O}"/>
    <rect x="16" y="40" width="68" height="50" rx="8" fill="${c}" stroke="${O}" stroke-width="3"/>
    <rect x="82" y="56" width="12" height="18" rx="3" fill="#2b2b33" stroke="${O}" stroke-width="3"/>
    <path d="M24 82 h52" stroke="${shade(c, -40)}" stroke-width="3" stroke-dasharray="4 3"/>
    ${eyes(38, 58, 60, 58, 7.5, o)}${mouth(49, 72, 8, o.mood)}`,
  soda: (c, d, o) => `
    <path d="M58 6 L54 28" stroke="${O}" stroke-width="6" stroke-linecap="round"/><path d="M58 6 L54 28" stroke="#ff5d73" stroke-width="3" stroke-linecap="round"/>
    <path d="M22 34 L78 34 L70 100 L30 100 Z" fill="${c}" stroke="${O}" stroke-width="3"/>
    <rect x="18" y="26" width="64" height="10" rx="4" fill="#f5f5f5" stroke="${O}" stroke-width="3"/>
    <path d="M26 46 Q50 54 74 46" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/>
    ${eyes(40, 60, 60, 60, 7, o)}${mouth(50, 76, 8, o.mood)}`,
  canister: (c, d, o) => `
    <ellipse cx="50" cy="88" rx="38" ry="12" fill="${shade(c, -40)}" stroke="${O}" stroke-width="3"/>
    <rect x="12" y="38" width="76" height="50" fill="${c}" stroke="${O}" stroke-width="3"/>
    <ellipse cx="50" cy="38" rx="38" ry="12" fill="${shade(c, 25)}" stroke="${O}" stroke-width="3"/>
    <rect x="30" y="74" width="40" height="10" fill="#f3e6c8" stroke="${O}" stroke-width="1.5"/><text x="50" y="82" font-family="Bungee, sans-serif" font-size="6" text-anchor="middle" fill="${O}">REEL 1/1</text>
    ${eyes(38, 56, 62, 56, 7.5, o)}${mouth(50, 68, 7, o.mood)}`,
};

export function avatarSVG(kind, color = 'crimson', opts = {}) {
  const ghost = !!opts.ghost;
  const base = ghost ? '#c8fbf2' : COLOR_HEX[color] || color || '#d6403f';
  const dark = ghost ? '#8fe0d4' : shade(base, -45);
  const mood = ghost ? (opts.mood === 'happy' ? 'happy' : 'ghost') : opts.mood || 'idle';
  const draw = BODIES[kind] || BODIES.camcorder;
  const o = { mood, ghost, look: opts.look ?? 0 };
  const showArms = !['boom', 'glasses'].includes(kind) || mood === 'happy';
  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g class="bob"${ghost ? ' opacity=".88"' : ''}>${legs(ghost, base)}${!ghost && showArms ? arms(base, mood) : ''}${draw(base, dark, o)}</g></svg>`;
}

export function avatarEl(p, opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'av' + (p.alive === false ? ' ghost' : '') + (p.connected === false ? ' offline' : '');
  wrap.innerHTML = avatarSVG(p.avatar, p.color, { ghost: p.alive === false, ...opts });
  return wrap;
}

/** Shape glyphs so answers are identified by letter + shape + colour (colour-blind safe). */
export const GLYPHS = {
  A: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="currentColor"/></svg>',
  B: '<svg viewBox="0 0 20 20"><rect x="2.5" y="2.5" width="15" height="15" fill="currentColor"/></svg>',
  C: '<svg viewBox="0 0 20 20"><path d="M10 1.5 L18.5 18 L1.5 18 Z" fill="currentColor"/></svg>',
  D: '<svg viewBox="0 0 20 20"><path d="M10 1 L19 10 L10 19 L1 10 Z" fill="currentColor"/></svg>',
  E: '<svg viewBox="0 0 20 20"><path d="M10 1 L12.6 7.2 L19.5 7.6 L14.2 12 L15.9 18.8 L10 15.1 L4.1 18.8 L5.8 12 L0.5 7.6 L7.4 7.2 Z" fill="currentColor"/></svg>',
  F: '<svg viewBox="0 0 20 20"><path d="M6 1h8v5h5v8h-5v5H6v-5H1V6h5z" fill="currentColor"/></svg>',
  G: '<svg viewBox="0 0 20 20"><path d="M10 1 L18 5.5 V14.5 L10 19 L2 14.5 V5.5 Z" fill="currentColor"/></svg>',
  H: '<svg viewBox="0 0 20 20"><path d="M2 10 a8 8 0 0 1 16 0 z M2 12 h16 v3 h-16z" fill="currentColor"/></svg>',
};
// Literal values (not CSS vars) so a button can set --c from them without a self-reference.
export const LETTER_COLOR = { A: '#e8b04b', B: '#4fb3e8', C: '#e86a8c', D: '#8de36b', E: '#b48cff', F: '#ff9a4d', G: '#ffd98a', H: '#7fe8d8' };

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ── Clay / stop-motion material ──
// Fine surface grain (lit noise multiplied over the colour) + soft shading on the lower-right edge,
// so the cast reads as handmade models under a lamp rather than flat vectors.
const CLAY = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <filter id="fc-clay" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="noise"/>
    <feDiffuseLighting in="noise" surfaceScale="1.6" lighting-color="#ffffff" result="lit"><feDistantLight azimuth="225" elevation="58"/></feDiffuseLighting>
    <feComponentTransfer in="lit" result="grain"><feFuncR type="linear" slope=".35" intercept=".68"/><feFuncG type="linear" slope=".35" intercept=".68"/><feFuncB type="linear" slope=".35" intercept=".68"/></feComponentTransfer>
    <feBlend in="SourceGraphic" in2="grain" mode="multiply" result="textured"/>
    <feComposite in="textured" in2="SourceAlpha" operator="in" result="tex"/>
    <feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="soft"/>
    <feOffset in="soft" dx="-2.5" dy="-3" result="shifted"/>
    <feComposite in="SourceAlpha" in2="shifted" operator="out" result="rim"/>
    <feFlood flood-color="#140406" flood-opacity=".38"/>
    <feComposite in2="rim" operator="in" result="shade"/>
    <feOffset in="soft" dx="2" dy="3" result="hiShift"/>
    <feComposite in="SourceAlpha" in2="hiShift" operator="out" result="hiRim"/>
    <feFlood flood-color="#fff6e0" flood-opacity=".22"/>
    <feComposite in2="hiRim" operator="in" result="hi"/>
    <feMerge><feMergeNode in="tex"/><feMergeNode in="shade"/><feMergeNode in="hi"/></feMerge>
  </filter></defs></svg>`;
export function installMaterials(doc = globalThis.document) {
  if (!doc || doc.getElementById('fc-clay')) return;
  const add = () => { if (!doc.getElementById('fc-clay')) doc.body.insertAdjacentHTML('afterbegin', CLAY); };
  if (doc.body) add(); else doc.addEventListener('DOMContentLoaded', add);
}
installMaterials();
