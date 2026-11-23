// FINAL CUT — the five connected sets of the Paramount Palace (1920×1080 each).
import { posterSVG } from '/shared/scenes.js';

const bulbs = (x1, x2, y, n, cls = 'bulb') => Array.from({ length: n }, (_, i) => `<circle class="${cls}" style="--i:${i}" cx="${x1 + ((x2 - x1) * i) / (n - 1)}" cy="${y}" r="7"/>`).join('');

export const ENVS = {
  lobby: () => `
  <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
    <defs>
      <pattern id="deco" width="120" height="120" patternUnits="userSpaceOnUse">
        <rect width="120" height="120" fill="#4a0c14"/>
        <path d="M60 120 A60 60 0 0 1 0 60 M60 120 A60 60 0 0 0 120 60 M60 120 A40 40 0 0 1 20 80 M60 120 A40 40 0 0 0 100 80 M60 120 L60 70" stroke="#6e1a22" stroke-width="3" fill="none"/>
        <path d="M0 0 A60 60 0 0 0 60 60 A60 60 0 0 0 120 0" stroke="#5e141c" stroke-width="3" fill="none"/>
      </pattern>
      <pattern id="carpet" width="80" height="80" patternUnits="userSpaceOnUse" patternTransform="scale(1 .5) rotate(45)">
        <rect width="80" height="80" fill="#5c0e16"/><circle cx="40" cy="40" r="14" fill="none" stroke="#c9922f" stroke-width="3"/><circle cx="0" cy="0" r="8" fill="#2c0408"/><circle cx="80" cy="80" r="8" fill="#2c0408"/>
      </pattern>
      <linearGradient id="floorShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".75"/><stop offset=".6" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
      <radialGradient id="lobbyLight" cx="50%" cy="12%" r="70%"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".5" stop-color="#c98f2c"/><stop offset="1" stop-color="#6a4512"/></linearGradient>
    </defs>
    <rect width="1920" height="700" fill="url(#deco)"/>
    <rect y="640" width="1920" height="440" fill="url(#carpet)"/>
    <rect y="640" width="1920" height="440" fill="url(#floorShade)"/>
    <rect y="628" width="1920" height="16" fill="url(#gold)"/>
    <!-- columns -->
    ${[60, 520, 1340, 1800].map((x) => `<rect x="${x}" y="0" width="60" height="630" fill="#2c060b"/><rect x="${x + 8}" y="0" width="44" height="630" fill="url(#gold)" opacity=".55"/><rect x="${x - 10}" y="600" width="80" height="30" fill="url(#gold)"/>`).join('')}
    <!-- marquee -->
    <g transform="translate(560 40)">
      <rect width="800" height="250" rx="12" fill="#1a0508" stroke="url(#gold)" stroke-width="10"/>
      <g class="marquee-bulbs">${bulbs(24, 776, 22, 30)}${bulbs(24, 776, 228, 30)}</g>
      <text x="400" y="118" text-anchor="middle" font-family="Bungee Shade" font-size="92" fill="#ffd98a">FINAL CUT</text>
      <text x="400" y="178" text-anchor="middle" font-family="Bungee" font-size="30" fill="#f3e6c8" letter-spacing="6">THE LAST SCREENING</text>
      <text x="400" y="210" text-anchor="middle" font-family="Barlow Condensed" font-weight="700" font-size="22" fill="#e8b04b" letter-spacing="10">TONIGHT ONLY · NO REFUNDS · NO EXIT</text>
    </g>
    <!-- poster cases -->
    ${[[130, 'THE THING IN REEL 7', 'Some footage should stay lost.', 'night'], [1555, 'ATTACK OF THE 50FT USHER', 'Please remain seated. Forever.', 'blood']].map(([x, t, tag, pal]) => `
      <g transform="translate(${x} 170)"><rect x="-16" y="-16" width="268" height="392" fill="#1a0508" stroke="url(#gold)" stroke-width="8"/>
      <g transform="scale(1.18)">${posterSVG({ title: t, tagline: tag, palette: pal }).replace('<svg ', '<svg width="200" height="300" ')}</g>
      <rect x="-16" y="-16" width="268" height="392" fill="url(#lobbyLight)" opacity=".5"/></g>`).join('')}
    <!-- velvet ropes -->
    ${[[440, 760], [1480, 760]].map(([x, y]) => `<g><rect x="${x - 6}" y="${y}" width="12" height="110" fill="url(#gold)"/><circle cx="${x}" cy="${y}" r="14" fill="url(#gold)"/><ellipse cx="${x}" cy="${y + 112}" rx="34" ry="10" fill="url(#gold)"/></g>`).join('')}
    <rect width="1920" height="1080" fill="url(#lobbyLight)"/>
  </svg>`,

  auditorium: () => `
  <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="curtain" x1="0" y1="0" x2="1" y2="0">
        ${Array.from({ length: 12 }, (_, i) => `<stop offset="${i / 11}" stop-color="${i % 2 ? '#3a070d' : '#8c1c27'}"/>`).join('')}
      </linearGradient>
      <linearGradient id="curtainShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>
      <linearGradient id="gold2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".5" stop-color="#c98f2c"/><stop offset="1" stop-color="#5a3a0e"/></linearGradient>
      <radialGradient id="screenGlow" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#fff3d6" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="seat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a1520"/><stop offset="1" stop-color="#2a0509"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="#0d0405"/>
    <rect width="1920" height="1080" fill="url(#screenGlow)"/>
    <!-- proscenium arch -->
    <path d="M150 1080 V140 Q150 40 260 40 H1660 Q1770 40 1770 140 V1080" fill="none" stroke="url(#gold2)" stroke-width="22"/>
    <path d="M190 1080 V160 Q190 80 280 80 H1640 Q1730 80 1730 160 V1080" fill="none" stroke="#6a4512" stroke-width="6"/>
    <!-- screen frame (screen content is an HTML layer on top) -->
    <rect x="300" y="110" width="1320" height="660" fill="#0a0708"/>
    <!-- curtains -->
    <g class="curtain curtain-l"><path d="M196 86 H470 Q430 400 460 780 Q300 760 196 790Z" fill="url(#curtain)"/><path d="M196 86 H470 Q430 400 460 780 Q300 760 196 790Z" fill="url(#curtainShade)"/></g>
    <g class="curtain curtain-r"><path d="M1724 86 H1450 Q1490 400 1460 780 Q1620 760 1724 790Z" fill="url(#curtain)"/><path d="M1724 86 H1450 Q1490 400 1460 780 Q1620 760 1724 790Z" fill="url(#curtainShade)"/></g>
    <path d="M196 86 H1724 V150 Q1660 190 1600 150 Q1540 190 1480 150 Q1420 190 1360 150 Q1300 190 1240 150 Q1180 190 1120 150 Q1060 190 1000 150 Q940 190 880 150 Q820 190 760 150 Q700 190 640 150 Q580 190 520 150 Q460 190 400 150 Q340 190 280 150 Q240 180 196 150Z" fill="url(#curtain)"/>
    <path d="M196 86 H1724 V100 H196Z" fill="url(#gold2)"/>
    <!-- stage lip -->
    <rect x="160" y="800" width="1600" height="30" fill="#2a1408"/><rect x="160" y="800" width="1600" height="6" fill="url(#gold2)"/>
    <!-- seat rows (avatars sit in front) -->
    ${[0, 1].map((row) => `<g transform="translate(0 ${930 + row * 90})">${Array.from({ length: 22 }, (_, i) => `<path d="M${i * 90 - 10 + row * 45} 0 q0 -40 40 -40 q40 0 40 40 v60 h-80z" fill="url(#seat)" stroke="#120204" stroke-width="3"/>`).join('')}</g>`).join('')}
    <!-- projector beam -->
    <g class="beam"><path d="M960 -40 L300 110 L1620 110 Z" fill="#fff6d8" opacity=".05"/></g>
  </svg>`,

  booth: () => `
  <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
    <defs>
      <pattern id="brick" width="120" height="60" patternUnits="userSpaceOnUse"><rect width="120" height="60" fill="#3a1c16"/><path d="M0 30H120M60 0V30M0 30V60M120 30V60" stroke="#24100c" stroke-width="5"/></pattern>
      <radialGradient id="bulbGlow" cx="50%" cy="20%" r="60%"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a5f66"/><stop offset="1" stop-color="#22252a"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="url(#brick)"/>
    <rect y="860" width="1920" height="220" fill="#1a0f0c"/><rect y="856" width="1920" height="8" fill="#5a3a20"/>
    <!-- porthole to auditorium -->
    <g transform="translate(1640 300)"><circle r="150" fill="#120a0a" stroke="#8a6324" stroke-width="22"/><circle r="128" fill="#2a2010" class="porthole-glow"/><path d="M-80 60 L80 -60" stroke="#fff" stroke-width="8" opacity=".08"/></g>
    <!-- shelves of film cans -->
    ${[220, 400].map((y) => `<rect x="60" y="${y}" width="340" height="14" fill="#5a3a20"/>${Array.from({ length: 4 }, (_, i) => `<g transform="translate(${90 + i * 80} ${y - 22})"><ellipse rx="34" ry="10" fill="#8a8f96"/><rect x="-34" y="-12" width="68" height="12" fill="#6a6f76"/><ellipse cy="-12" rx="34" ry="10" fill="#aab0b8"/></g>`).join('')}`).join('')}
    <!-- the big projector -->
    <g transform="translate(380 520)">
      <rect x="-40" y="120" width="380" height="240" fill="url(#metal)" stroke="#111" stroke-width="6"/>
      <rect x="320" y="190" width="120" height="70" fill="#2a2d33" stroke="#111" stroke-width="6"/>
      <circle cx="460" cy="225" r="40" fill="#111"/><circle cx="460" cy="225" r="26" fill="#ffe9b0" class="lens"/>
      <g class="spin" style="transform-origin:60px 40px"><circle cx="60" cy="40" r="120" fill="#22252a" stroke="#888" stroke-width="8"/>${[0, 72, 144, 216, 288].map((a) => `<circle cx="${60 + Math.cos((a * Math.PI) / 180) * 70}" cy="${40 + Math.sin((a * Math.PI) / 180) * 70}" r="26" fill="#0d0e10"/>`).join('')}<circle cx="60" cy="40" r="16" fill="#888"/></g>
      <g class="spin rev" style="transform-origin:240px 40px"><circle cx="240" cy="40" r="90" fill="#22252a" stroke="#888" stroke-width="8"/>${[0, 72, 144, 216, 288].map((a) => `<circle cx="${240 + Math.cos((a * Math.PI) / 180) * 52}" cy="${40 + Math.sin((a * Math.PI) / 180) * 52}" r="18" fill="#0d0e10"/>`).join('')}<circle cx="240" cy="40" r="12" fill="#888"/></g>
      <path d="M60 160 L120 240 L240 200 L300 130" stroke="#3a2a1a" stroke-width="8" fill="none"/>
    </g>
    <!-- hanging bulb -->
    <g class="swing" style="transform-origin:960px 0"><path d="M960 0 V180" stroke="#111" stroke-width="4"/><circle cx="960" cy="200" r="26" fill="#ffe9b0"/></g>
    <rect width="1920" height="1080" fill="url(#bulbGlow)"/>
  </svg>`,

  editing: () => `
  <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="wallE" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3a36"/><stop offset="1" stop-color="#16201d"/></linearGradient>
      <radialGradient id="lamp" cx="50%" cy="0%" r="80%"><stop offset="0" stop-color="#e6ffef" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <pattern id="cork" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#9a6a3a"/><circle cx="4" cy="4" r="1.6" fill="#7a4e26"/><circle cx="10" cy="9" r="1.2" fill="#b4824e"/></pattern>
    </defs>
    <rect width="1920" height="1080" fill="url(#wallE)"/>
    <rect y="900" width="1920" height="180" fill="#0d1210"/>
    <!-- film bins with hanging strips -->
    ${[40, 1700].map((x) => `<g transform="translate(${x} 120)"><rect x="0" y="0" width="180" height="16" fill="#8a8f96"/>${Array.from({ length: 7 }, (_, i) => `<g class="sway" style="--d:${i * 0.3}s; transform-origin:${12 + i * 24}px 16px"><rect x="${4 + i * 24}" y="16" width="16" height="${380 + (i % 3) * 120}" fill="#2a2016" opacity=".9"/>${Array.from({ length: 22 }, (_, k) => `<rect x="${6 + i * 24}" y="${24 + k * 22}" width="3" height="5" fill="#d9c9a3" opacity=".6"/><rect x="${15 + i * 24}" y="${24 + k * 22}" width="3" height="5" fill="#d9c9a3" opacity=".6"/>`).join('')}</g>`).join('')}<path d="M0 740 h180 l-20 160 h-140z" fill="#3a3f46"/></g>`).join('')}
    <!-- corkboard -->
    <rect x="300" y="40" width="1320" height="110" fill="url(#cork)" stroke="#5a3a20" stroke-width="10"/>
    ${Array.from({ length: 9 }, (_, i) => `<g transform="translate(${340 + i * 140} 58) rotate(${(i % 3) - 1}.5)"><rect width="110" height="72" fill="#f6eedb"/><path d="M14 54 l20 -22 l14 12 l18 -24 l26 34" stroke="#333" stroke-width="3" fill="none"/><circle cx="55" cy="4" r="5" fill="#c8402f"/></g>`).join('')}
    <rect width="1920" height="1080" fill="url(#lamp)"/>
  </svg>`,

  corridor: () => `
  <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="cWall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a0b12"/><stop offset=".5" stop-color="#150407"/><stop offset="1" stop-color="#3a0b12"/></linearGradient>
      <radialGradient id="exitGlow" cx="50%" cy="38%" r="22%"><stop offset="0" stop-color="#58ff9a" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="runner" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a0408"/><stop offset="1" stop-color="#7a1520"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="#0a0304"/>
    <path d="M0 0 L860 330 L860 560 L0 1080Z" fill="url(#cWall)"/>
    <path d="M1920 0 L1060 330 L1060 560 L1920 1080Z" fill="url(#cWall)"/>
    <path d="M0 0 L860 330 L1060 330 L1920 0Z" fill="#120406"/>
    <path d="M0 1080 L860 560 L1060 560 L1920 1080Z" fill="#1a0609"/>
    <path d="M380 1080 L920 560 L1000 560 L1540 1080Z" fill="url(#runner)"/>
    <!-- doors and sconces down the hall -->
    ${[0.18, 0.38, 0.56, 0.7].map((k, i) => { const xl = 860 * k, yt = 330 * k + 40 * (1 - k), h = 700 * (1 - k * 0.8); return `<rect x="${xl}" y="${yt + 120 * (1 - k)}" width="${110 * (1 - k * 0.7)}" height="${h * 0.55}" fill="#1a0507" stroke="#5a3a20" stroke-width="${6 * (1 - k)}"/><rect x="${1920 - xl - 110 * (1 - k * 0.7)}" y="${yt + 120 * (1 - k)}" width="${110 * (1 - k * 0.7)}" height="${h * 0.55}" fill="#1a0507" stroke="#5a3a20" stroke-width="${6 * (1 - k)}"/><circle class="sconce" style="--i:${i}" cx="${xl + 160 * (1 - k)}" cy="${yt + 60}" r="${16 * (1 - k * 0.7)}" fill="#ffcf7a"/><circle class="sconce" style="--i:${i + 2}" cx="${1920 - xl - 160 * (1 - k)}" cy="${yt + 60}" r="${16 * (1 - k * 0.7)}" fill="#ffcf7a"/>`; }).join('')}
    <!-- the exit -->
    <rect x="880" y="360" width="160" height="200" fill="#020101"/>
    <rect class="exit-door" x="880" y="360" width="160" height="200" fill="#e9f7ff" opacity="0"/>
    <g class="exit-sign"><rect x="900" y="300" width="120" height="44" rx="4" fill="#0c2a16" stroke="#58ff9a" stroke-width="3"/><text x="960" y="333" text-anchor="middle" font-family="Bungee" font-size="28" fill="#58ff9a">EXIT</text></g>
    <rect width="1920" height="1080" fill="url(#exitGlow)"/>
  </svg>`,
};

