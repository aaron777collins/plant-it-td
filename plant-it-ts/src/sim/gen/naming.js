// Course names ("Clover Patch", "Muddy Bend"...) from balance.courses.naming word lists.
import { todo } from '../../core/assert.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { Rng } from '../../core/rng.js' */

/**
 * TODO(gen/naming): port from the prototype. Must not consume RNG draws in a way that changes other steps:
 *   call it last (it is, in course.js) or give it its own stream.
 * @param {GameData} data @param {number} n @param {Rng} rng
 * @returns {string}
 */
export function courseName(data, n, rng) {
  return todo('sim/gen/naming.courseName');
}
