// Waves for a course: threat budget -> pest groups, boss wave, lanes.
import { todo } from '../../core/assert.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { Rng } from '../../core/rng.js' */
/** @import { Wave } from '../../types/world.js' */
/** @import { CourseRules } from './rules.js' */
/** @import { RouteLayout } from './routes.js' */

/**
 * TODO(gen/waves): port the prototype's wave builder and `assignLanes`:
 *   - budget = waveBudget.base + perWave * i, pests priced by threatMult, maxTypeShareOfBudget, typesPerWave
 *   - pestPool unlocks by fromCourse; introWaves on early courses; armorWeightGrowthPerCourse
 *   - boss wave (bossWave) adds the Mole plus bossWaveAddsShare of adds; boss always uses lane 0
 *   - alt-entrance waves (one random lane) and split waves (all lanes, budget * splitBudgetMult, except boss)
 * @param {GameData} data @param {CourseRules} rules @param {RouteLayout} layout @param {Rng} rng
 * @returns {Wave[]}
 */
export function generateWaves(data, rules, layout, rng) {
  return todo('sim/gen/waves.generateWaves');
}
