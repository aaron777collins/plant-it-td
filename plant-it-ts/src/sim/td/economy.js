// Match economy rules: costs, refunds, rewards, stars, seeds. Pure functions of data + state; no side effects.
/** @import { GameData } from '../../data/gameData.js' */
/** @import { Tower } from '../../types/world.js' */

/** Sunlight to place a tower. @param {GameData} data @param {string} towerId */
export const placeCost = (data, towerId) => data.tower(towerId).cost;

/**
 * Sunlight for the next tier, or null when fully grown.
 * @param {GameData} data @param {Tower} tower
 * @returns {number | null}
 */
export function upgradeCost(data, tower) {
  const tier = data.tower(tower.id).tiers[tower.tier - 1];
  return tier ? tier.cost : null;
}

/** Refund when dug up: economy.sellRefund of everything spent. @param {GameData} data @param {Tower} tower */
export const sellValue = (data, tower) => Math.floor(tower.spent * data.raw.economy.sellRefund);

/**
 * Stars for a finished match from hearts left. economy.stars: {"1": "win", "2": minHearts, "3": minHearts}.
 * @param {GameData} data @param {boolean} won @param {number} hearts
 * @returns {0 | 1 | 2 | 3}
 */
export function starsFor(data, won, hearts) {
  if (!won) return 0;
  const s = data.raw.economy.stars;
  if (hearts >= s['3']) return 3;
  if (hearts >= s['2']) return 2;
  return 1;
}

/**
 * Seeds earned: (base + perWave x wavesCleared + perStar x stars) x course seed mult. Losses pay too (no stars).
 * economy.seedReward.stageMult is NOT used (the prototype multiplies by the course's own seedMult instead, which
 * already includes bloom courses); milestone bonusSeeds and the 2x-3-star-when-blueprints-run-out rule live in
 * garden/progression.recordMatch. Pinned by tests/td.test.js against the prototype's numbers: course 1 3-star win
 * = (20 + 3x10 + 5x3) x 1 = 65; course 1 loss on wave 5 = 20 + 3x4 = 32.
 * @param {GameData} data
 * @param {{wavesCleared: number, stars: number, seedMult: number}} r
 */
export function seedsFor(data, r) {
  const sr = data.raw.economy.seedReward;
  return Math.round((sr.base + sr.perWave * r.wavesCleared + sr.perStar * r.stars) * r.seedMult);
}
