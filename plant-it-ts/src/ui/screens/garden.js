// Screen: Garden — the idle hub (garden-ui-mockup; STYLE_GUIDE §6: ONE painted scene, never a menu). The
// 1280x800 design layer (painted backdrop, raised beds, yard buildings) scales to fit the window; the HUD stays in
// screen space: Seeds/Water capsules + the live Water/h chip, the "My Garden" ribbon, a settings button, the
// tower-upgrade side panel (garden/panel.js: tracks + loadout) and the big Defend button. Beds open dialogs
// (garden/popovers.js: plant picker / finish-now / info); buildings build with Water/Seeds; visitGarden() clears
// withered on mount; the welcome-back card shows once per page load when boot found offline gains. Critters and
// drip particles are the fx/audio package's job — .garden-life is their seam.
import '../../styles/screens/garden.css';
import { el, Disposer } from '../dom.js';
import { frontier } from '../../app/state.js';
import { capsule } from '../components/capsule.js';
import { plotTile } from '../components/plotTile.js';
import { building } from '../components/building.js';
import { roundButton } from '../components/roundButton.js';
import { toast } from '../components/toast.js';
import { modal } from '../components/modal.js';
import { bindDenyToasts } from '../deny.js';
import { gardenScene } from './garden/scene.js';
import { towerSidePanel } from './garden/panel.js';
import { openPlantPicker, openGrowingDialog, openPlotInfo } from './garden/popovers.js';
import { waterRatePerHour, plotCapacity, nextPlotCost } from './garden/rules.js';
/** @import { Screen } from '../router.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { Component } from '../dom.js' */

/** Design layer size (the mockup's #stage). */
const DESIGN_W = 1280;
const DESIGN_H = 800;
/** Locked beds previewed past the owned ones (the mockup shows a couple). */
const MAX_LOCKED_BEDS = 3;
/** Yard buildings in design-space px (mockup positions; blueprints stay ghosts until a milestone grants them). */
const BUILDINGS = [
  { id: 'rain_barrel', x: 56, y: 250 },
  { id: 'beehive', x: 46, y: 440 },
  { id: 'cold_frame', x: 240, y: 648 },
  { id: 'greenhouse', x: 392, y: 648 },
  { id: 'drip_irrigation', x: 544, y: 648 },
  { id: 'worm_bin', x: 696, y: 648 },
];

/** The welcome-back card shows once per page load (boot computes the offline gains once). */
let welcomed = false;

/**
 * Bed positions for `count` beds: the mockup's 4-per-row grid (136 px beds, 20 px gaps), compressed to fit when
 * Cold Frame/Greenhouse push past three rows.
 * @param {number} count @returns {Array<{x: number, y: number}>}
 */
function bedLayout(count) {
  const rows = Math.max(1, Math.ceil(count / 4));
  const rowH = rows <= 3 ? 178 : Math.floor((DESIGN_H - 8 - 236 - 136) / (rows - 1));
  return Array.from({ length: count }, (_, i) => ({ x: 204 + (i % 4) * 156, y: 236 + Math.floor(i / 4) * rowH }));
}

/**
 * @param {UiDeps} deps
 * @returns {Screen}
 */
