// Component: Garden tower upgrade track (Power / Reach / Special) as a pk-track control: track icon, level pips and
// the live next-level price. Disabled when maxed or unaffordable; tap calls onBuy — the screen wires it to
// deps.actions.buyTrack(researchId), the only writer (priceButton pattern). Level/cost rules mirror
// sim/garden/progression.js; the UI layer may not import the sim, so they are re-derived here from save + GameData.
import '../../styles/components/trackButton.css';
import { el, Disposer } from '../dom.js';
import { have } from '../../app/state.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { SaveData } from '../../types/save.js' */
/** @import { GameData } from '../../data/gameData.js' */
/** @import { ResearchDef } from '../../types/balance.js' */

/** @typedef {{towerId: string, researchId: string, onBuy: () => void}} TrackButtonProps */

/** @param {ResearchDef} r @returns {string} track icon sprite (special tracks use the tower's own, like the mockup) */
const trackIcon = (r) => (r.track === 'power' ? 'icon_track_power' : r.track === 'reach' ? 'icon_track_reach' : `icon_track_${r.towerId}`);

/** @param {ResearchDef} r @returns {string} strings.json key of the track's display name */
const nameKey = (r) => (r.track === 'special' ? `tracks.special.${r.towerId}.name` : `tracks.${r.track}.name`);

/** Current level: Power = the tower's level (starts at 1, save.levels); Reach/Special start at 0 (save.tracks).
 * @param {SaveData} save @param {ResearchDef} r @returns {number} */
function trackLevel(save, r) {
  const v = r.track === 'power' ? save.levels[r.towerId] : save.tracks[r.id];
  return v ?? (r.track === 'power' ? 1 : 0);
}

/** Mature plots of the species that unlocks towerId (the Power cap grows with these).
 * @param {SaveData} save @param {GameData} data @param {string} towerId @returns {number} */
function maturePlants(save, data, towerId) {
  const plant = data.plants.find((p) => p.unlocksTower === towerId);
  return plant ? save.plots.filter((p) => p.plantId === plant.id && p.mature).length : 0;
}

/** Power cap: base + perPlant x mature plants (max capMax); Overgrowth makes it infinite once reachable
 * (mirrors progression.levelCap). @param {GameData} data @param {SaveData} save @param {string} towerId @returns {number} */
function levelCap(data, save, towerId) {
  const G = data.raw.garden;
  const O = data.raw.infinite?.overgrowth;
  const mature = maturePlants(save, data, towerId);
  const cap = Math.min(G.levelCapMax, G.levelCapBase + G.levelCapPerPlant * mature);
  return O && cap >= O.fromLevel - 1 && mature >= O.requiresPlants ? Number.POSITIVE_INFINITY : cap;
}

/** Cost of the NEXT level, null when maxed (mirrors progression.trackCost, incl. Overgrowth pricing).
 * @param {GameData} data @param {SaveData} save @param {ResearchDef} r @returns {number | null} */
function nextCost(data, save, r) {
  const O = data.raw.infinite?.overgrowth;
  const cur = trackLevel(save, r);
  if (r.track === 'power') {
    const L = cur + 1;
    if (L > levelCap(data, save, r.towerId)) return null;
    if (O && L >= O.fromLevel) return Math.round(O.costBase * O.costGrowth ** (L - (O.fromLevel - 1)));
    if (L > r.maxLevel) return null;
    return r.costs[L - 2] ?? null;
  }
  return cur >= r.maxLevel ? null : r.costs[cur] ?? null;
}

/**
 * @param {TrackButtonProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function trackButton(props, deps) {
  const r = deps.data.researchFor(props.towerId).find((x) => x.id === props.researchId);
  if (!r) throw new Error(`trackButton: unknown research "${props.researchId}" for tower "${props.towerId}"`);
  const bag = new Disposer();

  const pips = el('span', { class: 'pk-pips' });
  /** @type {HTMLElement[]} */
  const pipEls = [];
  for (let i = 0; i < r.maxLevel; i++) {
    const pip = el('i');
    pipEls.push(pip);
    pips.append(pip);
  }
  const costNum = el('span', { class: 'pk-track-cost-num' });
  const cost = el('span', { class: 'pk-track-cost', hidden: true },
    el('img', { alt: '', src: deps.sprites.dataUrl(r.currency === 'seeds' ? 'icon_seed' : 'icon_water') }),
    costNum);
  const maxed = el('span', { class: 'pk-track-maxed', hidden: true }, deps.t('tracks.maxed'));
  const button = el('button', {
    class: 'pk-track',
    type: 'button',
    'aria-label': deps.t(nameKey(r)),
    onclick: () => props.onBuy(),
  },
  el('span', { class: 'pk-track-ico' }, el('img', { class: 'pk-track-img', alt: '', src: deps.sprites.dataUrl(trackIcon(r)) })),
  pips, cost, maxed);

  /**
   * @param {AppState} s
   * @returns {{level: number, cost: number | null, poor: boolean}}
   */
  const view = (s) => {
    const c = nextCost(deps.data, s.save, r);
    return { level: trackLevel(s.save, r), cost: c, poor: c != null && have(s, r.currency) < c };
  };
  bag.add(deps.store.select(view, (v) => {
    for (const [i, pip] of pipEls.entries()) pip.classList.toggle('on', i < v.level);
    button.disabled = v.cost == null || v.poor;
    button.classList.toggle('is-poor', v.poor);
    cost.hidden = v.cost == null;
    maxed.hidden = v.cost != null;
    if (v.cost != null) costNum.textContent = deps.format(v.cost);
  }, { equals: (a, b) => a.level === b.level && a.cost === b.cost && a.poor === b.poor }));

  return { el: button, destroy() { bag.dispose(); button.remove(); } };
}