// FINAL CUT — procedural illustration library (all original, drawn in code).
import { esc } from './art.js';

const INK = '#1d1416';
let uid = 0;
const nid = (p) => `${p}${++uid}`;

// ───────────────────────── storyboard icons (40×40, line art) ─────────────────────────
const I = {
  bus: '<rect x="4" y="8" width="32" height="22" rx="4"/><path d="M4 18h32M10 8v10M20 8v10M30 8v10"/><circle cx="11" cy="32" r="3"/><circle cx="29" cy="32" r="3"/>',
  phone: '<rect x="12" y="4" width="16" height="32" rx="3"/><path d="M12 9h16M12 30h16"/><circle cx="20" cy="33" r="1"/>',
  bench: '<path d="M4 20h32M4 26h32M8 26v8M32 26v8M6 14h28"/>',
  run: '<circle cx="24" cy="7" r="4"/><path d="M22 12 L16 24 L24 28 L22 37 M16 24 L8 30 M20 16 L30 20 M18 18 L10 16"/>',
  cake: '<rect x="8" y="20" width="24" height="14" rx="2"/><path d="M8 26h24M14 20v-6M20 20v-6M26 20v-6"/><path d="M14 12q1-3 0-4M20 12q1-3 0-4M26 12q1-3 0-4"/>',
  dog: '<path d="M8 22q0-8 8-8h10l4-6 3 8q3 2 3 6v10M8 22v12M14 22v12M26 26v8M8 22l-4-2"/><circle cx="29" cy="15" r="1"/>',
  plate: '<ellipse cx="20" cy="22" rx="16" ry="7"/><ellipse cx="20" cy="22" rx="9" ry="3.5"/><path d="M12 18h1M26 25h1M18 17h1"/>',
  clock: '<circle cx="20" cy="20" r="15"/><path d="M20 10v10l7 4"/>',
  bed: '<path d="M4 30V14M36 30V20M4 22h32M4 30h32"/><rect x="7" y="16" width="9" height="6" rx="2"/>',
  door: '<rect x="10" y="4" width="20" height="32"/><circle cx="26" cy="21" r="1.5"/><path d="M14 8h12v10H14z"/>',
  gate: '<path d="M4 36V10M36 36V10M4 14h32M4 32h32M10 14v18M16 14v18M22 14v18M28 14v18"/>',
  ball: '<circle cx="20" cy="20" r="13"/><path d="M20 12l7 5-3 8h-8l-3-8z"/>',
  window: '<rect x="8" y="6" width="24" height="28"/><path d="M20 6v28M8 20h24"/>',
  sun: '<circle cx="20" cy="22" r="7"/><path d="M4 30h32M20 8v4M8 14l3 3M32 14l-3 3M6 22h4M30 22h4"/>',
  paper: '<rect x="8" y="6" width="24" height="28"/><path d="M12 12h16M12 17h16M12 22h10M12 27h12"/>',
  face: '<circle cx="20" cy="18" r="12"/><circle cx="15" cy="16" r="1.6"/><circle cx="25" cy="16" r="1.6"/><path d="M15 24q5 3 10 0M10 36q10-6 20 0"/>',
  switch: '<rect x="13" y="6" width="14" height="28" rx="2"/><rect x="17" y="12" width="6" height="8" rx="1"/>',
  torch: '<path d="M6 16h12l6-4v16l-6-4H6z"/><path d="M26 12l10-6M26 20h12M26 28l10 6"/>',
  ghost: '<path d="M10 36V18a10 10 0 0 1 20 0v18l-4-3-3 3-3-3-3 3-3-3z"/><circle cx="16" cy="18" r="1.6"/><circle cx="24" cy="18" r="1.6"/>',
  letter: '<rect x="5" y="10" width="30" height="20"/><path d="M5 10l15 12 15-12"/>',
  net: '<path d="M4 36V8h32v28M4 8l6 6h20l6-6M10 14v22M30 14v22M16 14v22M22 14v22M10 20h20M10 26h20"/>',
  keys: '<circle cx="12" cy="16" r="6"/><path d="M17 19l14 12M25 26l3-3M28 29l3-3"/>',
  couch: '<path d="M6 30V18q0-4 4-4h20q4 0 4 4v12M4 22h4v8h24v-8h4v10H4z"/>',
  party: '<path d="M8 34L16 10l14 22z"/><path d="M28 8l2 4M34 14l-4 1M24 6l1 4"/><circle cx="32" cy="24" r="1"/><circle cx="6" cy="14" r="1"/>',
  photo: '<rect x="6" y="8" width="28" height="24"/><path d="M9 28l8-9 6 6 4-4 5 7"/><circle cx="27" cy="14" r="2"/>',
  beach: '<path d="M2 26q9-4 18 0t18 0M2 32q9-4 18 0t18 0"/><circle cx="30" cy="10" r="4"/>',
  train: '<rect x="6" y="6" width="28" height="24" rx="4"/><path d="M6 18h28"/><rect x="11" y="9" width="8" height="6"/><rect x="21" y="9" width="8" height="6"/><path d="M10 36l4-6M30 36l-4-6"/>',
  scarf: '<path d="M8 12q12 6 24 0v6q-12 6-24 0zM24 18l-2 16h6l1-14"/>',
  tv: '<rect x="4" y="10" width="32" height="22" rx="3"/><path d="M14 4l6 6 6-6M12 36h16"/>',
  pizza: '<path d="M6 8l28 0-14 28z"/><circle cx="15" cy="14" r="2"/><circle cx="24" cy="15" r="2"/><circle cx="20" cy="23" r="2"/>',
  hand: '<path d="M12 36V18q0-3 3-3t3 3v-8q0-3 3-3t3 3v10q0-3 3-3t3 3v9q0 9-9 9z"/>',
  ticket: '<path d="M4 12h32v5a3 3 0 0 0 0 6v5H4v-5a3 3 0 0 0 0-6z"/><path d="M26 12v16" stroke-dasharray="2 2"/>',
  shoe: '<path d="M4 28V16h10l4 6 14 2q4 1 4 6H4z"/>',
  cat: '<path d="M10 34V20l-2-10 7 5h10l7-5-2 10v14z"/><circle cx="16" cy="22" r="1.4"/><circle cx="24" cy="22" r="1.4"/><path d="M30 32q8-2 6-10"/>',
  case: '<rect x="4" y="12" width="32" height="22" rx="3"/><path d="M14 12V8h12v4M4 22h32"/>',
  rabbit: '<path d="M14 18q-4-14 0-14t2 14M22 18q0-14 4-14t-2 14"/><ellipse cx="20" cy="26" rx="10" ry="9"/><circle cx="17" cy="24" r="1"/><circle cx="23" cy="24" r="1"/>',
  music: '<path d="M14 30V10l18-4v20"/><ellipse cx="10" cy="30" rx="4" ry="3"/><ellipse cx="28" cy="26" rx="4" ry="3"/>',
  mic: '<rect x="14" y="4" width="12" height="20" rx="6"/><path d="M10 18q0 10 10 10t10-10M20 28v8M14 36h12"/>',
  eye: '<path d="M2 20q18-16 36 0-18 16-36 0z"/><circle cx="20" cy="20" r="6"/><circle cx="20" cy="20" r="2"/>',
  screen: '<rect x="4" y="6" width="32" height="22" rx="2"/><path d="M14 34h12M20 28v6M9 12h14M9 17h20M9 22h10"/>',
  soup: '<path d="M4 18h32q0 14-16 14T4 18z"/><path d="M14 14q2-4 0-8M20 14q2-4 0-8M26 14q2-4 0-8"/>',
  coffin: '<path d="M14 4h12l6 10-4 22H12L8 14z"/><path d="M20 12v14M15 17h10"/>',
  car: '<path d="M4 28v-6l4-8h20l6 8h2v6z"/><circle cx="12" cy="30" r="3.5"/><circle cx="29" cy="30" r="3.5"/><path d="M10 22h20"/>',
  hall: '<path d="M4 4l10 10v12L4 36M36 4L26 14v12l10 10M14 14h12M14 26h12"/>',
};
I.window = I.window; I.gate = I.gate;