export function gardenScreen(deps) {
  const bag = new Disposer();
  const toasts = toast({}, deps);
  bag.add(bindDenyToasts(toasts, deps));

  const bedsEl = el('div', { class: 'garden-beds' });
  const bldsEl = el('div', { class: 'garden-blds' });
  /** @type {Array<{destroy: () => void}>} */
  let bedComps = [];

  /** Open a modal dialog on this screen (the component closes itself; destroy() closes it with the screen).
   * @param {Component} m */
  const openDialog = (m) => { root.append(m.el); bag.add(() => m.destroy()); };

  /** Bed tap: picker (empty), watering can (growing), info (mature/withered — visitGarden clears withered).
   * @param {number} index */
  const tapPlot = (index) => {
    const plot = deps.store.get().save.plots[index];
    if (!plot?.plantId) openDialog(openPlantPicker(index, deps));
    else if (plot.withered || plot.mature) openDialog(openPlotInfo(index, deps));
    else openDialog(openGrowingDialog(index, deps));
  };

  /** Rebuild the bed grid whenever the plot count, capacity or next-plot price changes (buying a plot re-flows). */
  const rebuildBeds = () => {
    for (const c of bedComps) c.destroy();
    bedComps = [];
    const s = deps.store.get().save;
    const owned = s.plots.length;
    const cost = nextPlotCost(deps.data, s);
    const locked = cost == null ? 0 : Math.min(MAX_LOCKED_BEDS, plotCapacity(deps.data, s) - owned);
    const pos = bedLayout(owned + locked);
    bedsEl.replaceChildren();
    for (let i = 0; i < owned; i++) {
      const c = plotTile({ index: i, onTap: tapPlot }, deps);
      bedComps.push(c);
      const p = pos[i];
      if (!p) break;
      c.el.style.left = `${p.x}px`;
      c.el.style.top = `${p.y}px`;
      bedsEl.append(c.el);
    }
    for (let k = 0; cost != null && k < locked; k++) {
      const i = owned + k;
      const p = pos[i];
      if (!p) break;
      const bed = el('button', {
        class: 'pk-g-plot locked g-locked',
        type: 'button',
        'aria-label': deps.t('garden.unlockPlot', { cost: deps.format(cost) }),
        onclick: () => deps.actions.buyPlot(),
      },
      el('span', { class: 'spr' }, el('img', { alt: '', src: deps.sprites.dataUrl('ui_plot_locked') ?? undefined })),
      el('span', { class: 'pk-g-buy' }, el('img', { alt: '', src: deps.sprites.dataUrl('icon_seed') ?? undefined }), deps.format(cost)));
      bed.style.left = `${p.x}px`;
      bed.style.top = `${p.y}px`;
      bedsEl.append(bed);
    }
  };
  bag.add(deps.store.select((s) => `${s.save.plots.length}|${plotCapacity(deps.data, s.save)}|${nextPlotCost(deps.data, s.save) ?? 'x'}`, rebuildBeds));

  // --- buildings + decoration ---
  for (const b of BUILDINGS) {
    const c = building({ id: b.id }, deps);
    c.el.style.left = `${b.x}px`;
    c.el.style.top = `${b.y}px`;
    bldsEl.append(c.el);
    bag.add(() => c.destroy());
  }
  const deco = el('div', {
    class: 'pk-g-bld g-deco',
    style: { left: '90px', top: '640px', width: '100px', height: '100px' },
    hidden: true,
  }, el('span', { class: 'spr' }, el('img', { alt: '', src: deps.sprites.dataUrl('deco_birdbath') ?? undefined })));
  bag.add(deps.store.select((s) => s.save.unlocked.cosmetics.includes('birdbath'), (v) => { deco.hidden = !v; }));
  bldsEl.append(deco);

  const fitEl = el('div', { class: 'garden-fit' }, gardenScene(), bedsEl, bldsEl,
    el('div', { class: 'garden-life', 'aria-hidden': 'true' }));

  // --- HUD ---
  const rateText = el('span', {});
  bag.add(deps.store.select((s) => Math.round(waterRatePerHour(deps.data, s.save)), (v) => {
    rateText.textContent = `+${deps.format(v)} ${deps.t('currency.water')}/h`;
  }));
  const settingsBtn = roundButton({ kind: 'round', icon: 'icon_settings', onPress: () => deps.router.go('settings') }, deps);
  settingsBtn.el.setAttribute('aria-label', deps.t('menu.settings'));

  const defendCourse = el('small', {});
  const defendBtn = el('button', {
    class: 'pk-defend',
    type: 'button',
    onclick: () => deps.router.go('mapSelect'),
  },
  el('img', { class: 'g-defend-ico', alt: '', src: deps.sprites.dataUrl('icon_map') ?? undefined }),
  el('div', {}, deps.t('menu.play'), defendCourse));
  bag.add(deps.store.select(frontier, (n) => { defendCourse.textContent = deps.courses(n).name; }));

  const root = el('div', { class: 'screen-garden' },
    fitEl,
    el('div', { class: 'g-hud-l' },
      capsule({ icon: 'icon_seed', value: (s) => s.save.wallet.seeds, variant: 'seeds' }, deps).el,
      capsule({ icon: 'icon_water', value: (s) => s.save.wallet.water, variant: 'water' }, deps).el,
      el('span', { class: 'pk-chip' }, rateText)),
    el('div', { class: 'g-hud-c pk-wave' }, el('div', { class: 'pk-ribbon' }, deps.t('garden.title'))),
    el('div', { class: 'g-hud-r' }, settingsBtn.el),
    towerSidePanel(deps).el,
    defendBtn,
    toasts.el);

  /** @type {ResizeObserver | null} */
  let ro = null;

  return {
    mount(r) {
      deps.actions.visitGarden();          // withered plots perk up on a garden visit (sim rule)
      r.append(root);
      const rescale = () => {
        const scale = Math.min(window.innerWidth / DESIGN_W, window.innerHeight / DESIGN_H);
        fitEl.style.setProperty('--g-scale', String(scale));
      };
      rescale();
      ro = new ResizeObserver(rescale);
      ro.observe(r);

      // Welcome-back card: boot paid the offline gains; show what the garden collected while away (once per load).
      const w = deps.actions.welcome();
      if (w && !welcomed) {
        welcomed = true;
        // garden.welcomeBack names both currencies; the offline gains only ever pay Water (seeds come from
        // matches), so the Seeds figure is 0 until the gains model grows one.
        openDialog(modal({
          title: deps.t('menu.continue'),
          body: el('p', { class: 'g-pop-line' }, deps.t('garden.welcomeBack', { water: deps.format(w.water), seeds: '0' })),
          buttons: [{ label: deps.t('menu.continue'), primary: true, onPress: () => {} }],
        }, deps));
      }
    },
    destroy() {
      if (ro) ro.disconnect();
      bag.dispose();
      root.remove();
    },
  };
}