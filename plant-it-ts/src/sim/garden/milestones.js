// Milestones every 5 courses from course 6: next pot skin or decoration + next blueprint (Aaron). When blueprints run out,
// the reward becomes a 2x 3-star Seed bonus (confirmed by design). Data: balance.courses.milestones / milestoneRewards.
import { todo } from '../../core/assert.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */

/** @param {GameData} data @param {number} n @returns {boolean} */
export function isMilestone(data, n) {
  return todo('sim/garden/milestones.isMilestone');
}

/** Grant the next cosmetic + blueprint. @param {GameData} data @param {SaveData} save @param {number} n
 * @returns {{save: SaveData, cosmetic: string | null, blueprint: string | null, bonusSeeds: number}} */
export function grantMilestone(data, save, n) {
  return todo('sim/garden/milestones.grantMilestone');
}
