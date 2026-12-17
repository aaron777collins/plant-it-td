// Screen: Garden — the idle hub (garden-ui-mockup; STYLE_GUIDE §6: ONE painted scene, never a menu). The
// 1280x800 design layer (painted backdrop, raised beds, yard buildings) scales to fit the window; the HUD stays in
// screen space: Seeds/Water capsules + the live Water/h chip, the "My Garden" ribbon, a settings button, the
// tower-upgrade side panel (garden/panel.js: tracks + loadout) and the big Defend button. The root carries the
// kit's `pk` class (the mockup's #stage does too) so `.pk *{box-sizing:border-box}` sizes every kit component
// exactly as the mockup does. Beds open dialogs
// (garden/popovers.js: plant picker / finish-now / info); buildings build with Water/Seeds; visitGarden() clears
// withered on mount; the welcome-back card shows once per page load when boot found offline gains. Critters and
// drip particles are the fx/audio package's job — .garden-life is their seam. Entrance motion + the plants' sway
// live in garden.css (STYLE_GUIDE §5).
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
import { createNearbyListener, gardenEmitters, NEARBY_TICK_MS } from '../../audio/nearby.js';
/** @import { Screen } from '../router.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { Component } from '../dom.js' */
/** @import { SaveData } from '../../types/save.js' */

/** Design layer size (the mockup's #stage). */
const DESIGN_W = 1280;
const DESIGN_H = 800;
/** Locked beds previewed past the owned ones (the mockup shows a couple). */
const MAX_LOCKED_BEDS = 3;
/** The mockup's bed grid is 4x2 = 8 beds. Previewed locked beds stop at that footprint so the grid never flows
 *  into a third row that spills off the painted mulch bed onto the lawn; a save that already owns the full grid
 *  keeps one preview while plots remain buyable (the locked bed is the UI's only buyPlot affordance). */
