// What course n allows. Reads balance.courses (design spec: scaling curves, entrances, forks, bloom, milestones)
// and data.routes fallbacks. Pure: no RNG draws here, so the caller's stream stays aligned with the prototype's
// (theme choice is deterministic by n; the per-wave themes are chosen later, inside waves.js).
/** @import { GameData } from '../../data/gameData.js' */
/** @import { RouteRulesDef } from '../../types/balance.js' */

/**
 * @typedef {object} CourseRules
 * @property {number} n
 * @property {number} width          tiles (balance.courses.map.grid)
 * @property {number} height         tiles
 * @property {string} theme          biome id (balance.courses.biomes[(n-1) % len]) — terrain + renderer biome
 * @property {string} biome          biome display name (for the course name)
 * @property {number} entrances      1 to course 5, 2 from 6, 3 from 15 (balance.courses.entrances)
 * @property {number} maxForks       0 before forkFromCourse (8)
 * @property {number} forkChance
 * @property {RouteRulesDef} ramps   alt-entrance / split-wave ramp specs ({start, base, perCourse, max}) + budget mult
 * @property {boolean} bloom         bloom course (bonus seeds every bloomCourseEvery)
 * @property {boolean} milestone     milestone course (cosmetic + blueprint reward on first clear)
 * @property {number} pathMin        shortest main path (tiles)
 * @property {number} pathMax        longest main path (tiles)
 * @property {number} straightBias   path prefers long straight runs (0..1, balance.procedural.straightBias)
 * @property {number} minBuildableNearPath  course.js re-rolls the layout until at least this many buildable cells sit near the path
 * @property {TerrainDensity} themeTerrain  this course's terrain densities (THEME_TERRAIN[theme] + balance.procedural.themes[theme])
 * @property {{hp: number, sunlight: number, seeds: number}} mult  growth curves with softcap
 */

/**
 * Cosmetic terrain densities per biome: fraction of non-path cells (GUESS values, tuned with the prototype's
 * 1000-course selftest; balance.procedural.themes may override any of them).
 * @typedef {object} TerrainDensity
 * @property {number} water   noise-blob pond fraction
 * @property {number} sand    noise-blob sand fraction
 * @property {number} stone   noise-blob stone patio fraction
 * @property {number} rock    scattered rock/boulder chance per free cell
 * @property {number} bush    scattered tree/bush/stump/log chance per free cell
 * @property {number} flowers scattered decor-grass (flowers/tall grass/mushrooms/pebbles) chance per free cell
 */

/** @type {Record<string, TerrainDensity>} */
export const THEME_TERRAIN = {
  meadow:     { water: 0.10, sand: 0.04, stone: 0.02, rock: 0.03, bush: 0.02, flowers: 0.12 },
  veggie:     { water: 0.05, sand: 0.10, stone: 0.03, rock: 0.02, bush: 0.04, flowers: 0.05 },
  greenhouse: { water: 0.04, sand: 0.06, stone: 0.10, rock: 0.05, bush: 0.03, flowers: 0.10 },
  orchard:    { water: 0.05, sand: 0.04, stone: 0.03, rock: 0.02, bush: 0.09, flowers: 0.08 },
  compost:    { water: 0.03, sand: 0.16, stone: 0.02, rock: 0.06, bush: 0.02, flowers: 0.02 },
  hedge:      { water: 0.06, sand: 0.03, stone: 0.06, rock: 0.03, bush: 0.12, flowers: 0.06 },
  rotwood:    { water: 0.14, sand: 0.05, stone: 0.05, rock: 0.07, bush: 0.06, flowers: 0.02 },
};

/**
 * Route rules: design spec balance.courses.entrances wins; data.routes (DEFAULTS + balance.procedural.routes)
 * fills gaps. Same precedence as the prototype's routeRules().
 * @param {GameData} data @param {number} n
 * @returns {RouteRulesDef}
 */
export function routeRules(data, n) {
  const D = (/** @type {any} */ (data.raw.courses).entrances) ?? {};
  const F = data.routes;
  return {
    maxEntrancesByCourse: D.maxEntrancesByCourse ?? F.maxEntrancesByCourse,
    altEntranceWaveChance: D.altEntranceWaveChance ?? F.altEntranceWaveChance,
    splitWaveChance: D.splitWaveChance ?? F.splitWaveChance,
    forkFromCourse: D.routes?.forkFromCourse ?? F.forkFromCourse,
    forkChance: D.routes?.forkChance ?? F.forkChance,
    maxForks: D.routes?.maxForks ?? F.maxForks,
    splitBudgetMult: D.splitBudgetMult ?? F.splitBudgetMult,
  };
}

/**
 * @param {GameData} data @param {number} n
 * @returns {CourseRules}
 */
export function courseRules(data, n) {
  const C = data.raw.courses;
  const R = routeRules(data, n);
  /** @type {[string, string][]} */
  const biomes = C.biomes;
  const [theme, biome] = /** @type {[string, string]} */ (biomes[(n - 1) % biomes.length]);
  const maxE = /** @type {[number, number][]} */ (R.maxEntrancesByCourse ?? data.routes.maxEntrancesByCourse);
  const wantEntrances = maxE.reduce((v, [from, k]) => (n >= from ? k : v), 1);
  const bloom = C.bloomCourseEvery > 0 && n % C.bloomCourseEvery === 0;
  return {
    n,
    width: C.map.grid[0],
    height: C.map.grid[1],
    theme,
    biome,
    entrances: wantEntrances,
    maxForks: n >= (R.forkFromCourse ?? 8) ? (R.maxForks ?? 1) : 0,
    forkChance: R.forkChance ?? 0.35,
    ramps: R,
    bloom,
    milestone: isMilestoneCourse(C, n),
    pathMin: C.map.pathTiles[0],
    pathMax: C.map.pathTiles[1],
    straightBias: data.procedural.straightBias,
    minBuildableNearPath: data.procedural.minBuildableNearPath,
    themeTerrain: /** @type {TerrainDensity} */ ({
      ...THEME_TERRAIN[theme],
      ...(data.procedural.themes[theme] ?? {}),
    }),
    mult: {
      hp: curve(C.hpMult, n) * (n === 1 ? (C.hpMult.course1Mult ?? 1) : 1),
      sunlight: curve(C.sunlightMult, n),
      seeds: curve(C.seedMult, n) * (bloom ? C.bloomSeedMult : 1),
    },
  };
}

/** growth^(min(n,softcap)-1) × growthAfter^(max(0,n-softcap)) — fast early, soft-capped after.
 * @param {{growth: number, softcapCourse: number, growthAfter: number}} spec @param {number} n */
export function curve(spec, n) {
  return Math.pow(spec.growth, Math.min(n, spec.softcapCourse) - 1) * Math.pow(spec.growthAfter, Math.max(0, n - spec.softcapCourse));
}

/** Milestone courses: the listed ones, then every `thenEvery` courses after the last listed one.
 * @param {Record<string, any>} C @param {number} n @returns {boolean} */
function isMilestoneCourse(C, n) {
  const R = C.milestoneRewards;
  if (!R) return false;
  const last = R.courses[R.courses.length - 1];
  return R.courses.includes(n) || (R.thenEvery > 0 && n > last && (n - last) % R.thenEvery === 0);
}