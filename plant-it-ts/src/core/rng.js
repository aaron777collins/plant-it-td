// Seeded RNG. Anything gameplay-relevant uses an Rng passed in by the caller (never Math.random), so matches and
// courses are reproducible for tests, balance bots and bug reports. Cosmetics (particles) may use Math.random.
//
// FROZEN: mulberry32 and hashCourse must stay bit-identical to the prototype (plant-it-td/src/core/rng.js and
// src/gen/course.js), or every generated course changes for every player. tests/rng.test.js pins known values.

/** Course seed salt. Never change after release. */
export const COURSE_SALT = 0x5eed;
/** XOR applied to the course seed for the separate route stream. Never change after release. */
export const ROUTE_STREAM = 0x2b0e7;

/**
 * @typedef {object} Rng
 * @property {() => number} next                 [0, 1)
 * @property {(lo: number, hi: number) => number} range   [lo, hi)
 * @property {(lo: number, hi: number) => number} int     [lo, hi] inclusive
 * @property {<T>(arr: readonly T[]) => T} pick
 * @property {(p: number) => boolean} chance
 * @property {() => number} state                current internal state (store it to resume)
 */

/**
 * mulberry32.
 * @param {number} seed
 * @returns {Rng}
 */
export function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * next()),
    pick(arr) {
      if (arr.length === 0) throw new Error('rng.pick on empty array');
      return /** @type {any} */ (arr[Math.floor(next() * arr.length)]);
    },
    chance: (p) => next() < p,
    state: () => a >>> 0,
  };
}

/**
 * Seed for course n.
 * @param {number} n
 */
export function hashCourse(n) {
  let h = (n ^ COURSE_SALT) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}
