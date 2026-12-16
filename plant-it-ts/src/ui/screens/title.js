// Screen: title — the premium garden scene (visual standard: assets/title-screen.png, painted by
// assets/source/title2.py): sky + sun + drifting clouds, two tree lines, striped lawn, white picket fence with a
// wooden gate, cream path with pebbles, two flower beds of swaying potted tower plants and calm bees. The logo
// bobs above the tagline pill; "Defend!" -> course select, "My Garden" once the save has progress, Settings is
// the gold roundel top-right. No sprout animation here (that is the loading screen) and no music code
// (bindAudio handles music centrally on the 'screen' event). First-tap audio unlock lives with the loading
// screen / audio wiring, not here.
import '../../styles/screens/title.css';
import { el, Disposer } from '../dom.js';
import { hasProgress } from '../../app/state.js';
/** @import { Screen } from '../router.js' */
/** @import { UiDeps } from '../deps.js' */

/** Deterministic 0..1 hash — the mockup's sin-hash, so the scene is identical every load.
 * @param {number} k @returns {number} */
const R = (k) => ((Math.sin(k * 91.7) * 43758.5) % 1 + 1) % 1;

/** The painted backdrop: sky gradient, sun, three drifting clouds, two tree lines, striped lawn, picket fence
 *  with gate posts, cream path, pebbles, grass tufts, warm light + vignette — one 1280x800 SVG that covers the
 *  screen (slice), the mockup generator's recipe ported verbatim. This is artwork, not UI chrome: the hex values
 *  are the mockup's paint, like the sprite SVGs.
 * @returns {HTMLElement} wrapper div containing the scene SVG */
function titleScene() {
  let trees = '';
  for (let i = 0; i < 24; i++) {
    trees += `<circle cx="${i * 58 - 20 + (i % 3) * 12}" cy="${440 - (i * 13 % 22)}" r="${44 + (i * 37 % 24)}" fill="#8cc576"/>`;
  }
  let trees2 = '';
  for (let i = 0; i < 28; i++) {
    trees2 += `<circle cx="${i * 50 - 10 + (i % 2) * 16}" cy="${462 - (i * 7 % 14)}" r="${32 + (i * 29 % 18)}" fill="#64a852"/>`;
  }
  let pickets = '';
  for (let x = -6; x < 1290; x += 26) {
    if (x > 560 && x < 700) continue; // the gate opening
    pickets += `<path d="M${x} 540V494l9-9 9 9v46z" fill="#fff8ea" stroke="#2a1d12" stroke-width="2.5" stroke-linejoin="round"/>`;
  }
  let stripes = '';
  for (let i = -2; i < 14; i++) {
    stripes += `<path d="M${i * 120} 800L${i * 120 + 200} 530h60L${i * 120 + 60} 800z" fill="#fff" opacity=".05"/>`;
  }
  let tufts = '';
  for (let i = 0; i < 30; i++) {
    const x = R(i + 11) * 1280;
    const y = 560 + R(i + 13) * 230;
    if (x > 470 && x < 810) continue; // keep the path clear
    tufts += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q-2-9 -6-12M${x.toFixed(0)} ${y.toFixed(0)}q0-10 2-14M${x.toFixed(0)} ${y.toFixed(0)}q3-8 7-10" stroke="#3f8f3a" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".5"/>`;
  }
  let pebbles = '';
  for (let i = 0; i < 60; i++) {
    const cx = 640 + (R(i) - .5) * (60 + R(i + 2) * 300 * R(i + 5));
    const cy = 540 + R(i + 5) * 260;
    pebbles += `<ellipse cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" rx="${(2 + R(i + 5) * 3).toFixed(1)}" ry="${(1.5 + R(i + 7) * 2).toFixed(1)}" fill="#b9a27a" opacity=".8"/>`;
  }
  /** One drifting cloud (the .title-cl keyframes in title.css move it across the sky).
   * @param {number} d animation-delay seconds @param {number} y @param {number} sc */
  const cloud = (d, y, sc) => `<g class="title-cl" style="--d:${d}s;--y:${y}px"><path d="M0 40c-18 0-18-26 0-26 4-16 30-20 40-6 10-12 34-6 34 10 16 0 16 22 0 22z" fill="#fff" stroke="#2a1d12" stroke-width="3" stroke-opacity=".15" transform="scale(${sc})"/></g>`;

  const wrap = el('div', { class: 'title-bg', 'aria-hidden': 'true' });
  wrap.innerHTML = `<svg viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="tsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fcaf2"/><stop offset=".7" stop-color="#cdeeff"/><stop offset="1" stop-color="#f2fbff"/></linearGradient>
<linearGradient id="tlawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93d266"/><stop offset=".5" stop-color="#6fbb4f"/><stop offset="1" stop-color="#4c9a3d"/></linearGradient>
<radialGradient id="tlight" cx=".5" cy=".38" r=".6"><stop offset="0" stop-color="#fff8c8" stop-opacity=".45"/><stop offset="1" stop-color="#fff8c8" stop-opacity="0"/></radialGradient>
<radialGradient id="tvig" cx=".5" cy=".5" r=".75"><stop offset=".62" stop-color="#103010" stop-opacity="0"/><stop offset="1" stop-color="#103010" stop-opacity=".5"/></radialGradient>
</defs>
<rect width="1280" height="560" fill="url(#tsky)"/>
<g transform="translate(1090 110)"><circle r="62" fill="#ffd54a" stroke="#2a1d12" stroke-width="4"/><circle r="62" fill="#fff3b0" opacity=".35" transform="translate(-12 -12) scale(.6)"/></g>
${cloud(-10, 90, 1.4)}${cloud(-55, 170, 1)}${cloud(-90, 60, .8)}
<g>${trees}</g><g>${trees2}</g>
<rect y="500" width="1280" height="300" fill="url(#tlawn)"/>${stripes}
<path d="M-10 510H570M710 510H1290M-10 530H570M710 530H1290" stroke="#2a1d12" stroke-width="9"/><path d="M-10 510H570M710 510H1290M-10 530H570M710 530H1290" stroke="#f3e6cc" stroke-width="4.5"/>
${pickets}
<path d="M570 540V478M710 540V478" stroke="#2a1d12" stroke-width="16" stroke-linecap="round"/><path d="M570 540V478M710 540V478" stroke="#c98a4b" stroke-width="10" stroke-linecap="round"/>
<path d="M600 540L520 800H760L680 540z" fill="#2a1d12" opacity=".9"/><path d="M604 540L527 800H753L676 540z" fill="#e9dbb8"/>
${pebbles}
${tufts}
<rect width="1280" height="800" fill="url(#tlight)"/><rect width="1280" height="800" fill="url(#tvig)"/>
</svg>`;
  return wrap;
}

