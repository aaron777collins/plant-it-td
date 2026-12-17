// Screen: Match: the full-bleed #world canvas (renderer + camera + input) with the DOM HUD around it — top bar
// (hearts/sunlight/seeds capsules, wave ribbon, send-early/speed/pause/menu round buttons), the seed-packet dock
// at the bottom and the tower panel on the right when a tower is selected. The live Match lives in actions (the sim
// mutates it outside the store): this screen drives it through actions.stepMatch at `speed` steps per fixed step,
// publishes a MatchHud snapshot once per frame (actions.updateMatchHud) and draws through the renderer with the
// camera excluding the HUD strips (match.css insets #world while data-screen="match"). Match end (won/lost) routes
// to results, where actions' match:end subscription has already recorded the payout.
import '../../styles/screens/match.css';
import { el, Disposer } from '../dom.js';
import { attachInput } from '../../core/input.js';
import { createRenderer, TILE } from '../../render/renderer.js';
import { createCamera, clampCamera, pan, screenToWorld, zoomAt } from '../../render/camera.js';
import { content } from '../../data/content.js';
import { capsule } from '../components/capsule.js';
import { waveRibbon } from '../components/waveRibbon.js';
import { seedPacketDock } from '../components/seedPacketDock.js';
import { towerPanel } from '../components/towerPanel.js';
import { roundButton } from '../components/roundButton.js';
import { toast } from '../components/toast.js';
import { modal } from '../components/modal.js';
import { bindDenyToasts } from '../deny.js';
import { buildMatchHud } from './match/matchHud.js';
import { createNearbyListener, matchEmitters, NEARBY_TICK_MS } from '../../audio/nearby.js';
/** @import { Screen } from '../router.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { Match } from '../../sim/td/match.js' */
/** @import { Camera } from '../../render/camera.js' */

/** Keyboard pan step in screen px (arrow keys). */
const PAN_STEP = 36;

/**
 * @param {UiDeps} deps
 * @returns {Screen}
 */
