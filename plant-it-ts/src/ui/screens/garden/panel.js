// The garden's tower-upgrade side panel (garden-ui-mockup's pk-side pk-panel): head in the selected tower's
// colours, its three upgrade tracks as trackButtons (actions.buyTrack — the only writer), and the tower
// collection below: one row per tower (portrait + name), locked rows greyed with the unlock hint, and a loadout
// chip per unlocked tower (actions.setLoadout — the match dock only places loadout towers, and mapSelect hands
// loadout picking to the garden). Selection is screen-local UI state; prices/levels live off the store.
import { el, Disposer } from '../../dom.js';
import { trackButton } from '../../components/trackButton.js';
/** @import { Component } from '../../dom.js' */
/** @import { UiDeps } from '../../deps.js' */

/**
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function towerSidePanel(deps) {
  const bag = new Disposer();
  const towerIds = deps.data.towers.map((t) => t.id);
  /** Selected tower id (UI state; starts at the first unlocked tower). @type {string | null} */
  let selected = towerIds.find((id) => deps.store.get().save.unlocked.towers.includes(id)) ?? null;

  const medal = el('img', { alt: '' });
  const title = el('div', { class: 'pk-title' });
  const role = el('div', { class: 'pk-role' });
  const head = el('div', { class: 'pk-head' },
    el('div', { class: 'pk-medal' }, medal),
    el('div', {}, title, role));
  const trackRow = el('div', { class: 'pk-tracks g-tracks' });
  const list = el('div', { class: 'g-trows' });
  const root = el('div', { class: 'pk-side pk-panel g-side' }, head,
    el('div', { class: 'pk-body' }, trackRow, list));

  /** @type {Array<{destroy: () => void}>} */
  let trackComps = [];

  /** Rebuild the track row + head for the selected tower. */
  const repaintSelection = () => {
    for (const c of trackComps) c.destroy();
    trackComps = [];
    if (selected == null) { head.hidden = true; trackRow.hidden = true; return; }
    head.hidden = false;
    trackRow.hidden = false;
    const url = deps.sprites.dataUrl(`tower_${selected}`);
    if (url) medal.src = url;
    head.setAttribute('data-tower', selected);
    title.textContent = deps.t(`towers.${selected}.name`);
    role.textContent = deps.t(`towers.${selected}.role`);
    for (const r of deps.data.researchFor(selected)) {
      const c = trackButton({
        towerId: selected,
        researchId: r.id,
        onBuy: () => deps.actions.buyTrack(r.id),
      }, deps);
      trackComps.push(c);
      trackRow.append(c.el);
    }
    // Row highlight follows the selection.
    for (const row of list.children) {
      row.classList.toggle('sel', /** @type {HTMLElement} */ (row).dataset.tower === selected);
    }
  };

  /** Toggle a tower in/out of the match loadout (actions.setLoadout validates the slot cap; denials toast).
   * @param {string} id */
  const toggleLoadout = (id) => {
    const s = deps.store.get().save;
    const lo = s.loadout.filter((x) => s.unlocked.towers.includes(x));
    deps.actions.setLoadout(lo.includes(id) ? lo.filter((x) => x !== id) : [...lo, id]);
  };

  /** One collection row: portrait + name (select) and the loadout chip (unlocked towers only).
   * @param {string} id @returns {HTMLElement} */
  const row = (id) => {
    const locked = !deps.store.get().save.unlocked.towers.includes(id);
    const main = el('button', {
      class: 'g-rowmain',
      type: 'button',
      disabled: locked,
      'aria-label': deps.t(`towers.${id}.name`),
      onclick: () => { selected = id; repaintSelection(); },
    },
    el('span', { class: 'por' }, el('img', { alt: '', src: deps.sprites.dataUrl(`tower_${id}`) ?? undefined })),
    el('span', { class: 'g-rowtext' },
      el('b', {}, deps.t(`towers.${id}.name`)),
      locked ? el('small', {}, deps.t('tower.locked')) : null));
    const chip = el('button', {
      class: 'pk-chip g-loadout',
      type: 'button',
      'aria-pressed': 'false',
      'aria-label': deps.t(`towers.${id}.name`),
      onclick: () => toggleLoadout(id),
    }, el('img', { alt: '', src: deps.sprites.dataUrl('icon_plus') ?? undefined }));
    const rowEl = el('div', { class: 'pk-trow g-trow', 'data-tower': id }, main, chip);
    // Loadout membership + locked state stay live (unlocking a tower flips its row mid-visit).
    bag.add(deps.store.select((s) => ({
      locked: !s.save.unlocked.towers.includes(id),
      inLoadout: s.save.loadout.includes(id) && s.save.unlocked.towers.includes(id),
    }), (v) => {
      rowEl.classList.toggle('lock', v.locked);
      main.disabled = v.locked;
      chip.hidden = v.locked;
      chip.setAttribute('aria-pressed', String(v.inLoadout));
      const url = deps.sprites.dataUrl(v.inLoadout ? 'icon_check' : 'icon_plus');
      const ico = /** @type {HTMLImageElement | null} */ (chip.querySelector('img'));
      if (ico && url) ico.src = url;
    }, { equals: (a, b) => a.locked === b.locked && a.inLoadout === b.inLoadout }));
    return rowEl;
  };

  list.replaceChildren(...towerIds.map(row));
  repaintSelection();

  return {
    el: root,
    destroy() {
      for (const c of trackComps) c.destroy();
      bag.dispose();
      root.remove();
    },
  };
}