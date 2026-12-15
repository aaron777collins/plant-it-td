// What every sim function receives. Passing this explicitly (instead of reaching for globals) keeps the sim pure,
// deterministic and testable in Node: tests build a context from a fixture balance and a fixed seed.
/** @import { GameData } from '../data/gameData.js' */
/** @import { EventBus } from '../core/events.js' */
/** @import { Rng } from '../core/rng.js' */

/**
 * @typedef {object} SimContext
 * @property {GameData} data
 * @property {EventBus} events
 * @property {Rng} rng          gameplay randomness for this match (seeded)
 */

/**
 * Result of a player action. UI shows `reason` through strings (`deny.<reason>`) and plays the deny sound.
 * @template [T=void]
 * @typedef {{ok: true, value: T} | {ok: false, reason: 'sunlight' | 'water' | 'seeds' | 'tile' | 'loadout' | 'locked' | 'max' | 'invalid'}} Result
 */

/** @template T @param {T} value @returns {Result<T>} */
export const ok = (value) => ({ ok: true, value });
/** @param {Exclude<Result<any>, {ok: true}>['reason']} reason @returns {Result<any>} */
export const fail = (reason) => ({ ok: false, reason });