/** The Projectionist — the host. Original character; speaks from a porthole. */
export const PROJECTIONIST = `
<svg viewBox="0 0 200 200" class="projectionist">
  <defs>
    <radialGradient id="pjBg" cx="50%" cy="30%" r="70%"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".55"/><stop offset=".55" stop-color="#3a1a0c"/><stop offset="1" stop-color="#0d0605"/></radialGradient>
    <radialGradient id="pjLens" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffe7a8"/><stop offset="1" stop-color="#c98f2c"/></radialGradient>
    <clipPath id="pjClip"><circle cx="100" cy="100" r="92"/></clipPath>
  </defs>
  <g clip-path="url(#pjClip)">
    <rect width="200" height="200" fill="url(#pjBg)"/>
    <g class="pj-body">
      <path d="M30 210 Q40 150 100 146 Q160 150 170 210Z" fill="#1d1416"/>
      <path d="M86 150 L100 168 L114 150 L108 146 L100 154 L92 146Z" fill="#8c1c27"/>
      <path d="M100 154 L92 172 L100 166 L108 172Z" fill="#5a0f18"/>
      <path d="M62 96 Q60 50 100 44 Q140 50 138 96 Q136 136 100 148 Q64 136 62 96Z" fill="#d9c3a3"/>
      <path d="M62 92 Q52 40 100 30 Q150 36 140 92 Q134 62 118 58 Q100 72 80 58 Q66 64 62 92Z" fill="#e8e2d6"/>
      <path d="M56 70 Q40 50 54 34 M146 70 Q162 48 148 32" stroke="#e8e2d6" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M74 90 Q84 84 94 90 M106 90 Q116 84 126 90" stroke="#3a2418" stroke-width="3" fill="none"/>
      <g class="pj-glasses"><circle cx="84" cy="100" r="15" fill="url(#pjLens)" stroke="#2a1a10" stroke-width="3.5"/><circle cx="116" cy="100" r="15" fill="url(#pjLens)" stroke="#2a1a10" stroke-width="3.5"/><path d="M99 100 h2" stroke="#2a1a10" stroke-width="3"/><circle class="pj-glint" cx="79" cy="95" r="4" fill="#fff"/><circle class="pj-glint" cx="111" cy="95" r="4" fill="#fff"/></g>
      <path d="M100 104 Q96 118 102 122" stroke="#a88a6a" stroke-width="3" fill="none"/>
      <path d="M80 128 Q100 134 122 126" stroke="#a88a6a" stroke-width="2" fill="none"/>
      <g class="pj-mouth"><path d="M86 132 Q100 140 114 132 Q100 136 86 132Z" fill="#3a1414"/></g>
    </g>
  </g>
  <circle cx="100" cy="100" r="94" fill="none" stroke="#c98f2c" stroke-width="10"/>
  <circle cx="100" cy="100" r="88" fill="none" stroke="#6a4512" stroke-width="3"/>
  ${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<circle cx="${100 + Math.cos(a) * 94}" cy="${100 + Math.sin(a) * 94}" r="3.2" fill="#ffe2a0"/>`; }).join('')}
</svg>`;
