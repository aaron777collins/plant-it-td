// Per-match grid built from a Course: buildable cells, occupancy, and route geometry (distance <-> position).
import { todo } from '../../core/assert.js';
/** @import { Course, Vec } from '../../types/world.js' */

/**
 * @typedef {object} RouteGeometry
 * @property {Vec[]} points     tile centres along the route
 * @property {number[]} cum     cumulative distance at each point
 * @property {number} length    total ground distance
 * @property {number} flyLength straight-line distance entrance -> bed (flying pests)
 * @property {Vec} spawn
 */

/**
 * @typedef {object} Grid
 * @property {number} width
 * @property {number} height
 * @property {RouteGeometry[]} routes
 * @property {(tx: number, ty: number) => boolean} buildable  terrain allows it AND no tower there
 * @property {(tx: number, ty: number, occupied: boolean) => void} setOccupied
 * @property {(route: number, d: number) => Vec} pointAt      ground position after d tiles
 * @property {(route: number, d: number) => Vec} flyPointAt   flying position after d tiles
 * @property {(lane: number) => number[]} routesFrom          route indices that start at entrance `lane`
 */

/**
 * TODO(td/grid): port plant-it-td/src/td/grid.js (`create`, `fromRoutes`, `finish`, `pointAt`, `flyPointAt`).
 *   pointAt must be O(log n) (binary search on cum), it runs for every pest every step.
 * @param {Course} course
 * @returns {Grid}
 */
export function createGrid(course) {
  return todo('sim/td/grid.createGrid');
}