function icon(name, x, y, s, color = INK) {
  const body = I[name];
  if (!body) return '';
  return `<g transform="translate(${x} ${y}) scale(${s / 40})" fill="none" stroke="${color}" stroke-width="${2.4 * 40 / s * (s / 40)}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}

// simple storyboard people
const person = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${INK}" stroke-width="${2.2 / s}" stroke-linecap="round"><circle cx="0" cy="-34" r="6" fill="#fff"/><path d="M0 -28 L0 -12 M0 -12 L-6 0 M0 -12 L6 0 M0 -24 L-8 -16 M0 -24 L8 -16"/></g>`;
const bust = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${INK}" stroke-width="${2.2 / s}"><path d="M-22 0 Q-22 -22 0 -22 Q22 -22 22 0" fill="#e9e0cc"/><circle cx="0" cy="-34" r="13" fill="#fff"/><circle cx="-4.5" cy="-35" r="1.4" fill="${INK}"/><circle cx="4.5" cy="-35" r="1.4" fill="${INK}"/></g>`;
const bigHead = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${INK}" stroke-width="${2.4 / s}"><path d="M-34 30 Q-30 4 0 4 Q30 4 34 30" fill="#e9e0cc"/><ellipse cx="0" cy="-12" rx="22" ry="26" fill="#fff"/><path d="M-22 -22 Q0 -46 22 -22" fill="none"/><ellipse cx="-8" cy="-12" rx="3" ry="3.6" fill="${INK}"/><ellipse cx="8" cy="-12" rx="3" ry="3.6" fill="${INK}"/><path d="M-6 4 Q0 7 6 4" fill="none"/></g>`;

/** Storyboard panel: "SIZE[-ANGLE]|caption|icon" → SVG (160×90) */
export function storyboardPanel(spec, { showLabel = true } = {}) {
  if (spec === '?' || !spec) return `<svg viewBox="0 0 160 90" class="sb sb-missing"><rect x="1" y="1" width="158" height="88" fill="#1b1214" stroke="#e8b04b" stroke-width="2" stroke-dasharray="6 5"/><text x="80" y="58" font-family="Bungee" font-size="34" fill="#e8b04b" text-anchor="middle">?</text></svg>`;
  const [rawSize, , ic] = String(spec).split('|');
  const [size, angle] = (rawSize || 'MS').toUpperCase().split('-');
  const id = nid('sb');
  let art = '';
  const horizon = angle === 'LOW' ? 74 : angle === 'HIGH' ? 30 : 56;
  const ground = `<path d="M0 ${horizon} H160" stroke="${INK}" stroke-width="1" opacity=".35"/>`;
  switch (size) {
    case 'ELS': case 'WS': case 'LS':
      art = `${ground}${person(64, horizon + 16, size === 'ELS' ? 0.5 : 0.8)}${icon(ic, 92, horizon - 26, 34)}`; break;
    case 'MS': case 'MCU':
      art = `${bust(ic === 'face' ? 80 : 58, 92, size === 'MCU' ? 1.45 : 1.15)}${ic === 'face' ? '' : icon(ic, 100, 34, 36)}`; break;
    case 'CU':
      art = ic === 'face' || !I[ic] ? bigHead(80, 58, 1.4) : `${bigHead(52, 62, 1.1)}${icon(ic, 102, 26, 42)}`; break;
    case 'ECU':
      art = `${icon(ic === 'face' ? 'eye' : ic, 40, 5, 80)}`; break;
    case 'INSERT':
      art = `${icon(ic, 46, 10, 68)}`; break;
    case 'POV':
      art = `${icon(ic, 50, 14, 60)}<rect x="0" y="0" width="160" height="90" fill="url(#${id}v)"/>`; break;
    case 'OTS':
      art = `${bust(100, 96, 1.15)}<g transform="translate(26 96)"><path d="M-30 0 Q-30 -40 6 -44 Q34 -44 40 0Z" fill="#3a2e30"/><circle cx="4" cy="-56" r="20" fill="#3a2e30"/></g>`; break;
    default:
      art = `${bust(60, 92, 1.1)}${icon(ic, 100, 30, 36)}`;
  }
  const tilt = angle === 'LOW' ? 'matrix(1 0 -0.12 1.06 6 -4)' : angle === 'HIGH' ? 'matrix(1 0 0.1 .94 -4 6)' : '';
  return `<svg viewBox="0 0 160 90" class="sb" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="${id}v" cx="50%" cy="50%" r="60%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".75"/></radialGradient>
    <pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V6" stroke="${INK}" stroke-width=".6" opacity=".14"/></pattern></defs>
    <rect width="160" height="90" fill="#f6eedb"/><rect width="160" height="90" fill="url(#${id}h)"/>
    <g ${tilt ? `transform="${tilt}"` : ''}>${art}</g>
    <rect x="1" y="1" width="158" height="88" fill="none" stroke="${INK}" stroke-width="2.4"/>
    ${showLabel ? `<rect x="4" y="4" width="${10 + (rawSize.length) * 6.4}" height="13" fill="${INK}"/><text x="8" y="14" font-family="Bungee" font-size="9" fill="#f6eedb">${esc(rawSize)}</text>` : ''}
  </svg>`;
}
export const panelCaption = (spec) => String(spec).split('|')[1] || '';

// ───────────────────────── film still for visual questions ─────────────────────────
const SUBJECT = {
  woman: { hair: '#2b1a12', coat: '#7a1f2a', long: true },
  man: { hair: '#1a1a1a', coat: '#2f3e52', long: false },
  kid: { hair: '#6b3a1a', coat: '#c78a1e', long: false },
};
export function shotStill(m) {
  const id = nid('st');
  const sub = SUBJECT[m.subject] || SUBJECT.woman;
  const low = m.light === 'low', sil = m.light === 'silhouette';
  const bgTop = sil ? '#ffd28a' : low ? '#0e0a10' : '#cfe0e8';
  const bgBot = sil ? '#e88a4a' : low ? '#1a1218' : '#f2e8d2';
  const skin = sil ? '#120c0c' : '#e9b48f';
  const coat = sil ? '#120c0c' : sub.coat;
  const hair = sil ? '#120c0c' : sub.hair;
  // scale & placement by shot size (figure is 200 units tall, feet at y=0)
  // [scale, x, feetY] chosen so the head lands where each shot size frames it
  const S = { ELS: [0.28, 160, 150], LS: [0.62, 160, 168], MS: [1.35, 160, 252], CU: [2.7, 160, 444], ECU: [6.2, 160, 905] }[m.size] || [1.35, 160, 252];
  let [sc, cx, feet] = S;
  let wrap = '';
  if (m.angle === 'low') wrap = 'matrix(1 0 0 1.08 0 -12)';
  if (m.angle === 'high') wrap = 'matrix(1 0 0 .9 0 14)';
  if (m.angle === 'dutch') wrap = 'rotate(-14 160 90)';
  const horizon = m.angle === 'low' ? 150 : m.angle === 'high' ? 40 : 108;
  const setting = {
    street: `<rect y="${horizon}" width="320" height="${180 - horizon}" fill="${low ? '#120e12' : '#8d8478'}"/><path d="M0 ${horizon} L320 ${horizon}" stroke="#0006"/>${[20, 70, 230, 280].map((x, i) => `<rect x="${x}" y="${horizon - 70 - i * 6}" width="34" height="${70 + i * 6}" fill="${low ? '#1d1720' : '#a39a8c'}"/><rect x="${x + 8}" y="${horizon - 56}" width="6" height="8" fill="${low ? '#e8b04b' : '#6a6a6a'}" opacity=".8"/>`).join('')}<path d="M300 ${horizon} V${horizon - 90} h8" stroke="#222" stroke-width="3" fill="none"/><circle cx="308" cy="${horizon - 88}" r="${low ? 9 : 4}" fill="${low ? '#ffd28a' : '#888'}" opacity=".9"/>`,
    corridor: `<path d="M0 0 L110 ${horizon - 40} L210 ${horizon - 40} L320 0 Z" fill="${low ? '#16111a' : '#d8cdb8'}"/><path d="M0 180 L110 ${horizon + 10} L210 ${horizon + 10} L320 180 Z" fill="${low ? '#0d0a0e' : '#9b8b74'}"/><rect x="110" y="${horizon - 40}" width="100" height="50" fill="${low ? '#2a1e10' : '#efe6d4'}"/><rect x="146" y="${horizon - 30}" width="28" height="40" fill="${low ? '#ffb347' : '#c9b89c'}" opacity=".85"/>`,
    room: `<rect y="${horizon}" width="320" height="${180 - horizon}" fill="${low ? '#120d0d' : '#a2765a'}"/><rect x="200" y="${horizon - 80}" width="60" height="50" fill="${low ? '#1a2440' : '#bcd8ea'}" stroke="#3b2a20" stroke-width="5"/><path d="M230 ${horizon - 80}v50M200 ${horizon - 55}h60" stroke="#3b2a20" stroke-width="3"/><rect x="40" y="${horizon - 40}" width="60" height="40" fill="${low ? '#1d1414' : '#6b4630'}"/>`,
  }[m.setting] || '';
  const figure = `<g transform="translate(${cx} ${feet}) scale(${sc})">
      <path d="M-26 -2 L-20 -92 Q0 -104 20 -92 L26 -2 Z" fill="${coat}"/>
      <path d="M-20 -92 L-34 -40 M20 -92 L34 -40" stroke="${coat}" stroke-width="12" stroke-linecap="round"/>
      <rect x="-7" y="-112" width="14" height="14" fill="${skin}"/>
      ${sub.long ? `<path d="M-22 -130 Q-24 -96 -14 -92 L14 -92 Q24 -96 22 -130 Z" fill="${hair}"/>` : ''}
      <ellipse cx="0" cy="-132" rx="19" ry="23" fill="${skin}"/>
      <path d="M-20 -136 Q-18 -160 0 -158 Q18 -160 20 -136 Q10 -148 -20 -136Z" fill="${hair}"/>
      ${sil ? '' : `<ellipse cx="-7" cy="-132" rx="2.4" ry="3" fill="#1a1010"/><ellipse cx="7" cy="-132" rx="2.4" ry="3" fill="#1a1010"/><path d="M-6 -118 Q0 -115 6 -118" stroke="#7a3a2a" stroke-width="2" fill="none"/>`}
      ${low && !sil ? `<path d="M0 -160 L26 -150 L26 0 L0 0 Z" fill="#000" opacity=".72"/>` : ''}
    </g>`;
  const birds = m.angle === 'birds';
  const birdsArt = `<rect width="320" height="180" fill="${low ? '#151015' : '#9a8f80'}"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 40} 0V180" stroke="#0003"/>`).join('')}${Array.from({ length: 5 }, (_, i) => `<path d="M0 ${i * 40}H320" stroke="#0003"/>`).join('')}
     <g transform="translate(160 92)"><ellipse rx="34" ry="20" fill="${coat}"/><ellipse cx="0" cy="0" rx="14" ry="14" fill="${hair}"/><path d="M-30 4 l-14 18 M30 4 l14 18" stroke="${coat}" stroke-width="9" stroke-linecap="round"/><ellipse cx="0" cy="34" rx="40" ry="10" fill="#0002"/></g>`;
  return `<svg viewBox="0 0 320 180" class="still" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bgTop}"/><stop offset="1" stop-color="${bgBot}"/></linearGradient>
    <radialGradient id="${id}vg" r="75%"><stop offset="55%" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="${low ? 0.85 : 0.45}"/></radialGradient>
    ${low && !sil ? `<radialGradient id="${id}key" cx="35%" cy="35%" r="45%"><stop offset="0" stop-color="#ffcf8a" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>` : ''}
    <clipPath id="${id}c"><rect width="320" height="180"/></clipPath></defs>
    <g clip-path="url(#${id}c)">
      ${birds ? birdsArt : `<g transform="${wrap}"><rect x="-40" y="-40" width="400" height="260" fill="url(#${id}bg)"/>${setting}${figure}</g>`}
      ${low && !sil ? `<rect width="320" height="180" fill="url(#${id}key)"/>` : ''}
      <rect width="320" height="180" fill="url(#${id}vg)"/>
    </g>
    <rect x="0" y="0" width="320" height="16" fill="#000"/><rect x="0" y="164" width="320" height="16" fill="#000"/>
  </svg>`;
}

// ───────────────────────── continuity sets ─────────────────────────
const SETS = {
  diner: { wall: '#7d2a2e', wall2: '#6a2226', floor: 'checker', trim: '#e8d6b0' },
  office: { wall: '#4d5c6b', wall2: '#435260', floor: '#5a4632', trim: '#c9c2b0' },
  parlour: { wall: '#2f5a45', wall2: '#2a503e', floor: '#6b4428', trim: '#d8b878' },
  kitchen: { wall: '#d8b55a', wall2: '#cfaa4e', floor: 'tile', trim: '#f4ecd8' },
};
function prop(p) {
  if (p.hidden) return '';
  const c = p.color;
  const s = p.scale || 1;
  const f = p.flip ? -1 : 1;
  const o = `stroke="${INK}" stroke-width=".7"`;
  const g = (inner) => `<g transform="translate(${p.x} ${p.y}) scale(${f * s} ${s})">${inner}</g>`;
  switch (p.kind) {
    case 'painting': return g(`<rect x="-9" y="-7" width="18" height="14" fill="#c9a24a" ${o}/><rect x="-7" y="-5" width="14" height="10" fill="${c}"/><path d="M-7 3 L-2 -1 L2 2 L5 -2 L7 0 L7 5 L-7 5Z" fill="#0004"/>`);
    case 'clock': return g(`<circle r="7" fill="#f4ecd8" stroke="${c}" stroke-width="2"/><path d="M0 0 V-4.5 M0 0 L3 1.5" stroke="${INK}" stroke-width=".9"/>`);
    case 'window': return g(`<rect x="-9" y="-9" width="18" height="18" fill="#2c3e60" stroke="${c}" stroke-width="2"/><path d="M0 -9 V9 M-9 0 H9" stroke="${c}" stroke-width="1.4"/><circle cx="4" cy="-4" r="2" fill="#f4ecd8" opacity=".8"/>`);
    case 'poster': return g(`<rect x="-6" y="-9" width="12" height="18" fill="${c}" ${o}/><rect x="-4" y="-6" width="8" height="4" fill="#f4ecd8" opacity=".85"/><path d="M-4 1 h8 M-4 3.5 h6" stroke="#f4ecd8" stroke-width=".9"/>`);
    case 'mirror': return g(`<ellipse rx="6.5" ry="8.5" fill="#bcd2dc" stroke="${c}" stroke-width="2"/><path d="M-2 -5 l3 -1" stroke="#fff" stroke-width="1"/>`);
    case 'cup': return g(`<path d="M-3.5 0 L-4 -7 H4 L3.5 0 Z" fill="${c}" ${o}/><path d="M4 -5.5 q3 1 0 4" fill="none" stroke="${c}" stroke-width="1.2"/>`);
    case 'bottle': return g(`<path d="M-2.5 0 V-8 Q-2.5 -10 -1 -11 V-14 H1 V-11 Q2.5 -10 2.5 -8 V0 Z" fill="${c}" ${o}/><rect x="-2.5" y="-7" width="5" height="3" fill="#f4ecd8" opacity=".8"/>`);
    case 'books': return g(`<rect x="-6" y="-9" width="3.5" height="9" fill="${c}" ${o}/><rect x="-2.4" y="-8" width="3.5" height="8" fill="#e8d6b0" ${o}/><rect x="1.2" y="-10" width="3.5" height="10" fill="#3a5a7a" ${o} transform="rotate(8 3 0)"/>`);
    case 'phone': return g(`<rect x="-5" y="-4" width="10" height="4" rx="1" fill="${c}" ${o}/><path d="M-5 -5 q5 -4 10 0" fill="none" stroke="${c}" stroke-width="2"/>`);
    case 'vase': return g(`<path d="M-2.5 0 Q-5 -4 -2 -8 L-2 -10 H2 L2 -8 Q5 -4 2.5 0Z" fill="${c}" ${o}/><path d="M0 -10 V-14 M0 -12 L-2.5 -15 M0 -12 L2.5 -15" stroke="#3f9b5a" stroke-width=".9"/><circle cx="-2.5" cy="-15.5" r="1.3" fill="#e86a8c"/><circle cx="2.5" cy="-15.5" r="1.3" fill="#e2b33c"/>`);
    case 'candle': return g(`<rect x="-1.6" y="-8" width="3.2" height="8" fill="${c}" ${o}/><path d="M0 -8 q-1.6 -2.4 0 -4.2 q1.6 1.8 0 4.2" fill="#ffcf5a"/><rect x="-4" y="-1" width="8" height="1.2" fill="#c9a24a"/>`);
    case 'radio': return g(`<rect x="-6" y="-7" width="12" height="7" rx="1.5" fill="${c}" ${o}/><circle cx="-2.5" cy="-3.5" r="2" fill="#2a2326"/><rect x="1.5" y="-5" width="3" height="3" fill="#f4ecd8"/><path d="M4 -7 L6 -12" stroke="${INK}" stroke-width=".7"/>`);
    case 'apple': return g(`<circle cx="0" cy="-3.2" r="3.4" fill="${c}" ${o}/><path d="M0 -6.5 L0.6 -8.4" stroke="#5a3a20" stroke-width=".9"/><path d="M0.6 -8 q2 -1 2.6 0.6" fill="#3f9b5a"/>`);
    case 'trophy': return g(`<path d="M-3.5 -10 H3.5 Q3.5 -5 0 -4 Q-3.5 -5 -3.5 -10Z" fill="${c}" ${o}/><rect x="-0.8" y="-4" width="1.6" height="2.4" fill="${c}"/><rect x="-3" y="-1.6" width="6" height="1.6" fill="#5a3a20"/>`);
    case 'plant': return g(`<path d="M-4.5 0 L-3.5 -7 H3.5 L4.5 0Z" fill="${c}" ${o}/><path d="M0 -7 Q-6 -14 -7 -20 M0 -7 Q1 -16 0 -23 M0 -7 Q6 -13 8 -18" stroke="#3f9b5a" stroke-width="2.2" fill="none" stroke-linecap="round"/>`);
    case 'lamp': return g(`<path d="M-4 0 H4 M0 0 V-20" stroke="${INK}" stroke-width="1.2"/><path d="M-6 -20 L-4 -28 H4 L6 -20Z" fill="${c}" ${o}/><path d="M-6 -20 L-12 0 L12 0 L6 -20Z" fill="#ffe7a8" opacity=".12"/>`);
    case 'hatstand': return g(`<path d="M0 0 V-26 M-5 0 H5 M0 -24 L-5 -28 M0 -24 L5 -28" stroke="#5a3a20" stroke-width="1.6"/><path d="M-6 -27 q6 -6 12 0 z" fill="${c}"/><rect x="-7" y="-27" width="14" height="1.5" fill="${c}"/>`);
    case 'umbrella': return g(`<path d="M-2 0 L-1 -22" stroke="${INK}" stroke-width="1"/><path d="M-1 -22 L-4 -8 L2 -8 Z" fill="${c}" ${o}/><path d="M-2 0 q-2 0 -2 -2" fill="none" stroke="${INK}" stroke-width="1"/>`);
    default: return '';
  }
}
function actor(a) {
  const f = a.facing === 'left' ? -1 : 1;
  return `<g transform="translate(${a.x} 82) scale(${f} 1)">
    <path d="M-5 0 L-4 -14 M5 0 L4 -14" stroke="#2a2326" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M-7 -14 L-6 -30 Q0 -33 6 -30 L7 -14 Z" fill="#3a4a62" stroke="${INK}" stroke-width=".7"/>
    <path d="M-6 -29 Q0 -26 6 -29 L6 -26 Q0 -23 -6 -26Z" fill="${a.scarf}" stroke="${INK}" stroke-width=".5"/>
    <path d="M2 -26 L3 -19" stroke="${a.scarf}" stroke-width="2.6"/>
    <path d="M6 -28 Q11 -24 10 -18" stroke="#3a4a62" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    ${a.cup ? `<path d="M8 -20 L8.5 -15 H13 L13.5 -20Z" fill="#f4ecd8" stroke="${INK}" stroke-width=".5"/>` : ''}
    <circle cx="0" cy="-36" r="6" fill="#e9b48f" stroke="${INK}" stroke-width=".6"/>
    <circle cx="3" cy="-37" r=".9" fill="${INK}"/><path d="M5.5 -35 l1.2 .8" stroke="${INK}" stroke-width=".6"/>
    ${a.hat ? '<path d="M-7.5 -40 H7.5 M-5 -40 L-4 -46 H4 L5 -40" fill="#2a2326" stroke="#2a2326" stroke-width="1.6"/>' : '<path d="M-6 -38 Q-5 -44 0 -43 Q5 -44 6 -38 Q2 -41 -6 -38Z" fill="#3a2418"/>'}
  </g>`;
}
export function continuityFrame(take, { label = '' } = {}) {
  const set = SETS[take.set] || SETS.parlour;
  const id = nid('cf');
  const floor = set.floor === 'checker'
    ? `<pattern id="${id}fl" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#e8dcc4"/><rect width="4" height="4" fill="#2a2326"/><rect x="4" y="4" width="4" height="4" fill="#2a2326"/></pattern>`
    : set.floor === 'tile' ? `<pattern id="${id}fl" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#cfc6b4"/><path d="M0 0H10V10" fill="none" stroke="#a69c88" stroke-width=".6"/></pattern>` : '';
  const floorFill = floor ? `url(#${id}fl)` : set.floor;
  return `<svg viewBox="0 0 160 90" class="cframe" xmlns="http://www.w3.org/2000/svg">
    <defs>${floor}<pattern id="${id}wp" width="10" height="90" patternUnits="userSpaceOnUse"><rect width="10" height="90" fill="${set.wall}"/><rect width="5" height="90" fill="${set.wall2}"/></pattern>
    <radialGradient id="${id}v" r="80%"><stop offset="60%" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".5"/></radialGradient></defs>
    <rect width="160" height="72" fill="url(#${id}wp)"/>
    <rect y="70" width="160" height="20" fill="${floorFill}"/><rect y="68" width="160" height="3" fill="${set.trim}"/>
    <rect x="94" y="37" width="52" height="2.4" fill="#5a3a20"/><path d="M98 39.4 l2 4 M140 39.4 l-2 4" stroke="#5a3a20" stroke-width="1.2"/>
    <rect x="14" y="57" width="52" height="3" fill="#6b4428" stroke="${INK}" stroke-width=".5"/><path d="M18 60 V82 M62 60 V82" stroke="#6b4428" stroke-width="2.4"/>
    ${take.props.filter((p) => p.size === 'wall').map(prop).join('')}
    ${take.props.filter((p) => p.size !== 'wall').map(prop).join('')}
    ${actor(take.actor)}
    <rect width="160" height="90" fill="url(#${id}v)"/>
    ${label ? `<rect x="3" y="3" width="${label.length * 5.4 + 8}" height="10" fill="#000a"/><text x="7" y="11" font-family="Bungee" font-size="7" fill="#f3e6c8">${esc(label)}</text>` : ''}
  </svg>`;
}

