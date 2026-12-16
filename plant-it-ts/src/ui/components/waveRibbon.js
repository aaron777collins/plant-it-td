// Component: centered wave banner (pk-wave > pk-ribbon "Wave 4/10") + progress bar (pk-wavebar > i) + a phase
// line. Read-only view of the store's MatchHud (s.match may be null until the match screen publishes it — every
// read is optional-chained). Bar = course progress (waveIndex + intra)/waveTotal, where intra is the published
// waveProgress while a wave runs and the between-wave countdown fraction during 'between' (economy.nextWaveDelay),
// so the bar ticks down to the next wave and never jumps backwards. Boss styling (.boss + icon_boss) when the
// wave the ribbon points at is the course's boss wave (balance courses.bossWave).
import '../../styles/components/waveRibbon.css';
import { el, Disposer } from '../dom.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { AppState } from '../../app/state.js' */

/** @typedef {Record<string, never>} WaveRibbonProps */

/**
 * @typedef {object} WaveView
 * @property {number} n        wave number the ribbon shows (1-based, clamped to the total)
 * @property {number} total    waves in the course
 * @property {boolean} boss    the pointed-at wave is the boss wave
 * @property {number} pct      bar fill, 0..100
 * @property {string | null} phaseText  phase line, null = hidden
 */

/** @param {number} v @returns {number} clamp to 0..1 */
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * @param {WaveRibbonProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function waveRibbon(props, deps) {
  const bag = new Disposer();
  const bossIco = el('img', { class: 'pk-ribbon-ico', alt: '', hidden: true, src: deps.sprites.dataUrl('icon_boss') ?? undefined });
  const text = el('span', { class: 'pk-ribbon-text' });
  const ribbon = el('div', { class: 'pk-ribbon' }, bossIco, text);
  const fill = el('i');
  const bar = el('div', { class: 'pk-wavebar', 'aria-hidden': 'true' }, fill);
  const phase = el('div', { class: 'pk-phase', hidden: true });
  const root = el('div', { class: 'pk-wave' }, ribbon, bar, phase);

  const bossWave = deps.data.raw.courses.bossWave;
  const delayRaw = deps.data.raw.economy.nextWaveDelay;
  const betweenDelay = typeof delayRaw === 'number' && delayRaw > 0 ? delayRaw : 0;

  /**
   * @param {AppState} s
   * @returns {WaveView}
   */
  const view = (s) => {
    const m = s.match;
    if (!m) return { n: 0, total: 0, boss: false, pct: 0, phaseText: null };
    const total = m.waveTotal ?? 0;
    const idx = m.waveIndex ?? 0;
    if (m.phase === 'won') return { n: total, total, boss: false, pct: 100, phaseText: null };
    const n = total > 0 ? Math.min(total, Math.max(1, idx + 1)) : 0;
    /** fraction of the pointed-at wave completed (drives the bar) */
    let intra = 0;
    let phaseText = null;
    switch (m.phase) {
      case 'spawning':
        intra = m.waveProgress ?? 0;
        phaseText = deps.t('hud.incoming');
        break;
      case 'clearing':
        intra = m.waveProgress ?? 1;
        phaseText = deps.t('hud.incoming');
        break;
      case 'between':
        intra = betweenDelay > 0 && m.betweenT != null ? clamp01(1 - m.betweenT / betweenDelay) : 1;
        // countdown in seconds; the unit letter is not strings.json copy (same rule as plotTile's timers)
        phaseText = m.betweenT != null ? `${Math.max(0, Math.ceil(m.betweenT))}s` : null;
        break;
      default:
        break;   // build / lost / over: bar stays at the start, no phase line
    }
    return {
      n,
      total,
      boss: total > 0 && idx + 1 === bossWave,
      pct: total > 0 ? clamp01((idx + intra) / total) * 100 : 0,
      phaseText,
    };
  };

  bag.add(deps.store.select(view, (v) => {
    text.textContent = v.total > 0 ? deps.t('hud.wave', { n: v.n, total: v.total }) : '';
    ribbon.classList.toggle('boss', v.boss);
    bossIco.hidden = !v.boss;
    fill.style.width = `${v.pct}%`;
    phase.hidden = v.phaseText == null;
    if (v.phaseText != null) phase.textContent = v.phaseText;
  }, {
    equals: (a, b) => a.n === b.n && a.total === b.total && a.boss === b.boss && a.pct === b.pct && a.phaseText === b.phaseText,
  }));

  return { el: root, destroy() { bag.dispose(); root.remove(); } };
}