const MOCKUP_BEDS = 8;
/** Screen-layer scale for the Rain Barrel drips (the prototype's 96/64 for the yard barrel sprite). */
const BARREL_DRIP_SCALE = 96 / 64;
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
 * The bed plan for a save: how many beds (owned + previewed locked), their positions, the next plot's price and
 * how deep the painted mulch bed must reach to cover the grid (scene.js stretches only past the mockup's bed
 * bottom, so two rows paint the mockup's scene byte-identically).
 * @param {import('../../data/gameData.js').GameData} data @param {SaveData} s
 * @returns {{owned: number, locked: number, cost: number | null, pos: Array<{x: number, y: number}>, coverY: number}}
 */
function bedPlan(data, s) {
  const owned = s.plots.length;
  const cost = nextPlotCost(data, s);
  const room = cost == null ? 0 : Math.max(0, plotCapacity(data, s) - owned);
  let locked = Math.min(MAX_LOCKED_BEDS, room);
  if (owned + locked > MOCKUP_BEDS) locked = Math.max(room > 0 ? 1 : 0, MOCKUP_BEDS - owned);
  const pos = bedLayout(owned + locked);
  const coverY = pos.length ? Math.max(...pos.map((p) => p.y)) + 148 : 0;   // lowest bed's bottom + its 12 px sprite overflow
  return { owned, locked, cost, pos, coverY };
}

/**
 * @param {UiDeps} deps
 * @returns {Screen}
 */
export function gardenScreen(deps) {
  const bag = new Disposer();
  /** Every store-subscribing widget this screen owns; destroy() disposes them all.
   * @type {Array<{destroy: () => void}>} */
  const widgets = [];
  const toasts = toast({}, deps);
  widgets.push(toasts);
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

  // The painted scene + design layer are built before the bed subscription below (it fires immediately) so
  // rebuildBeds can swap the scene in place once it is in the DOM.
  const initialPlan = bedPlan(deps.data, deps.store.get().save);
  /** Painted backdrop; replaced when the bed grid outgrows the mulch bed (gardenScene stretches to coverY). */
  let sceneEl = gardenScene(initialPlan.coverY);
  let sceneCover = initialPlan.coverY;
  const fitEl = el('div', { class: 'garden-fit' }, sceneEl, bedsEl, bldsEl,
    el('div', { class: 'garden-life', 'aria-hidden': 'true' }));

  /** Rebuild the bed grid whenever the plot count, capacity or next-plot price changes (buying a plot re-flows),
   *  stretching the painted mulch bed with it when the grid flows past the mockup's two rows. */
  const rebuildBeds = () => {
    for (const c of bedComps) c.destroy();
    bedComps = [];
    const { owned, locked, cost, pos, coverY } = bedPlan(deps.data, deps.store.get().save);
    if (coverY !== sceneCover) {
      const next = gardenScene(coverY);
      sceneEl.replaceWith(next);
      sceneEl = next;
      sceneCover = coverY;
    }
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
  /** The Rain Barrel element: anchors the barrel-drip particles (fx screen layer, drawn on the #fx overlay).
   * @type {HTMLElement | null} */
  let barrelEl = null;
  for (const b of BUILDINGS) {
    const c = building({ id: b.id }, deps);
    c.el.style.left = `${b.x}px`;
    c.el.style.top = `${b.y}px`;
    bldsEl.append(c.el);
    if (b.id === 'rain_barrel') barrelEl = c.el;
    bag.add(() => c.destroy());
  }
  const deco = el('div', {
    class: 'pk-g-bld g-deco',
    style: { left: '90px', top: '640px', width: '100px', height: '100px' },
    hidden: true,
  }, el('span', { class: 'spr' }, el('img', { alt: '', src: deps.sprites.dataUrl('deco_birdbath') ?? undefined })));
  bag.add(deps.store.select((s) => s.save.unlocked.cosmetics.includes('birdbath'), (v) => { deco.hidden = !v; }));
  bldsEl.append(deco);

  // --- HUD ---
  const rateText = el('span', {});
  bag.add(deps.store.select((s) => Math.round(waterRatePerHour(deps.data, s.save)), (v) => {
    rateText.textContent = `+${deps.format(v)} ${deps.t('currency.water')}/h`;
  }));
  const settingsBtn = roundButton({ kind: 'round', icon: 'icon_settings', onPress: () => deps.router.go('settings') }, deps);
  settingsBtn.el.setAttribute('aria-label', deps.t('menu.settings'));
  widgets.push(settingsBtn);

  const defendCourse = el('small', {});
  const defendBtn = el('button', {
    class: 'pk-defend',
    type: 'button',
    onclick: () => deps.router.go('mapSelect'),
  },
  el('img', { class: 'g-defend-ico', alt: '', src: deps.sprites.dataUrl('icon_map') ?? undefined }),
  el('div', {}, deps.t('menu.play'), defendCourse));
  bag.add(deps.store.select(frontier, (n) => { defendCourse.textContent = deps.courses(n).name; }));

  const panel = towerSidePanel(deps);
  widgets.push(panel);
  const capsules = [
    capsule({ icon: 'icon_seed', value: (s) => s.save.wallet.seeds, variant: 'seeds' }, deps),
    capsule({ icon: 'icon_water', value: (s) => s.save.wallet.water, variant: 'water' }, deps),
  ];
  widgets.push(...capsules);

  const root = el('div', { class: 'pk screen-garden' },
    fitEl,
    el('div', { class: 'g-hud-l' }, ...capsules.map((c) => c.el), el('span', { class: 'pk-chip' }, rateText)),
    el('div', { class: 'g-hud-c pk-wave' }, el('div', { class: 'pk-ribbon' }, deps.t('garden.title'))),
    el('div', { class: 'g-hud-r' }, settingsBtn.el),
    panel.el,
    defendBtn,
    toasts.el);

  /** @type {ResizeObserver | null} */
  let ro = null;

  // --- audio integration (audio/README.md) ---
  // Nearby ambience: listener = cursor in design px (mouse move) or the last touch point (press; kept 3 s after
  // the lift); emitters rebuilt ~every 100 ms. bindAudio stops nearby on screen changes.
  const nearby = createNearbyListener();
  let nearbyT = 0;   // ms since the last nearby refresh
  const pushNearby = () => {
    const s = deps.store.get().save;
    deps.audio.nearby(nearby.listener(), gardenEmitters({
      save: s,
      buildings: BUILDINGS,
      beds: bedLayout(s.plots.length),
      birdbath: deco.hidden ? null : { x: deco.offsetLeft + deco.offsetWidth / 2, y: deco.offsetTop + deco.offsetHeight / 2 },
    }));
  };
  /** Client px -> design-layer px (the fit layer is scaled to fit the window). @param {PointerEvent} e */
  const toDesign = (e) => {
    const r = fitEl.getBoundingClientRect();
    const k = r.width / DESIGN_W || 1;
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  };
  /** @param {PointerEvent} e */
  const onPointerMove = (e) => {
    if (e.pointerType !== 'mouse') return;   // touch tracks via pointerdown (the 3 s hold)
    const p = toDesign(e);
    nearby.mouse(p.x, p.y);
    pushNearby();
  };
  /** @param {PointerEvent} e */
  const onPointerDown = (e) => {
    const p = toDesign(e);
    nearby.touch(p.x, p.y);
    pushNearby();
  };

  return {
    mount(r) {
      // A neglected bed arrives withered: one 'wither' cue before visitGarden perks it up (audio/README.md item 1).
      if (deps.store.get().save.plots.some((p) => p.withered)) deps.audio.play('wither');
      deps.actions.visitGarden();          // withered plots perk up on a garden visit (sim rule)
      r.append(root);
      const rescale = () => {
        const scale = Math.min(window.innerWidth / DESIGN_W, window.innerHeight / DESIGN_H);
        fitEl.style.setProperty('--g-scale', String(scale));
      };
      rescale();
      ro = new ResizeObserver(rescale);
      ro.observe(r);
      root.addEventListener('pointermove', onPointerMove);
      root.addEventListener('pointerdown', onPointerDown);
      // Rain Barrel drips (audio/README.md item 1): one drop per barrel-drip interval on the fx screen layer, each
      // carrying its 'drip' sound via the emitter's onEmit hook. The 'garden:' key prefix survives bindParticles'
      // screen-change cleanup (which clears 'ui:' emitters); destroy() removes it.
      if (barrelEl) {
        deps.fx.attach('garden:barrel_drip', 'barrel_drip', deps.fx.anchor(barrelEl, 0.5, 0.5), {
          layer: 'screen',
          scale: BARREL_DRIP_SCALE,
          onEmit: () => deps.audio.play('drip'),
        });
      }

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
    frame(_alpha, frameDt) {
      nearbyT += frameDt * 1000;
      if (nearbyT >= NEARBY_TICK_MS) { nearbyT = 0; pushNearby(); }
    },
    destroy() {
      if (ro) ro.disconnect();
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerdown', onPointerDown);
      deps.fx.detach('garden:barrel_drip');
      for (const c of bedComps) c.destroy();
      for (const w of widgets) w.destroy();
      bag.dispose();
      root.remove();
    },
  };
}