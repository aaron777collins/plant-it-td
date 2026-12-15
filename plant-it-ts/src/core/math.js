// Small pure math helpers shared by sim and render. No game rules here.
/** @import { Vec } from '../types/world.js' */

/** @param {number} v @param {number} lo @param {number} hi */
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/**
 * Index access for indices the caller knows are in range (noUncheckedIndexedAccess would otherwise force a ??
 * on every hot-loop read). Do not use for user input.
 * @template T @param {readonly T[]} a @param {number} i @returns {T}
 */
export const at = (a, i) => /** @type {T} */ (a[i]);
/** @param {number} a @param {number} b @param {number} t */
export const lerp = (a, b, t) => a + (b - a) * t;
/** @param {Vec} a @param {Vec} b */
export const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
/** @param {Vec} a @param {Vec} b */
export const dist = (a, b) => Math.sqrt(dist2(a, b));
/** @param {Vec} a @param {Vec} b @param {number} r */
export const within = (a, b, r) => dist2(a, b) <= r * r;