export function matchScreen(deps) {
  const bag = new Disposer();
  const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('world'));
  canvas.tabIndex = 0;   // the canvas owns the game keys (input.js attaches keydown to it)
  const renderer = createRenderer(canvas);

  /** @type {Match | null} */
  let live = null;
  /** @type {Camera | null} */
  let camera = null;
  let selectedUid = /** @type {number | null} */ (null);
  /** @type {string | null} */
  let placing = null;
  /** @type {{tx: number, ty: number} | null} */
  let hover = null;
  /** @type {1 | 2 | 3} */
  let speed = deps.store.get().save.settings.speedDefault;
  let paused = false;
  let ended = false;
  let clock = 0;
  /** @type {(() => void) | null} */
  let detachInput = null;
  /** @type {ResizeObserver | null} */
  let ro = null;

  const towerIds = deps.data.towers.map((t) => t.id);
  /** Every store-subscribing widget this screen owns; destroy() disposes them all.
   * @type {Array<{destroy: () => void}>} */
  const widgets = [];
  const toasts = toast({}, deps);
  widgets.push(toasts);
  bag.add(bindDenyToasts(toasts, deps));

  // --- nearby ambience (audio/README.md item 2) ---
  // Listener = cursor world px (hover) or last touch point (tap; kept 3 s after the finger lifts). Emitters are
  // rebuilt from the live match ~every 100 ms and on pointer moves; bindAudio stops nearby on screen changes.
  const nearby = createNearbyListener();
  /** Sunburst Daisy aim memory for the "turning" condition (uid -> last aim). @type {Map<number, number>} */
  const daisyAims = new Map();
  let nearbyT = 0;   // ms since the last nearby refresh
  const pushNearby = () => {
    if (!live) return;
    deps.audio.nearby(nearby.listener(), matchEmitters(live, daisyAims));
  };

  // --- HUD ---
  const sendWrap = el('div', { class: 'match-send', hidden: true });
  const sendBtn = roundButton({
    kind: 'go',
    label: (s) => {
      const m = s.match;
      if (!m) return '';
      if (m.phase === 'build') return deps.t('match.start');
      const pct = Math.round(deps.data.raw.economy.callEarlyBonus * 100);
      return deps.t('hud.nextWaveEarly', { bonus: `${pct}%` });
    },
    onPress: () => {
      // "Send early" horn (audio/README.md item 1); the plain build-phase Start stays silent — wave_start covers it.
      const phase = deps.store.get().match?.phase;
      if (phase != null && phase !== 'build') deps.audio.play('send_early');
      deps.actions.nextWave();
    },
  }, deps);
  sendWrap.append(sendBtn.el);
  widgets.push(sendBtn);
  bag.add(deps.store.select(
    (s) => s.match?.phase === 'build' || s.match?.phase === 'between',
    (v) => { sendWrap.hidden = !v; },
  ));

  const speedBtn = roundButton({
    kind: 'round',
    label: (s) => `${s.match?.speed ?? 1}x`,
    onPress: () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; },
  }, deps);
  widgets.push(speedBtn);

  const pauseBtn = roundButton({ kind: 'round', icon: 'icon_pause', onPress: () => { paused = !paused; } }, deps);
  widgets.push(pauseBtn);
  pauseBtn.el.setAttribute('aria-label', deps.t('hud.pause'));
  const pauseIco = /** @type {HTMLImageElement | null} */ (pauseBtn.el.querySelector('.pk-round-ico'));
  const pausedOverlay = el('div', {
    class: 'match-paused',
    hidden: true,
    onclick: () => { paused = false; },
  }, el('div', { class: 'pk-ribbon match-paused-text' }, deps.t('hud.pause')));
  bag.add(deps.store.select((s) => s.match?.paused ?? false, (v) => {
    pausedOverlay.hidden = !v;
    if (pauseIco) {
      const url = deps.sprites.dataUrl(v ? 'icon_play' : 'icon_pause');
      if (url) pauseIco.src = url;
    }
  }));

  const menuBtn = roundButton({
    kind: 'round',
    icon: 'icon_menu',
    onPress: () => {
      const m = modal({
        title: deps.t('menu.quit'),
        body: el('div', { class: 'match-quit-body' }),
        buttons: [
          {
            label: deps.t('menu.quit'),
            primary: true,
            onPress: () => { deps.actions.quitMatch(); deps.router.go('results'); },
          },
          { label: deps.t('menu.back'), onPress: () => {} },
        ],
      }, deps);
      root.append(m.el);
      bag.add(() => m.destroy());
    },
  }, deps);
  menuBtn.el.setAttribute('aria-label', deps.t('menu.quit'));
  widgets.push(menuBtn);

  const dock = seedPacketDock({ towers: towerIds, onPick: pick }, deps);
  const panel = towerPanel({ onClose: () => { selectedUid = null; } }, deps);
  widgets.push(dock, panel);

  const ribbon = waveRibbon({}, deps);
  widgets.push(ribbon);
  const capsules = [
    capsule({ icon: 'icon_health', value: (s) => s.match?.hearts ?? 0, variant: 'hearts' }, deps),
    capsule({ icon: 'icon_sunlight', value: (s) => s.match?.sunlight ?? 0, variant: 'sun' }, deps),
    capsule({ icon: 'icon_seed', value: (s) => s.save.wallet.seeds, variant: 'seeds' }, deps),
  ];
  widgets.push(...capsules);

  const root = el('div', {
    class: 'screen-match',
    // HUD clicks must not steal the game keys: hand focus back to the canvas (it owns the key intents).
    onclick: () => canvas.focus({ preventScroll: true }),
  },
  el('div', { class: 'match-top' },
    el('div', { class: 'match-caps' }, ...capsules.map((c) => c.el)),
    el('div', { class: 'match-wave' }, ribbon.el),
    el('div', { class: 'match-controls' }, sendWrap, speedBtn.el, pauseBtn.el, menuBtn.el)),
  el('div', { class: 'match-dock' }, dock.el),
  el('div', { class: 'match-panel' }, panel.el),
  pausedOverlay,
  toasts.el);

  /** Pick a seed packet (dock tap or Digit1..6): toggle it as the tower being placed. Towers outside the match
   * loadout cannot be placed — say so instead of showing a ghost that rejects every tile.
   * @param {string} towerId */
  function pick(towerId) {
    if (!live) return;
    if (!live.state.loadout.includes(towerId)) { toasts.show(deps.t('tower.locked')); return; }
    placing = placing === towerId ? null : towerId;
    if (placing) selectedUid = null;
  }

  /** @param {string} code */
  function onKey(code) {
    if (code.startsWith('Digit')) {
      const tower = towerIds[Number(code.slice(5)) - 1];
      if (tower) pick(tower);
    } else if (code === 'Space') {
      deps.actions.nextWave();
    } else if (code === 'Escape') {
      if (selectedUid != null) selectedUid = null;
      else placing = null;
    } else if (code === 'KeyP') {
      paused = !paused;
    } else if (code === 'KeyF') {
      speed = speed === 1 ? 2 : speed === 2 ? 3 : 1;
    } else if (code === 'ArrowRight') camera = camera && pan(camera, -PAN_STEP, 0);
    else if (code === 'ArrowLeft') camera = camera && pan(camera, PAN_STEP, 0);
    else if (code === 'ArrowDown') camera = camera && pan(camera, 0, -PAN_STEP);
    else if (code === 'ArrowUp') camera = camera && pan(camera, 0, PAN_STEP);
  }

  return {
    mount(r, params) {
      const courseN = Number(params.course ?? 1);
      live = deps.actions.liveMatch();
      if (!live || live.state.courseN !== courseN) {
        deps.actions.startMatch(courseN);
        live = deps.actions.liveMatch();
      }
      if (!live) {
        // startMatch refused (locked/invalid): keep the player moving instead of stranding them here.
        r.append(el('div', { class: 'screen-match' }, el('button', {
          class: 'pk-btn match-fallback',
          type: 'button',
          onclick: () => deps.router.go('mapSelect'),
        }, deps.t('menu.back'))));
        return;
      }

      r.append(root);
      const size = renderer.resize();
      const course = live.course;
      camera = createCamera(course.width * TILE, course.height * TILE, size.w, size.h);
      deps.actions.updateMatchHud(buildMatchHud(live, deps.data, { selectedUid, placing, speed, paused }));
      canvas.focus({ preventScroll: true });

      detachInput = attachInput(canvas, (intent) => {
        if (!live || !camera) return;
        if (intent.type === 'tap') {
          const w = screenToWorld(camera, intent.sx, intent.sy);
          const tx = Math.floor(w.x / TILE);
          const ty = Math.floor(w.y / TILE);
          if (placing) deps.actions.placeTower(placing, tx, ty);   // stays placed for rapid planting; denies toast
          else {
            const tower = live.state.towers.find((t) => t.tx === tx && t.ty === ty);
            selectedUid = tower ? tower.uid : null;
          }
          nearby.touch(w.x, w.y);   // the tap point is the touch listener until 3 s after the lift
          pushNearby();
        } else if (intent.type === 'hover') {
          const w = screenToWorld(camera, intent.sx, intent.sy);
          const tx = Math.floor(w.x / TILE);
          const ty = Math.floor(w.y / TILE);
          hover = tx >= 0 && ty >= 0 && tx < course.width && ty < course.height ? { tx, ty } : null;
          nearby.mouse(w.x, w.y);
          pushNearby();
        } else if (intent.type === 'pan') {
          camera = pan(camera, intent.dx, intent.dy);
        } else if (intent.type === 'zoom') {
          camera = intent.factor === 0
            ? createCamera(course.width * TILE, course.height * TILE, camera.viewW, camera.viewH)
            : zoomAt(camera, intent.factor, intent.sx, intent.sy);
        } else if (intent.type === 'key') {
          onKey(intent.code);
        }
      });

      // The play area follows the window: keep the camera's view box in step with the canvas (centre preserved).
      ro = new ResizeObserver(() => {
        const next = renderer.resize();
        if (camera) camera = clampCamera({ ...camera, viewW: next.w, viewH: next.h });
      });
      ro.observe(canvas);
    },

    step(dt) {
      if (!live || paused || ended) return;
      for (let i = 0; i < speed; i++) deps.actions.stepMatch(dt);
      const phase = live.state.phase;
      if (phase === 'won' || phase === 'lost' || phase === 'over') {
        ended = true;                                   // finishMatch already emitted match:end (actions recorded it)
        deps.router.go('results');
      }
    },

    frame(alpha, frameDt) {
      if (!live || !camera) return;
      clock += frameDt;
      nearbyT += frameDt * 1000;
      if (nearbyT >= NEARBY_TICK_MS) { nearbyT = 0; pushNearby(); }
      deps.actions.updateMatchHud(buildMatchHud(live, deps.data, { selectedUid, placing, speed, paused }));
      renderer.draw({
        match: live,
        sprites: deps.sprites,
        fx: deps.fx,
        alpha,
        time: clock,
        biomes: content.biomes,
        ui: { selectedUid, hover, placing },
      }, camera);
    },

    destroy() {
      if (detachInput) detachInput();
      if (ro) ro.disconnect();
      for (const w of widgets) w.destroy();
      bag.dispose();
      root.remove();
      deps.actions.updateMatchHud(null);
    },
  };
}