/**
 * @param {UiDeps} deps
 * @returns {Screen}
 */
export function titleScreen(deps) {
  const bag = new Disposer();
  /** Kit button with a sprite icon + label (audio is wired centrally; no sound here, per roundButton.js).
   * @param {string} cls @param {string} icon @param {string} label @param {() => void} onPress */
  const button = (cls, icon, label, onPress) => el('button', {
    class: cls,
    type: 'button',
    onclick: onPress,
  }, el('img', { class: 'title-ico', alt: '', src: deps.sprites.dataUrl(icon) ?? undefined }), el('span', {}, label));

  const gardenBtn = button('pk-btn title-btn', 'icon_garden', deps.t('menu.garden'), () => deps.router.go('garden'));
  // A fresh save has nothing to go back to: the Garden button appears once the player has progress.
  bag.add(deps.store.select(hasProgress, (v) => { gardenBtn.hidden = !v; }));

  /** One flower bed: plank box + soil strip + three swaying potted tower plants (the mockup's beds).
   * @param {'l' | 'r'} side @param {number} leftPx the bed's left edge, for the mockup's sway phase @param {string[]} towers */
  const bed = (side, leftPx, towers) => el('div', { class: `title-bed title-bed-${side}` },
    ...towers.map((t, i) => el('div', {
      class: 'title-sway',
      style: { left: `${20 + i * 118}px`, animationDelay: `${(i * 0.7 + leftPx / 500).toFixed(2)}s` },
    }, el('img', { alt: '', src: deps.sprites.dataUrl(t) ?? undefined }))));

  /** A calm bee drifting over the lawn (the mockup flies three; CSS keyframes stand in for its flight loop).
   * @param {number} x @param {number} y @param {string} dur @param {string} delay */
  const bee = (x, y, dur, delay) => el('img', {
    class: 'title-bee',
    alt: '',
    'aria-hidden': 'true',
    src: deps.sprites.dataUrl('critter_bee') ?? undefined,
    style: { left: `${x}px`, top: `${y}px`, animationDuration: dur, animationDelay: delay },
  });

  // Settings keeps its label for screen readers (and text matching) but shows only the gear, top-right per the mockup.
  const settingsBtn = el('button', {
    class: 'title-settings',
    type: 'button',
    'aria-label': deps.t('menu.settings'),
    onclick: () => deps.router.go('settings'),
  }, el('img', { class: 'title-ico', alt: '', src: deps.sprites.dataUrl('icon_settings') ?? undefined }),
  el('span', { class: 'title-sr' }, deps.t('menu.settings')));

  const root = el('div', { class: 'screen-title' },
    titleScene(),
    bed('l', 40, ['tower_sunburst_daisy', 'tower_frostmint', 'tower_thornling']),
    bed('r', 880, ['tower_spore_puffer', 'tower_snapjaw', 'tower_pinecone_mortar']),
    bee(200, 560, '18s', '0s'), bee(1060, 560, '23s', '-7s'), bee(350, 600, '27s', '-13s'),
    el('img', { class: 'title-logo', alt: deps.t('game.title'), src: deps.sprites.dataUrl('ui_logo') ?? undefined }),
    el('p', { class: 'title-tagline' }, deps.t('game.tagline')),
    el('div', { class: 'title-btns' },
      button('pk-go title-play', 'icon_play', deps.t('menu.play'), () => deps.router.go('mapSelect')),
      gardenBtn),
    settingsBtn,
    el('p', { class: 'title-foot' }, `${deps.t('game.version', { version: __VERSION__ })} · ${deps.t('game.credits')}`));

  return {
    mount(r) { r.append(root); },
    destroy() { bag.dispose(); root.remove(); },
  };
}