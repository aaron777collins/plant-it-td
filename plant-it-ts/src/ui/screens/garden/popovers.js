// Plot dialogs: the three tap outcomes on a garden bed. Plants are perennial (sim/garden: never harvested), so a
// mature bed's dialog is informational ("Fully grown! Making Water"); a growing bed offers the watering can
// (actions.rush) with its live price; an empty bed opens the seed picker (actions.plant). All are the modal
// component — never window.confirm — and every priced control keeps its live affordability (priceButton pattern).
import { el, Disposer } from '../../dom.js';
import { modal } from '../../components/modal.js';
import { priceButton } from '../../components/priceButton.js';
import { have } from '../../../app/state.js';
import { packetSeedCost, packetGrowSeconds, plantUnlocked, formatDuration, rushCost, growthProgress } from './rules.js';
/** @import { UiDeps } from '../../deps.js' */
/** @import { Component } from '../../dom.js' */
/** @import { Plot } from '../../../types/save.js' */

/**
 * Seed picker for an empty bed: every plant whose course requirement is cleared, with its live Seeds price
 * (repeat plantings cost more) and grow time. Planting closes the dialog; a denial keeps it open (toast + sound).
 * @param {number} index @param {UiDeps} deps @returns {Component}
 */
export function openPlantPicker(index, deps) {
  const save0 = deps.store.get().save;
  const rows = deps.data.plants.filter((p) => plantUnlocked(deps.data, save0, p.id)).map((plant) => {
    const buy = priceButton({
      label: deps.t('garden.plant'),
      currency: 'seeds',
      cost: (s) => packetSeedCost(deps.data, s.save, plant.id),
      onBuy: () => {
        if (deps.actions.plant(index, plant.id).ok) m.destroy();
      },
    }, deps);
    return el('div', { class: 'g-pickrow' },
      el('img', { class: 'g-pick-ico', alt: '', src: deps.sprites.dataUrl(`tower_${plant.id}`) ?? undefined }),
      el('div', { class: 'g-pick-info' },
        el('b', {}, deps.t(`towers.${plant.id}.name`)),
        el('span', {}, formatDuration(packetGrowSeconds(deps.data, deps.store.get().save, plant.id)))),
      buy.el);
  });
  const m = modal({
    title: deps.t('garden.chooseSeed'),
    body: el('div', { class: 'g-picker' }, ...rows),
    buttons: [{ label: deps.t('menu.back'), onPress: () => {} }],
  }, deps);
  return m;
}

/**
 * Growing bed: progress + countdown (live off store.now) and the watering-can button with its live Water price
 * (the cost shrinks as the plant grows). Rushing closes the dialog on success.
 * @param {number} index @param {UiDeps} deps @returns {Component}
 */
export function openGrowingDialog(index, deps) {
  const bag = new Disposer();
  const plot0 = deps.store.get().save.plots[index];
  const name = plot0?.plantId ? deps.t(`towers.${plot0.plantId}.name`) : '';
  const line = el('p', { class: 'g-pop-line' });
  const barFill = el('i');
  const bar = el('div', { class: 'pk-g-prog' }, barFill);
  const label = el('span', { class: 'pk-btn-label' });
  const price = el('span', { class: 'pk-price' },
    el('img', { class: 'pk-price-ico', alt: '', src: deps.sprites.dataUrl('icon_water') ?? undefined }),
    el('span', { class: 'pk-price-amount' }));
  const amount = /** @type {HTMLElement} */ (price.querySelector('.pk-price-amount'));
  const finish = el('button', {
    class: 'pk-btn blue g-finish',
    type: 'button',
    onclick: () => { if (deps.actions.rush(index).ok) m.destroy(); },
  }, el('img', { class: 'g-finish-ico', alt: '', src: deps.sprites.dataUrl('icon_watering_can') ?? undefined }), label, price);

  // Live: progress %, countdown text and the watering-can price (all derive from store.now + the plot).
  bag.add(deps.store.select((s) => {
    const plot = s.save.plots[index];
    if (!plot?.plantId) return 'gone';
    const p = growthProgress(plot, s.now);
    const secs = Math.max(0, Math.ceil(plot.growSeconds * (1 - p)));
    return `${Math.round(p * 100)}|${secs}|${rushCost(deps.data, s.save, index, s.now)}|${have(s, 'water')}`;
  }, (key) => {
    const s = deps.store.get();
    const plot = s.save.plots[index];
    if (!plot?.plantId) return;
    const p = growthProgress(plot, s.now);
    line.textContent = deps.t('garden.growing', { time: formatDuration(plot.growSeconds * (1 - p)) });
    barFill.style.width = `${Math.round(p * 100)}%`;
    const cost = rushCost(deps.data, s.save, index, s.now);
    label.textContent = deps.t('garden.wateringCan', { cost: String(cost) });
    amount.textContent = deps.format(cost);
    finish.disabled = have(s, 'water') < cost;
    finish.classList.toggle('is-poor', have(s, 'water') < cost);
  }, { equals: (a, b) => a === b }));

  const m = modal({
    title: name,
    body: el('div', {}, line, bar, el('div', { class: 'pk-g-row' }, finish)),
    buttons: [{ label: deps.t('menu.back'), onPress: () => {} }],
  }, deps);
  return { el: m.el, destroy() { bag.dispose(); m.destroy(); } };
}

/**
 * Informational dialog for a mature bed ("Fully grown! Making Water") or a withered one ("It will perk up when
 * you visit" — actions.visitGarden() clears withered on every garden visit).
 * @param {number} index @param {UiDeps} deps @returns {Component}
 */
export function openPlotInfo(index, deps) {
  /** @type {Plot | undefined} */
  const plot = deps.store.get().save.plots[index];
  const name = plot?.plantId ? deps.t(`towers.${plot.plantId}.name`) : '';
  const body = plot?.withered ? deps.t('garden.withered') : deps.t('garden.ready');
  return modal({
    title: name,
    body: el('p', { class: 'g-pop-line' }, body),
    buttons: [{ label: deps.t('menu.back'), onPress: () => {} }],
  }, deps);
}