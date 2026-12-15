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
 * Seeds earned. TODO(economy): port the prototype's src/td/match.js `seedsFor` exactly (wave share, star bonus,
 *   course seedMult, bloom courses, milestone bonus, 2x 3-star bonus when blueprints run out) and pin it with a test
 *   against the prototype's numbers for courses 1, 6, 15, 40.
 * @param {GameData} data
 * @param {{wavesCleared: number, stars: number, seedMult: number}} r
 */
export function seedsFor(data, r) {
  const sr = data.raw.economy.seedReward;
  return Math.round((sr.base + sr.perWave * r.wavesCleared + sr.perStar * r.stars) * r.seedMult);
}
