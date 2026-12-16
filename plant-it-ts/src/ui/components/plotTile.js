// Component: Garden bed (pk-g-plot, the kit's 136 px bed — STYLE_GUIDE §6; the brief's "150 px" loses to the kit):
// plot_<plantId>_<stage> sprite on soil + pk-g-tag pill below it (name + conic progress ring + time left while
// growing, green "ready" tag when mature, "Plant" tag when empty, withered sprite when neglected). Tap calls
// onTap(index): the screen opens the plant picker (empty), the harvest / "Finish now" popover (mature/growing) or
// the compost hook (withered). Growth is wall-clock: store.now ticks every 250 ms, so ring + countdown stay live via
// store.select. Stage rules mirror sim/garden/garden.js (the UI layer may not import the sim).
import '../../styles/components/plotTile.css';
import { el, Disposer } from '../dom.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { Plot } from '../../types/save.js' */

/** @typedef {{index: number, onTap: (index: number) => void}} PlotTileProps */

/** @typedef {'empty' | 'growing' | 'mature' | 'withered'} PlotState  the four states the screen hooks into */

/** Growth 0..1 -> sprite stage index (plot_<plantId>_0..3), the prototype's mapping (ready and mature share 3).
 * @param {number} p @returns {number} */
function stageIndex(p) {
  return p < 1 / 3 ? 0 : p < 2 / 3 ? 1 : p < 1 ? 2 : 3;
}

/** Compact time-left label ("45s", "38m", "2h 14m" — mockup format; unit letters are not strings.json copy).
 * @param {number} seconds @returns {string} */
function formatTimeLeft(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
}

/**
 * @param {PlotTileProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function plotTile(props, deps) {
  const bag = new Disposer();
  const sprImg = el('img', { alt: '' });
  const spr = el('span', { class: 'spr' }, sprImg);
  const tag = el('span', { class: 'pk-g-tag' });
  const root = el('button', {
    class: 'pk-g-plot',
    type: 'button',
    onclick: () => props.onTap(props.index),
  }, spr, tag);

  /**
   * @param {AppState} s
   * @returns {{state: PlotState, sprite: string, pct: number, secs: number, name: string}}
   */
  const view = (s) => {
    /** @type {Plot | undefined} */
    const plot = s.save.plots[props.index];
    if (!plot?.plantId) return { state: 'empty', sprite: 'plot_tilled', pct: 0, secs: 0, name: '' };
    const name = deps.t(`towers.${plot.plantId}.name`);
    if (plot.withered) return { state: 'withered', sprite: 'plot_withered', pct: 0, secs: 0, name };
    const p = plot.mature || plot.growSeconds <= 0
      ? 1
      : Math.min(1, Math.max(0, (s.now - plot.plantedAt) / 1000 / plot.growSeconds));
    return {
      state: plot.mature ? 'mature' : 'growing',
      sprite: `plot_${plot.plantId}_${stageIndex(p)}`,
      pct: Math.round(p * 100),
      secs: plot.mature ? 0 : Math.max(0, Math.ceil(plot.growSeconds * (1 - p))),
      name,
    };
  };

  bag.add(deps.store.select(view, (v) => {
    const url = deps.sprites.dataUrl(v.sprite);
    if (url) sprImg.src = url;
    tag.replaceChildren();
    tag.classList.toggle('ready', v.state === 'mature');
    switch (v.state) {
      case 'empty':
        tag.append(deps.t('garden.plant'));
        root.setAttribute('aria-label', deps.t('garden.empty'));
        break;
      case 'withered':
        tag.append(v.name);
        root.setAttribute('aria-label', deps.t('garden.withered'));
        break;
      case 'growing': {
        const time = formatTimeLeft(v.secs);
        const ring = el('i', { class: 'ring' });
        ring.style.setProperty('--p', String(v.pct));
        tag.append(ring, `${v.name} · ${time}`);
        root.setAttribute('aria-label', deps.t('garden.growing', { time }));
        break;
      }
      case 'mature':
        tag.append(v.name);
        root.setAttribute('aria-label', deps.t('garden.ready'));
        break;
    }
  }, {
    equals: (a, b) => a.state === b.state && a.sprite === b.sprite && a.pct === b.pct && a.secs === b.secs && a.name === b.name,
  }));

  return { el: root, destroy() { bag.dispose(); root.remove(); } };
}