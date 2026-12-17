// The painted garden backdrop (STYLE_GUIDE §6: ONE painted scene, never a tiled lawn) — a direct port of
// garden-ui-mockup.html's #bgsvg recipe: sky gradient, two tree lines, picket fence, striped lawn, gravel path,
// mulch bed with bark flecks, tufts, flowers, warm light and vignette. Deterministic pseudo-randomness (the
// mockup's sin-hash), so the scene is identical every load. This is artwork, not UI chrome: the hex values are
// the mockup's paint, like the sprite SVGs.
// The mulch bed is the one adaptive piece: the mockup paints it for its 4x2 grid of beds (it ends at y=602),
// but a save that owns enough plots flows into a third row — coverY stretches the bed down to cover the grid
// (and only then; at or under 602 the output is byte-identical to the mockup's).
import { el } from '../../dom.js';

/** Deterministic 0..1 hash (the mockup's R). @param {number} k @returns {number} */
const R = (k) => ((Math.sin(k * 91.7) * 43758.5) % 1 + 1) % 1;

/**
 * @param {number} [coverY] design-px the mulch bed must reach (the lowest bed's bottom + its sprite overflow);
 *   ignored when it is above the mockup's bed bottom (602)
 * @returns {HTMLElement} wrapper div containing the 1280x800 scene SVG (scales with the design layer)
 */