// ───────────────────────── focus pull ─────────────────────────
const FOCUS_BG = {
  study: '<rect width="160" height="90" fill="#2a1c18"/><rect x="0" y="62" width="160" height="28" fill="#3a2418"/><rect x="118" y="10" width="30" height="56" fill="#100a0a" stroke="#5a3a20" stroke-width="2"/><rect x="10" y="12" width="40" height="30" fill="#4a2e22"/>',
  cafe: '<rect width="160" height="90" fill="#3a2a22"/><rect x="110" y="8" width="46" height="46" fill="#7aa0b8"/><path d="M133 8v46M110 31h46" stroke="#3a2a22" stroke-width="2"/><rect y="66" width="160" height="24" fill="#6b4428"/>',
  garden: '<rect width="160" height="90" fill="#9cc0c8"/><rect y="58" width="160" height="32" fill="#4a7a3a"/><circle cx="20" cy="56" r="14" fill="#3f6a32"/><circle cx="60" cy="52" r="10" fill="#3f6a32"/>',
  station: '<rect width="160" height="90" fill="#5a5450"/><rect y="64" width="160" height="26" fill="#8a8078"/><path d="M0 64h160" stroke="#e8b04b" stroke-width="2"/><rect x="0" y="10" width="160" height="6" fill="#2a2628"/>',
};
function focusSubject(s) {
  const t = `translate(${s.x} ${s.y}) scale(${s.scale})`;
  switch (s.kind) {
    case 'candle': return `<g transform="${t}"><rect x="-4" y="-16" width="8" height="16" fill="#f4ecd8"/><path d="M0 -16 q-4 -6 0 -11 q4 5 0 11" fill="#ffcf5a"/><ellipse cx="0" cy="-20" rx="9" ry="9" fill="#ffcf5a" opacity=".25"/><rect x="-9" y="0" width="18" height="3" fill="#c9a24a"/></g>`;
    case 'person': return `<g transform="${t}"><path d="M-14 30 L-12 -2 Q0 -8 12 -2 L14 30Z" fill="#7a1f2a"/><circle cx="0" cy="-14" r="10" fill="#e9b48f"/><path d="M-10 -16 Q-8 -28 0 -26 Q8 -28 10 -16 Q4 -22 -10 -16" fill="#2b1a12"/><circle cx="-3.5" cy="-14" r="1.3" fill="#1a1010"/><circle cx="3.5" cy="-14" r="1.3" fill="#1a1010"/></g>`;
    case 'silhouette': return `<g transform="${t}"><path d="M-14 40 L-12 0 Q0 -6 12 0 L14 40Z" fill="#0b0708"/><circle cx="0" cy="-12" r="10" fill="#0b0708"/><path d="M-14 -18 H14 M-9 -18 L-7 -28 H7 L9 -18" stroke="#0b0708" stroke-width="3" fill="#0b0708"/></g>`;
    case 'phone': return `<g transform="${t}"><rect x="-12" y="-6" width="24" height="7" rx="2" fill="#1d1d24"/><rect x="-10" y="-5" width="20" height="5" rx="1" fill="#6ad1ff"/><text x="0" y="-1.5" font-size="3" font-family="Barlow" font-weight="700" text-anchor="middle" fill="#1d1d24">1 NEW MSG</text></g>`;
    case 'rose': return `<g transform="${t}"><path d="M0 0 V-16" stroke="#3f9b5a" stroke-width="2"/><circle cx="0" cy="-20" r="6" fill="#c8402f"/><path d="M-3 -21 q3 -3 6 0" stroke="#7a1f2a" fill="none"/><path d="M0 -8 q-6 -2 -7 -6" stroke="#3f9b5a" stroke-width="2" fill="none"/></g>`;
    case 'house': return `<g transform="${t}"><rect x="-18" y="-20" width="36" height="24" fill="#d8c8a8"/><path d="M-22 -20 L0 -36 L22 -20Z" fill="#7a2a2a"/><rect x="-10" y="-14" width="7" height="7" fill="#ffcf5a"/><rect x="4" y="-14" width="7" height="7" fill="#2c3e60"/></g>`;
    case 'ticket': return `<g transform="${t}"><rect x="-12" y="-6" width="24" height="9" fill="#e8b04b"/><path d="M5 -6 v9" stroke="#8a6324" stroke-dasharray="1.5 1.5"/><text x="-3" y="0.5" font-size="3.4" font-family="Bungee" text-anchor="middle" fill="#3a2418">ONE WAY</text></g>`;
    case 'clock': return `<g transform="${t}"><circle r="12" fill="#f4ecd8" stroke="#2a2628" stroke-width="3"/><path d="M0 0V-8M0 0L6 3" stroke="#2a2628" stroke-width="2"/></g>`;
    default: return '';
  }
}
/** focus: 0..100 ring position; subjects need .depth */
export function focusScene(view, focus = 50, { blurScale = 0.11 } = {}) {
  const id = nid('fp');
  const defs = view.subjects.map((s) => `<filter id="${id}-${s.id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur class="fblur" data-depth="${s.depth ?? 50}" stdDeviation="${s.depth == null ? 0 : (Math.abs(focus - s.depth) * blurScale).toFixed(2)}"/></filter>`).join('');
  const bgBlur = (Math.abs(focus - 100) * blurScale * 0.8).toFixed(2);
  const ordered = view.subjects.slice().sort((a, b) => (b.depth ?? b.scale) - (a.depth ?? a.scale) || a.scale - b.scale);
  return `<svg viewBox="0 0 160 90" class="focus-scene" data-blurscale="${blurScale}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}<filter id="${id}-bg"><feGaussianBlur class="fblur" data-depth="100" stdDeviation="${bgBlur}"/></filter></defs>
    <g filter="url(#${id}-bg)">${FOCUS_BG[view.set] || ''}</g>
    ${ordered.map((s) => `<g filter="url(#${id}-${s.id})" data-subject="${s.id}">${focusSubject(s)}</g>`).join('')}
  </svg>`;
}
/** Update blur in place (smooth 60fps slider). */
export function setFocus(svg, focus) {
  const k = Number(svg.dataset.blurscale) || 0.11;
  for (const fe of svg.querySelectorAll('.fblur')) {
    const d = Number(fe.dataset.depth);
    fe.setAttribute('stdDeviation', (Math.abs(focus - d) * k * (d === 100 ? 0.8 : 1)).toFixed(2));
  }
}

