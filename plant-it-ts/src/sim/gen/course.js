// Course generator entry point: course number -> Course. Deterministic and infinite (Aaron: "basically infinite").
// Pipeline (each step its own module, each pure and seeded):
//   1. rules.js      what course n allows (size, theme, entrances, forks, multipliers) from balance.courses
//   2. routes.js     main route + extra entrances + forks (separate RNG stream: hashCourse(n) ^ ROUTE_STREAM)
//   3. terrain.js    water/sand/stone blobs, rocks, decor, bridges, kept off the routes
//   4. waves.js      wave list from the threat budget, lanes per wave (alt-entrance and split waves)
//   5. naming.js     course name from the biome cycle
// Layout steps 2-3 run in a best-of-N retry (the prototype's generate() loop): keep the first layout that is
// playable AND has every entrance the design asks for, else the best-scoring one.
import { assert } from '../../core/assert.js';
import { createRng, hashCourse, ROUTE_STREAM } from '../../core/rng.js';
import { courseRules } from './rules.js';
import { generateRoutes } from './routes.js';
import { countBuildableNear, generateTerrain } from './terrain.js';
import { generateWaves } from './waves.js';
import { courseName } from './naming.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { Course } from '../../types/world.js' */

/**
 * @param {GameData} data
 * @param {number} n  course number, 1-based, unbounded
 * @returns {Course}
 */
export function generateCourse(data, n) {
  if (!Number.isInteger(n) || n < 1) throw new Error(`course number must be a positive integer, got ${n}`);
  const seed = hashCourse(n);
  const rng = createRng(seed);
  const routeRng = createRng(seed ^ ROUTE_STREAM);
  const rules = courseRules(data, n);
  /** @type {{score: number, layout: import('./routes.js').RouteLayout, terrain: import('./terrain.js').TerrainPaint} | null} */
  let best = null;
  for (let tries = 0; tries < 20; tries++) {
    const layout = generateRoutes(rules, routeRng);
    const terrain = generateTerrain(rules, layout, rng);
    const buildable = countBuildableNear(terrain.cells, layout.pathCells);
    const score = (buildable >= rules.minBuildableNearPath ? 10 : 0) + layout.entrances.length;
    if (!best || score > best.score) best = { score, layout, terrain };
    if (score >= 10 + rules.entrances) break;
  }
  assert(best, 'course generation always keeps a best layout');
  const waves = generateWaves(data, rules, best.layout, rng);
  return {
    n,
    id: `course_${n}`,
    name: courseName(data, n, rng),
    theme: rules.theme,
    width: rules.width,
    height: rules.height,
    terrain: best.terrain.cells,
    decor: best.terrain.decor,
    entrances: best.layout.entrances,
    bed: best.layout.bed,
    routes: best.layout.routes,
    waves,
    mult: rules.mult,
  };
}

/**
 * Memoised wrapper: map select and the match both ask for the same courses. Bounded so infinite play can't leak.
 * @param {GameData} data
 * @param {number} [max]
 */
export function createCourseCache(data, max = 64) {
  /** @type {Map<number, Course>} */
  const cache = new Map();
  /** @param {number} n */
  return (n) => {
    const hit = cache.get(n);
    if (hit) return hit;
    const c = generateCourse(data, n);
    cache.set(n, c);
    if (cache.size > max) cache.delete(/** @type {number} */ (cache.keys().next().value));
    return c;
  };
}