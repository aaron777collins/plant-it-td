// Terrain and decor around the routes: water ponds/streams, sand, stone patios, rocks, trees, bushes, flowers.
// Visual autotiling (masks + notches) is NOT done here; the renderer derives it from these cells (render/terrainTiles.js).
import { todo } from '../../core/assert.js';
/** @import { Rng } from '../../core/rng.js' */
/** @import { TerrainKind } from '../../types/world.js' */
/** @import { CourseRules } from './rules.js' */
/** @import { RouteLayout } from './routes.js' */

/** Which terrain kinds a tower can be planted on. */
export const BUILDABLE = /** @type {ReadonlySet<TerrainKind>} */ (new Set(['grass', 'sand']));

/**
 * TODO(gen/terrain): port the prototype's terrain blobs and decor scatter, then add what the prototype lacks:
 *   - bridges where a route crosses water (sprite tile_bridge_*; see assets/demo-map-long-bridge.png)
 *   - biome weights from balance.courses.biomes
 *   - keep a minimum count of buildable cells within range 3 of every route segment
 * @param {CourseRules} rules @param {RouteLayout} layout @param {Rng} rng
 * @returns {{cells: TerrainKind[][], decor: string[][]}}
 */
export function generateTerrain(rules, layout, rng) {
  return todo('sim/gen/terrain.generateTerrain');
}
