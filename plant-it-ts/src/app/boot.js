// Composition root: the one place that creates every service and wires them together. Nothing else creates singletons.
// Order: data -> save (+ offline earnings) -> store -> events -> audio/fx/sprites -> actions -> router -> loop.
import { content } from '../data/content.js';
import { createGameData } from '../data/gameData.js';
import { createStrings } from '../data/strings.js';
import { createEventBus } from '../core/events.js';
import { createStore } from '../core/store.js';
import { createLoop } from '../core/loop.js';
import { freshSave, load } from '../core/storage.js';
import { createAudio, bindAudio } from '../audio/audio.js';
import { createActions } from '../actions/actions.js';
import { createRouter } from '../ui/router.js';
import { createSpriteCache } from '../render/spriteCache.js';
import { createParticles } from '../fx/particles.js';
import { titleScreen } from '../ui/screens/title.js';
import { gardenScreen } from '../ui/screens/garden.js';
import { mapSelectScreen } from '../ui/screens/mapSelect.js';
import { matchScreen } from '../ui/screens/match.js';
import { resultsScreen } from '../ui/screens/results.js';
import { settingsScreen } from '../ui/screens/settings.js';
/** @import { AppState } from './state.js' */
/** @import { UiDeps } from '../ui/deps.js' */

/**
 * Long-lived services shared by actions and UI.
 * @typedef {object} Services
 * @property {import('../data/gameData.js').GameData} data
 * @property {import('../core/events.js').EventBus} events
 * @property {import('../core/store.js').Store<AppState>} store
 * @property {import('../core/storage.js').StorageBackend} backend
 * @property {() => number} now
 */

/** @param {{root: HTMLElement, canvas: HTMLCanvasElement}} dom */
export function boot(dom) {
  const now = () => Date.now();
  const data = createGameData(content.balance);
  const t = createStrings(content.strings, { dev: __DEV__ });
  const events = createEventBus();
  const backend = window.localStorage;
  const defaults = freshSave({ startPlots: data.raw.garden.startPlots, starterTowers: data.starterTowers, now: now() });
  const { save } = load(backend, defaults);
  // TODO(app): apply offline earnings (sim/garden/offline.js) and show the welcome-back card on the title screen.
  const store = createStore(/** @type {AppState} */ ({ save, now: now(), match: null, screen: 'title' }));
  const audio = createAudio(() => store.get().save.settings);
  bindAudio(events, audio, (id) => data.enemy(id).traits.includes('boss'));
  const sprites = createSpriteCache(content.sprites(), content.potSkins());
  const fx = createParticles(content.particles, { reducedMotion: () => store.get().save.settings.reducedMotion });
  const actions = createActions({ data, events, store, backend, now });
  const format = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format;

  /** @type {UiDeps} */
  const deps = /** @type {any} */ ({ store, events, data, actions, t, sprites, audio, format, fx });
  const router = createRouter(dom.root, {
    title: () => titleScreen(deps),
    garden: () => gardenScreen(deps),
    mapSelect: () => mapSelectScreen(deps),
    match: () => matchScreen(deps),
    results: () => resultsScreen(deps),
    settings: () => settingsScreen(deps),
  }, (name) => { store.update((s) => ({ ...s, screen: name })); events.emit('screen', { name }); });
  deps.router = router;

  const loop = createLoop({
    step: (dt) => router.current()?.step?.(dt),
    render: (alpha, frameDt) => router.current()?.frame?.(alpha, frameDt),
  });
  // Keep `now` live so growth timers and affordability update without any screen polling.
  setInterval(() => store.update((s) => ({ ...s, now: now() })), 250);
  // TODO(app): autosave (debounced after actions, every 10 s, on visibilitychange hidden); suspend audio when hidden.
  router.go('title');
  loop.start();
}
