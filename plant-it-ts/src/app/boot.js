// Composition root: the one place that creates every service and wires them together. Nothing else creates singletons.
// Order: data -> save (+ offline earnings) -> store -> events -> audio/fx/sprites -> actions -> router -> loop.
import { content } from '../data/content.js';
import { createGameData } from '../data/gameData.js';
import { createStrings } from '../data/strings.js';
import { createEventBus } from '../core/events.js';
import { createStore } from '../core/store.js';
import { createLoop } from '../core/loop.js';
import { freshSave, load } from '../core/storage.js';
import { offlineGains } from '../sim/garden/offline.js';
import { createAudio, bindAudio } from '../audio/audio.js';
import { createActions } from '../actions/actions.js';
import { createRouter } from '../ui/router.js';
import { createSpriteCache } from '../render/spriteCache.js';
import { createParticles, bindParticles } from '../fx/particles.js';
import { createCourseCache } from '../sim/gen/course.js';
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
 * @property {import('../types/save.js').SaveData} defaults   fresh-save template (importCode fills old saves with it)
 * @property {{water: number, seconds: number, cappedSeconds: number} | null} welcome   offline gains worth a welcome-back card
 */

/** @param {{root: HTMLElement, canvas: HTMLCanvasElement}} dom */
export function boot(dom) {
  const now = () => Date.now();
  const data = createGameData(content.balance);
  const t = createStrings(content.strings, { dev: __DEV__ });
  const events = createEventBus();
  const backend = window.localStorage;
  const defaults = freshSave({ startPlots: data.raw.garden.startPlots, starterTowers: data.starterTowers, now: now() });
  const { save: loaded } = load(backend, defaults);
  // Offline progress: growth matured while away, Water credited into the wallet (offlineGains pays it itself),
  // past-cap plots withered (cosmetic; the garden screen clears them via actions.visitGarden()).
  const gains = offlineGains(data, loaded, now());
  const welcome = gains.water > 0 || gains.matured.length
    ? { water: gains.water, seconds: gains.seconds, cappedSeconds: gains.cappedSeconds }
    : null;
  const store = createStore(/** @type {AppState} */ ({ save: gains.save, now: now(), match: null, screen: 'title' }));
  const audio = createAudio(() => store.get().save.settings);
  bindAudio(events, audio, (id) => data.enemy(id).isBoss);
  const sprites = createSpriteCache(content.sprites(), content.potSkins(), content.biomes);
  const fx = createParticles(content.particles, {
    reducedMotion: () => store.get().save.settings.reducedMotion,
    screenShake: () => store.get().save.settings.screenShake,
    sprites,
  });
  const actions = createActions({ data, events, store, backend, now, defaults, welcome });
  // Particle event wiring: texts anchor to the course (bed / map centre); the cloud fallback never double-emits
  // with the sim's own td:cloud.
  const course = createCourseCache(data);
  bindParticles(events, fx, content.particles, {
    getMatch: () => actions.liveMatch()?.state ?? null,
    getCourse: course,
    towerHasEffect: (id, type) => data.tower(id).effects.some((f) => f.type === type),
  });
  const format = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format;

  /** @type {UiDeps} */
  const deps = /** @type {any} */ ({ store, events, data, actions, t, sprites, audio, format, fx, courses: course });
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
    step: (dt) => {
      router.current()?.step?.(dt);
      const live = actions.liveMatch();
      if (live) fx.tickMatch(live.state, dt);   // cosmetic: status breaths, shrapnel pellets, projectile trails
    },
    render: (alpha, frameDt) => {
      fx.update(frameDt);
      router.current()?.frame?.(alpha, frameDt);
      fx.drawOverlay();   // screen-layer canvas (#fx): garden drips, UI-anchored bursts
    },
  });
  // Keep `now` live so growth timers and affordability update without any screen polling.
  setInterval(() => store.update((s) => ({ ...s, now: now() })), 250);
  // Growth maturity tick (emits garden:mature / unlock:tower); actions also ticks right after a rush.
  setInterval(() => actions.tick(), 1000);
  // Autosave lives in actions (persist debounced after every commit). On hide: flush + stop music, and pause a
  // running match through the loop (its setPaused is the app's one pause flow); the player resumes it. On return:
  // re-emit the screen event so bindAudio resumes the right track.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      actions.flush();
      audio.stopMusic(0.5);
      if (actions.liveMatch()) loop.setPaused(true);
    } else {
      events.emit('screen', { name: store.get().screen });
    }
  });
  router.go('title');
  loop.start();
}
