// Component: side panel for a selected placed tower (pk-panel): pk-head in the tower's colours (data-tower,
// tokens.css) with the pk-medal portrait, pk-title, pk-role and pk-tiers leaf pips; pk-body stat meters
// (statMeter, scaled to the next tier: fill = share of the next-tier stat, striped gain = the upgrade delta);
// pk-up upgrade button (priceButton pattern: live affordability from MatchHud.upgradeCost, Sunlight);
// pk-lbl Target + pk-seg segmented control; pk-foot pk-kills + pk-sell "Dig up (+N)" (the refund is Sunlight —
// sim economy.sellValue — on the kit's red pill). Everything reads MatchHud.selected from the store (hidden when
// nothing is selected) and prices/kill counts stay live. Actions go through deps.actions (upgradeTower,
// sellTower, setTargetMode — the only writers); onUpgrade/onSell/onMode props override them when the screen
// wants to intercept, onClose always belongs to the screen (selection is UI state, not an action).
import '../../styles/components/towerPanel.css';
import { el, Disposer } from '../dom.js';
import { have } from '../../app/state.js';
import { statMeter } from './statMeter.js';
import { segmented } from './segmented.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { TargetMode } from '../../types/world.js' */

/**
 * @typedef {{onUpgrade?: () => void, onSell?: () => void, onMode?: (mode: TargetMode) => void, onClose: () => void}} TowerPanelProps
 *   The three action callbacks are optional overrides: without them the panel calls deps.actions itself.
 */

/**
 * Flat, comparable view of the selected tower (store.select equality is field-wise, so the per-frame
 * MatchHud republish only repaints what actually changed).
 * @typedef {object} TowerView
 * @property {number} uid
 * @property {string} id
 * @property {number} tier
 * @property {TargetMode} mode
 * @property {number} kills
 * @property {number | null} cost    next-tier Sunlight price, null = fully grown
 * @property {number} refund        Sunlight the sell button pays back
 * @property {number} damage
 * @property {number} fireRate
 * @property {number} range
 * @property {number | null} nd     next-tier damage
 * @property {number | null} nf     next-tier fireRate
 * @property {number | null} nr     next-tier range
 * @property {boolean} poor
 */

// Mirrors sim/td/targeting.js TARGET_MODES (the UI layer may not import the sim).
const MODES = /** @type {const} */ (['first', 'last', 'strong', 'close']);

/** Fire-rate label ("0.45/s"): compact notation would round small rates to 0.5. The "/s" unit letter is not
 * strings.json copy (same rule as plotTile's timers). @param {number} n @returns {string} */
const perSec = (n) => `${Math.round(n * 100) / 100}/s`;

/**
 * @param {TowerView | null} a @param {TowerView | null} b @returns {boolean}
 */
const sameView = (a, b) => a === b || (a != null && b != null
  && a.uid === b.uid && a.id === b.id && a.tier === b.tier && a.mode === b.mode && a.kills === b.kills
  && a.cost === b.cost && a.refund === b.refund
  && a.damage === b.damage && a.fireRate === b.fireRate && a.range === b.range
  && a.nd === b.nd && a.nf === b.nf && a.nr === b.nr && a.poor === b.poor);

