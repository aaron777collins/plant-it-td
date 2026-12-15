// Course names ("Backyard Meadow", "Veggie Patch 2"...) from the biome cycle: biomes repeat every
// balance.courses.biomes.length courses and the loop number is appended once past the first cycle
// (balance.courses.naming). Deterministic by n; consumes no RNG draws (course.js calls it last anyway).
/** @import { GameData } from '../../data/gameData.js' */
/** @import { Rng } from '../../core/rng.js' */

/**
 * @param {GameData} data @param {number} n @param {Rng} rng  (unused: kept so the call site stays stream-safe)
 * @returns {string}
 */
export function courseName(data, n, rng) {
  void rng;
  /** @type {[string, string][]} */
  const biomes = data.raw.courses.biomes;
  const [, biomeName] = /** @type {[string, string]} */ (biomes[(n - 1) % biomes.length]);
  return n > biomes.length ? `${biomeName} ${Math.floor((n - 1) / biomes.length) + 1}` : biomeName;
}