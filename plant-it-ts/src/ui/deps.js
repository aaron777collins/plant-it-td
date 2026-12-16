// What every UI component and screen receives. Built once in app/boot.js.
/** @import { Store } from '../core/store.js' */
/** @import { AppState } from '../app/state.js' */
/** @import { EventBus } from '../core/events.js' */
/** @import { Translate } from '../data/strings.js' */
/** @import { SpriteCache } from '../render/spriteCache.js' */
/** @import { Audio } from '../audio/audio.js' */
/** @import { GameData } from '../data/gameData.js' */
/** @import { Actions } from '../actions/actions.js' */
/** @import { Router } from './router.js' */
/** @import { Course } from '../types/world.js' */
/** @import { ParticleSystem } from '../fx/particles.js' */

/**
 * @typedef {object} UiDeps
 * @property {Store<AppState>} store
 * @property {EventBus} events
 * @property {GameData} data
 * @property {Actions} actions     the only way UI changes game state
 * @property {Translate} t
 * @property {SpriteCache} sprites
 * @property {Audio} audio
 * @property {ParticleSystem} fx  particles (boot passes it; the match renderer draws through it, boot ticks it)
 * @property {Router} router
 * @property {(n: number) => string} format   compact numbers (1.2K, 3.4M)
 * @property {(n: number) => Course} courses  memoised course generator — the same cache the match uses (boot.js),
 *   so screens get identical deterministic courses without importing the sim
 */

export {};