/**
 * @param {TowerPanelProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function towerPanel(props, deps) {
  const bag = new Disposer();

  const medalImg = el('img', { alt: '' });
  const title = el('div', { class: 'pk-title' });
  const role = el('div', { class: 'pk-role' });
  const tiers = el('div', { class: 'pk-tiers' });
  const close = el('button', {
    class: 'pk-x',
    type: 'button',
    'aria-label': deps.t('menu.back'),
    onclick: () => props.onClose(),
  }, '✕');
  const head = el('div', { class: 'pk-head' },
    el('div', { class: 'pk-medal' }, medalImg),
    el('div', {}, title, role, tiers),
    close);

  const statList = el('div', { class: 'pk-statlist' });
  const upName = el('div', { class: 'pk-upname' });
  const upAmount = el('span', { class: 'pk-price-amount' });
  const upPrice = el('span', { class: 'pk-price' },
    el('img', { class: 'pk-price-ico', alt: '', src: deps.sprites.dataUrl('icon_sunlight') ?? undefined }),
    upAmount);
  const up = el('button', {
    class: 'pk-up',
    type: 'button',
    onclick: () => { if (props.onUpgrade) props.onUpgrade(); else act('upgradeTower'); },
  },
  el('span', { class: 'pk-upico' }, el('img', { alt: '', src: deps.sprites.dataUrl('icon_upgrade') ?? undefined })),
  el('span', { class: 'pk-uptext' }, upName),
  upPrice);
  const lbl = el('div', { class: 'pk-lbl' }, deps.t('tower.target'));
  const seg = segmented({
    options: MODES.map((id) => ({ id, label: deps.t(`tower.target${id.charAt(0).toUpperCase()}${id.slice(1)}`) })),
    value: (s) => s.match?.selected?.mode ?? 'first',
    onChange: (id) => {
      const mode = /** @type {TargetMode} */ (id);   // ids come from MODES above
      if (props.onMode) props.onMode(mode); else act('setTargetMode', mode);
    },
  }, deps);
  const kills = el('span', { class: 'pk-kills' });
  const sellText = el('span', { class: 'pk-sell-text' });
  const sell = el('button', {
    class: 'pk-sell',
    type: 'button',
    onclick: () => { if (props.onSell) props.onSell(); else act('sellTower'); },
  }, el('img', { alt: '', src: deps.sprites.dataUrl('icon_sell') ?? undefined }), sellText);
  const foot = el('div', { class: 'pk-foot' }, kills, sell);
  const root = el('div', { class: 'pk-panel', hidden: true }, head,
    el('div', { class: 'pk-body' }, statList, up, lbl, seg.el, foot));

  /** The uid of the currently selected tower, read fresh at click time. @returns {number | null} */
  const selectedUid = () => deps.store.get().match?.selected?.uid ?? null;
  /**
   * Call a match action on the selected tower (the only writers; failures emit ui:deny -> toast + sound).
   * @param {'upgradeTower' | 'sellTower' | 'setTargetMode'} name
   * @param {TargetMode} [mode]  setTargetMode only
   */
  const act = (name, mode) => {
    const uid = selectedUid();
    if (uid == null) return;
    if (name === 'setTargetMode') deps.actions.setTargetMode(uid, /** @type {TargetMode} */ (mode));
    else if (name === 'upgradeTower') deps.actions.upgradeTower(uid);
    else deps.actions.sellTower(uid);
  };

  /** @type {Component[]} statMeter rows, rebuilt when the stats change */
  let statRows = [];
  /** @type {string} last painted structure key (id|tier) and stats key */
  let structKey = '';
  let statsKey = '';

  /**
   * @param {AppState} s
   * @returns {TowerView | null}
   */
  const view = (s) => {
    const sel = s.match?.selected;
    if (!sel) return null;
    return {
      uid: sel.uid,
      id: sel.id,
      tier: sel.tier,
      mode: sel.mode,
      kills: sel.kills,
      cost: sel.upgradeCost,
      refund: sel.sellValue,
      damage: sel.stats.damage,
      fireRate: sel.stats.fireRate,
      range: sel.stats.range,
      nd: sel.next?.damage ?? null,
      nf: sel.next?.fireRate ?? null,
      nr: sel.next?.range ?? null,
      poor: sel.upgradeCost != null && have(s, 'sunlight') < sel.upgradeCost,
    };
  };

  /** Repaint the head + upgrade label when the tower or its tier changed. @param {TowerView} v */
  const repaintStructure = (v) => {
    const portrait = deps.sprites.dataUrl(`tower_${v.id}`);
    if (portrait) medalImg.src = portrait;
    head.setAttribute('data-tower', v.id);
    title.textContent = deps.t(`towers.${v.id}.name`);
    role.textContent = deps.t(`towers.${v.id}.role`);
    tiers.replaceChildren();
    const pips = deps.data.tower(v.id).tiers.length + 1;   // tier 1 = placed, one pip per tier
    for (let i = 0; i < pips; i++) tiers.append(el('b', { class: i < v.tier ? 'on' : undefined }));
    upName.textContent = v.cost == null ? deps.t('tower.maxLevel') : deps.t('tower.upgrade', { level: v.tier + 1 });
  };

  /** Rebuild the three stat rows (statMeter is stateless; the panel owns liveness). @param {TowerView} v */
  const repaintStats = (v) => {
    for (const r of statRows) r.destroy();
    /**
     * @param {string} icon @param {string} label @param {number} value @param {number | null} next
     * @param {(n: number) => string} format
     */
    const row = (icon, label, value, next, format) => statMeter({
      icon,
      label,
      value,
      next,
      max: next ?? value,   // the bar scales to the next tier: fill + striped gain = the upgrade's impact
      format,
    }, deps);
    statRows = [
      row('icon_damage', deps.t('tower.damage'), v.damage, v.nd, deps.format),
      row('icon_speed', deps.t('tower.speed'), v.fireRate, v.nf, perSec),
      row('icon_range', deps.t('tower.range'), v.range, v.nr, deps.format),
    ];
    statList.replaceChildren(...statRows.map((r) => r.el));
  };

  bag.add(deps.store.select(view, (v) => {
    if (v == null) {
      // Close chime only while the panel is on screen (audio/README.md item 1): a destroy that detaches it before the
      // HUD clears must not play a sound for a panel nobody sees.
      if (!root.hidden && root.isConnected) deps.audio.play('close');
      root.hidden = true;
      return;
    }
    if (root.hidden) deps.audio.play('open');
    root.hidden = false;
    const sKey = `${v.id}|${v.tier}`;
    if (sKey !== structKey) { structKey = sKey; repaintStructure(v); }
    const kKey = `${v.id}|${v.damage}|${v.fireRate}|${v.range}|${v.nd}|${v.nf}|${v.nr}`;
    if (kKey !== statsKey) { statsKey = kKey; repaintStats(v); }
    up.disabled = v.cost == null;
    up.classList.toggle('is-poor', v.poor);
    upPrice.hidden = v.cost == null;
    if (v.cost != null) upAmount.textContent = deps.format(v.cost);
    kills.textContent = String(v.kills);
    sellText.textContent = deps.t('tower.sell', { refund: deps.format(v.refund) });
  }, { equals: sameView }));

  return {
    el: root,
    destroy() {
      bag.dispose();
      seg.destroy();
      for (const r of statRows) r.destroy();
      root.remove();
    },
  };
}