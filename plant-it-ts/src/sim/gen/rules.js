// What course n allows. Reads balance.courses (design spec) and data.routes defaults.
import { todo } from '../../core/assert.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { Rng } from '../../core/rng.js' */

/**
 * @typedef {object} CourseRules
 * @property {number} n
 * @property {number} width          tiles
 * @property {number} height         tiles
 * @property {string} theme          balance.courses.themes[].id (never the same twice in a row)
 * @property {string} biome          balance.courses.biomes
 * @property {number} entrances      1 to course 5, 2 from 6, 3 from 15 (balance.courses.entrances)
 * @property {number} maxForks       0 before forkFromCourse (8)
 * @property {number} forkChance
 * @property {number} altEntranceWaveChance  ramps up with n
 * @property {number} splitWaveChance        from course 10
 * @property {boolean} bloom         bloom course (bonus seeds every bloomCourseEvery)
 * @property {boolean} milestone     milestone course (reward on first clear)
 * @property {{hp: number, sunlight: number, seeds: number}} mult  growth curves with softcap
 */

/**
 * TODO(gen/rules): port from the prototype (`routeRules`, `rampChance`, multipliers with softcap, theme choice that
 *   avoids repeating the previous course's theme). Pin with tests: entrance counts for n = 1, 5, 6, 14, 15, 300.
 * @param {GameData} data @param {number} n @param {Rng} rng
 * @returns {CourseRules}
 */
export function courseRules(data, n, rng) {
  return todo('sim/gen/rules.courseRules');
}