// ───────────────────────── genre posters ─────────────────────────
const POSTER = {
  dust: ['#f0c27a', '#b0512a', '#3a1a10'], blood: ['#1a0608', '#a3141c', '#f3e6c8'], night: ['#0b1020', '#2c3e70', '#e8b04b'],
  noir: ['#0a0a0a', '#3a3a3a', '#e8e0d0'], doc: ['#e8e2d0', '#5a6a70', '#14181a'], neon: ['#140726', '#ff3fa4', '#38e6ff'], art: ['#e9dfc9', '#2a4a5a', '#c8402f'],
};
export function posterSVG(p) {
  const [a, b, c] = POSTER[p.palette] || POSTER.dust;
  const id = nid('po');
  const words = String(p.title || '').split(' ');
  const lines = [];
  for (const w of words) { if (lines.length && (lines[lines.length - 1] + ' ' + w).length <= 11) lines[lines.length - 1] += ' ' + w; else lines.push(w); }
  return `<svg viewBox="0 0 200 300" class="poster" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <filter id="${id}r"><feTurbulence baseFrequency=".8" numOctaves="2" result="n"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .18"/></feComponentTransfer><feComposite in2="SourceGraphic" operator="in"/></filter></defs>
    <rect width="200" height="300" fill="url(#${id}g)"/>
    <circle cx="100" cy="120" r="70" fill="${c}" opacity=".18"/>
    <path d="M0 210 L40 150 L70 190 L110 120 L150 180 L200 140 L200 300 L0 300Z" fill="${c}" opacity=".85"/>
    <g transform="translate(100 178)"><path d="M-14 40 L-12 0 Q0 -6 12 0 L14 40Z" fill="${INK}"/><circle cx="0" cy="-12" r="10" fill="${INK}"/></g>
    ${lines.map((l, i) => `<text x="100" y="${46 + i * 30}" font-family="Bungee" font-size="${l.length > 9 ? 20 : 25}" text-anchor="middle" fill="${c}" stroke="${INK}" stroke-width="1.2" paint-order="stroke">${esc(l)}</text>`).join('')}
    <text x="100" y="268" font-family="Special Elite" font-size="9.5" text-anchor="middle" fill="${a}">${esc(p.tagline || '')}</text>
    <text x="100" y="288" font-family="Barlow Condensed" font-weight="700" font-size="7" letter-spacing="1" text-anchor="middle" fill="${a}" opacity=".7">A PROJECTIONIST PICTURE · NOW SHOWING</text>
    <rect width="200" height="300" filter="url(#${id}r)"/>
  </svg>`;
}

// ───────────────────────── screenplay page ─────────────────────────
export function screenplayHTML(media) {
  const lines = media?.lines || [];
  return `<div class="screenplay">${lines.map((l, i) => {
    if (!l.line) return `<p class="sp-slug">${esc(l.who)}</p>`;
    return `<div class="sp-block${i === media.highlight ? ' sp-flag' : ''}"><p class="sp-who">${esc(l.who)}</p><p class="sp-line">${esc(l.line)}</p></div>`;
  }).join('')}</div>`;
}
