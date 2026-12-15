// The typed event map. Every event in the game is listed here; src/core/events.js only accepts these names.
// Sim emits facts ("td:kill"); audio, particles and UI listen. The sim never calls audio/DOM directly.
/** @import { Tower, Enemy, Vec } from './world.js' */

/**
 * @typedef {{
 *   'currency': {key: 'seeds' | 'water', amount: number, total: number},
 *   'garden:planted': {plot: number, plantId: string},
 *   'garden:mature': {plot: number, plantId: string},
 *   'garden:rush': {plot: number, water: number},
 *   'garden:build': {id: string},
 *   'unlock:tower': {towerId: string},
 *   'milestone': {course: number, cosmetic: string | null, blueprint: string | null, bonusSeeds: number},
 *   'match:start': {courseN: number},
 *   'match:wave': {index: number, total: number},
 *   'match:waveCleared': {index: number, bonus: number},
 *   'match:heartRestored': {hearts: number, amount: number},
 *   'match:lastHeart': {on: boolean},
 *   'match:end': {courseN: number, won: boolean, stars: number, seeds: number, wavesCleared: number},
 *   'td:place': {tower: Tower},
 *   'td:sell': {tower: Tower, refund: number},
 *   'td:upgrade': {tower: Tower},
 *   'td:shoot': {tower: Tower, target: Enemy},
 *   'td:hit': {enemy: Enemy, damage: number, pos: Vec, armored: boolean},
 *   'td:kill': {enemy: Enemy, reward: number},
 *   'td:leak': {enemy: Enemy, hearts: number},
 *   'td:spawn': {enemy: Enemy},
 *   'td:burrow': {enemy: Enemy, down: boolean},
 *   'td:impact': {pos: Vec, splash: number, kind: string},
 *   'td:cloud': {pos: Vec, r: number, duration: number, kind: string},
 *   'ui:deny': {reason: 'sunlight' | 'water' | 'seeds' | 'tile' | 'loadout' | 'locked' | 'max' | 'invalid'},
 *   'screen': {name: string},
 *   'save': {},
 * }} GameEvents
 */

/** @typedef {keyof GameEvents} EventName */

export {};
