// Component: Garden yard building (pk-g-bld). Two families: the Rain Barrel (always built; level = save.barrelLevel;
// inline blue priceButton upgrades it with Water, hidden when maxed) and the milestone blueprint buildings (Beehive,
// Drip Irrigation, Worm Bin, Cold Frame, Greenhouse): ghost blueprint state (.ghost dashed outline + icon_blueprint
// badge + "Blueprint: N" tag) until built, then sprite + name tag; a granted-but-unbuilt blueprint shows the Seeds
// priceButton (milestone.build). Tapping the building (not its button) calls onTap?.(id) for the screen's popover.
// Cost/level rules mirror sim/garden/{garden,buildings}.js; the UI layer may not import the sim.
import '../../styles/components/building.css';
import { el, Disposer } from '../dom.js';
import { priceButton } from './priceButton.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */
/** @import { BuildingBlueprint } from '../../types/balance.js' */

/** @typedef {{id: string, onTap?: (id: string) => void}} BuildingProps */

/** Barrel max level: capped at maxLevelBeforeUnlock until unlockFullAt is cleared (garden.barrelMaxLevel).
 * @param {GameData} data @param {SaveData} save @returns {number} */
function barrelMaxLevel(data, save) {
  const RB = data.raw.garden.rainBarrel;
  const full = !RB.unlockFullAt || (save.courses[RB.unlockFullAt]?.stars ?? 0) > 0
    || save.unlocked.flags.includes('rain_barrel_max_6');
  return full ? RB.maxLevel : Math.min(RB.maxLevelBeforeUnlock ?? 4, RB.maxLevel);
}

/** Water cost of the next barrel level, null when maxed (garden.barrelNextCost).
 * @param {GameData} data @param {SaveData} save @returns {number | null} */
function barrelNextCost(data, save) {
  return save.barrelLevel >= barrelMaxLevel(data, save) ? null : data.raw.garden.rainBarrel.costs[save.barrelLevel - 1] ?? null;
}

/**
 * @param {BuildingProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function building(props, deps) {
  /** @type {BuildingBlueprint | undefined} */
  const bp = (deps.data.raw.courses?.milestoneRewards?.blueprints ?? []).find((b) => b.id === props.id);
  const isBarrel = props.id === 'rain_barrel';
  if (!isBarrel && !bp) throw new Error(`building: unknown building id "${props.id}"`);
  const bag = new Disposer();
  const barrelCurrency = /** @type {'seeds' | 'water'} */ (deps.data.raw.garden.rainBarrel.currency) ?? 'water';

  const spr = el('span', { class: 'spr' }, el('img', { alt: '', src: deps.sprites.dataUrl(`building_${props.id}`) ?? undefined }));
  const badge = el('span', { class: 'bp', hidden: true }, el('img', { alt: '', src: deps.sprites.dataUrl('icon_blueprint') ?? undefined }));
  const tag = el('span', { class: 'pk-g-tag' });
  const root = el('div', {
    class: 'pk-g-bld ghost',
    onclick: (e) => {
      const target = /** @type {Element | null} */ (e.target);
      if (target?.closest('.pk-btn')) return;   // the inline price button owns its own press
      props.onTap?.(props.id);
    },
  }, spr, badge, tag);

  // The priced action lives inline: barrel upgrade (Water) or blueprint build (Seeds). priceButton's label is a
  // static string but garden.upgradeBarrel embeds {cost}, so the barrel's label is re-painted on level change.
  const action = priceButton({
    label: isBarrel
      ? deps.t('garden.upgradeBarrel', { cost: barrelNextCost(deps.data, deps.store.get().save) ?? 0 })
      : bp ? deps.t('milestone.build', { cost: bp.buildCostSeeds }) : '',
    currency: isBarrel ? barrelCurrency : 'seeds',
    cost: (s) => (isBarrel ? barrelNextCost(deps.data, s.save) : bp && !s.save.buildings.includes(props.id) ? bp.buildCostSeeds : null),
    onBuy: () => { if (isBarrel) deps.actions.upgradeBarrel(); else if (bp) deps.actions.build(props.id); },
    className: isBarrel ? 'blue' : undefined,
  }, deps);
  const actionWrap = el('div', { class: 'pk-g-bld-action', hidden: true }, action.el);
  root.append(actionWrap);
  /** @type {HTMLElement | null} */
  const actionLabel = action.el.querySelector('.pk-btn-label');

  /**
   * @param {AppState} s
   * @returns {{built: boolean, granted: boolean, level: number | null, cap: number, cost: number | null}}
   */
  const view = (s) => ({
    built: isBarrel || s.save.buildings.includes(props.id),
    granted: isBarrel || s.save.unlocked.blueprints.includes(props.id),
    level: isBarrel ? s.save.barrelLevel : null,
    cap: isBarrel ? barrelMaxLevel(deps.data, s.save) : 0,
    cost: isBarrel ? barrelNextCost(deps.data, s.save) : bp && !s.save.buildings.includes(props.id) ? bp.buildCostSeeds : null,
  });

  bag.add(deps.store.select(view, (v) => {
    root.classList.toggle('ghost', !v.built);
    badge.hidden = v.built;
    tag.classList.toggle('water', v.built);
    const name = deps.t(`buildings.${props.id}.name`);
    tag.textContent = v.built
      ? (v.level != null ? `${name} · ${deps.t('tower.permLevel', { level: v.level, cap: v.cap })}` : name)
      : deps.t('milestone.blueprint', { name });
    const showAction = isBarrel ? v.cost != null : v.granted && !v.built;
    actionWrap.hidden = !showAction;
    if (isBarrel && v.cost != null && actionLabel) actionLabel.textContent = deps.t('garden.upgradeBarrel', { cost: v.cost });
  }, {
    equals: (a, b) => a.built === b.built && a.granted === b.granted && a.level === b.level && a.cap === b.cap && a.cost === b.cost,
  }));

  return {
    el: root,
    destroy() { bag.dispose(); action.destroy(); root.remove(); },
  };
}