export function gardenScene(coverY = 0) {
  const mulchBottom = Math.max(602, Math.ceil(coverY));   // the mockup's mulch bed ends at y=602
  const mulchH = mulchBottom - 218;                        // outer ink bed (mockup: 384)
  const soilH = mulchBottom - 226;                         // inner soil + white rim (mockup: 376)
  let trees = '';
  for (let i = 0; i < 22; i++) {
    const x = i * 64 - 20 + (i % 3) * 14;
    trees += `<circle cx="${x}" cy="${118 - (i * 13 % 20)}" r="${46 + (i * 37 % 22)}" fill="#7fb86a"/>`;
  }
  let trees2 = '';
  for (let i = 0; i < 26; i++) {
    const x = i * 54 - 10 + (i % 2) * 18;
    trees2 += `<circle cx="${x}" cy="${138 - (i * 7 % 14)}" r="${34 + (i * 29 % 18)}" fill="#5d9f4d"/>`;
  }
  let pickets = '';
  for (let x = -6; x < 1290; x += 26) {
    pickets += `<path d="M${x} 196V150l9-9 9 9v46z" fill="#fff8ea" stroke="#2a1d12" stroke-width="2.5" stroke-linejoin="round"/>`;
  }
  let stripes = '';
  for (let i = -2; i < 16; i++) {
    stripes += `<path d="M${i * 110} 800L${i * 110 + 260} 190h55L${i * 110 + 55} 800z" fill="#fff" opacity=".045"/>`;
  }
  let pebbles = '';
  for (let i = 0; i < 70; i++) {
    const t = R(i);
    const x = 1040 + (-520 * t) + (R(i + 9) - .5) * 60;
    const y = 800 - 470 * t + (R(i + 3) - .5) * 30;
    pebbles += `<ellipse cx="${x}" cy="${y}" rx="${2 + R(i + 5) * 3}" ry="${1.5 + R(i + 7) * 2}" fill="#b9a27a" opacity=".8"/>`;
  }
  let mulch = '';
  for (let i = 0; i < 260; i++) {
    const x = 196 + R(i) * 620;
    const y = 226 + R(i + 1) * (soilH - 12);
    mulch += `<rect x="${x}" y="${y}" width="${3 + R(i + 2) * 5}" height="2" rx="1" fill="${R(i + 4) > .5 ? '#8a5a33' : '#4e2f1a'}" opacity=".55" transform="rotate(${R(i + 3) * 180} ${x} ${y})"/>`;
  }
  let tufts = '';
  for (let i = 0; i < 40; i++) {
    const x = R(i + 11) * 1280;
    const y = 230 + R(i + 13) * 560;
    if (x > 180 && x < 830 && y > 200 && y < mulchBottom - 2) continue;
    tufts += `<path d="M${x} ${y}q-2-9 -6-12M${x} ${y}q0-10 2-14M${x} ${y}q3-8 7-10" stroke="#3f8f3a" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>`;
  }
  let flowers = '';
  /** @type {Array<[number, number]>} */
  const FLOWER_POS = [[120, 700], [160, 730], [880, 660], [930, 700], [60, 330], [905, 250]];
  FLOWER_POS.forEach(([x, y], i) => {
    const c = ['#ff7aa2', '#fff', '#ffc23c'][i % 3];
    flowers += `<path d="M${x} ${y}v12" stroke="#2f7a3a" stroke-width="2"/>`;
    for (let k = 0; k < 5; k++) {
      flowers += `<circle cx="${x + 4 * Math.cos(k * 1.256)}" cy="${y + 4 * Math.sin(k * 1.256)}" r="3" fill="${c}" stroke="#2a1d12" stroke-width="1"/>`;
    }
    flowers += `<circle cx="${x}" cy="${y}" r="2" fill="#ffc23c"/>`;
  });

  const wrap = el('div', { class: 'garden-bg', 'aria-hidden': 'true' });
  wrap.innerHTML = `<svg viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice">
<defs>
 <linearGradient id="gsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd8f5"/><stop offset="1" stop-color="#e3f5ff"/></linearGradient>
 <linearGradient id="glawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fcf62"/><stop offset=".45" stop-color="#6fbb4f"/><stop offset="1" stop-color="#4f9e3f"/></linearGradient>
 <radialGradient id="glight" cx=".38" cy=".45" r=".55"><stop offset="0" stop-color="#fff8c8" stop-opacity=".35"/><stop offset="1" stop-color="#fff8c8" stop-opacity="0"/></radialGradient>
 <radialGradient id="gvig" cx=".45" cy=".5" r=".75"><stop offset=".6" stop-color="#103010" stop-opacity="0"/><stop offset="1" stop-color="#103010" stop-opacity=".45"/></radialGradient>
 <linearGradient id="gmulch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4f2e"/><stop offset="1" stop-color="#5e3a1f"/></linearGradient>
</defs>
<rect width="1280" height="220" fill="url(#gsky)"/>
<g opacity=".9">${trees}</g><g>${trees2}</g>
<rect y="170" width="1280" height="630" fill="url(#glawn)"/>
${stripes}
<path d="M0 196H1280" stroke="#2a1d12" stroke-width="2.5"/>
<path d="M-10 166H1290M-10 186H1290" stroke="#2a1d12" stroke-width="9"/><path d="M-10 166H1290M-10 186H1290" stroke="#f3e6cc" stroke-width="4.5"/>
${pickets}
<rect y="196" width="1280" height="26" fill="#2a1d12" opacity=".12"/>
<path d="M1120 830C1060 700 900 690 760 640S600 560 560 600" fill="none" stroke="#2a1d12" stroke-width="74" stroke-linecap="round" opacity=".9"/>
<path d="M1120 830C1060 700 900 690 760 640S600 560 560 600" fill="none" stroke="#e9dbb8" stroke-width="66" stroke-linecap="round"/>
${pebbles}
<rect x="184" y="218" width="650" height="${mulchH}" rx="46" fill="#2a1d12"/>
<rect x="188" y="222" width="642" height="${soilH}" rx="43" fill="url(#gmulch)"/>
${mulch}
<rect x="188" y="222" width="642" height="${soilH}" rx="43" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="6"/>
${tufts}${flowers}
<rect width="1280" height="800" fill="url(#glight)"/>
<rect width="1280" height="800" fill="url(#gvig)"/>
</svg>`;
  return wrap;
}