// The app-level reactive state. One store for the whole game; UI subscribes with selectors.
/** @import { SaveData } from '../types/save.js' */
/** @import { MatchPhase } from '../types/world.js' */

/**
 * Snapshot of the few match fields the DOM UI shows (published once per frame by the match screen; the canvas reads
 * the live Match directly).
 * @typedef {object} MatchHud
 * @property {number} courseN
 * @property {MatchPhase} phase
 * @property {number} sunlight
 * @property {number} hearts
 * @property {number} waveIndex
 * @property {number} waveTotal
 * @property {number} betweenT
 * @property {number} [waveProgress] 0..1 progress through the running wave (the match screen publishes it while
 *   a wave runs); the wave ribbon's bar uses it and falls back to phase maths when absent
 * @property {SelectedTowerHud | null} selected   the tower panel's data, null when nothing is selected
 * @property {string | null} placing
 * @property {boolean} lastHeart
 * @property {1 | 2 | 3} [speed]   the match screen's speed control (the speed round button's live label)
 * @property {boolean} [paused]    the match screen's pause state (pause overlay + the pause button's icon)
 */

/**
 * @typedef {object} SelectedTowerHud
 * @property {number} uid
 * @property {string} id
 * @property {number} tier
 * @property {import('../types/world.js').TargetMode} mode
 * @property {number} kills
 * @property {number | null} upgradeCost   null = fully grown
 * @property {number} sellValue
 * @property {{damage: number, fireRate: number, range: number}} stats
 * @property {{damage: number, fireRate: number, range: number} | null} next  stats after the next upgrade
 */

/**
 * @typedef {object} AppState
 * @property {SaveData} save
 * @property {number} now          epoch ms, ticked by the app every 250 ms so timers and affordability stay live
 * @property {MatchHud | null} match
 * @property {string} screen
 */

/**
 * Selectors: the UI's read-only view of state. Keep them pure and cheap; components pass them to store.select.
 * How much of a currency the player has right now. Every priced control derives its state from this.
 * @param {AppState} s @param {'seeds' | 'water' | 'sunlight'} currency
 */
export const have = (s, currency) => (currency === 'sunlight' ? (s.match?.sunlight ?? 0) : s.save.wallet[currency]);

/** @param {AppState} s @param {'seeds' | 'water' | 'sunlight'} currency @param {number | null} cost */
export const canAfford = (s, currency, cost) => cost != null && have(s, currency) >= cost;

/**
 * The player has something worth going back to: a planted plot, a course record, or any currency. The title screen
 * shows "My Garden" only once this is true (a fresh save has nothing to return to).
 * @param {AppState} s
 */
export const hasProgress = (s) =>
  s.save.plots.some((p) => p.plantId != null) ||
  Object.keys(s.save.courses).length > 0 ||
  s.save.wallet.seeds > 0 ||
  s.save.wallet.water > 0;

/**
 * Course n can be started right now. Mirrors actions.startMatch exactly (the source of truth): course 1 is always
 * open, otherwise the previous course needs at least one star.
 * @param {AppState} s @param {number} n
 */
export const courseUnlocked = (s, n) => n <= 1 || (s.save.courses[`course_${n - 1}`]?.stars ?? 0) > 0;

/**
 * The highest course the player can start: one past the highest starred course (course 1 until anything is starred).
 * @param {AppState} s @returns {number}
 */
export const frontier = (s) => {
  let cleared = 0;
  for (const [id, rec] of Object.entries(s.save.courses)) {
    const n = Number(id.slice('course_'.length));
    if (Number.isInteger(n) && n > cleared && rec.stars > 0) cleared = n;
  }
  return cleared + 1;
};
