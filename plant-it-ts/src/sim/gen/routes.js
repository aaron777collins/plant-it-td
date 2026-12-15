// Route layout: the main path from an edge entrance to the bed, extra entrances that join it, and forks.
import { todo } from '../../core/assert.js';
/** @import { Rng } from '../../core/rng.js' */
/** @import { Route, Tile } from '../../types/world.js' */
/** @import { CourseRules } from './rules.js' */

/**
 * @typedef {object} RouteLayout
 * @property {Tile[]} entrances
 * @property {Tile} bed
 * @property {Route[]} routes   every distinct entrance -> bed path (forks expand into separate routes)
 * @property {Set<string>} pathCells  "x,y" keys, so terrain/decor stay off the path
 */

/**
 * TODO(gen/routes): port `genRoutes`, `link` (weighted random Dijkstra), `clean`, `buildRoutes` and the best-of-N retry
 *   that guarantees the exact entrance count. Requirements: routes never cross themselves, enough buildable cells next
 *   to every route, forks rejoin before the bed, all routes have similar length (within 20%).
 * @param {CourseRules} rules @param {Rng} rng
 * @returns {RouteLayout}
 */
export function generateRoutes(rules, rng) {
  return todo('sim/gen/routes.generateRoutes');
}
