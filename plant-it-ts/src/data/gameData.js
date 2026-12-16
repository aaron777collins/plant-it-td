// GameData: the validated, normalised, indexed view of balance.json. Built once at boot and passed to every system
// that needs numbers (dependency injection, no global). Sim modules take `data` as an argument, so tests can feed
// small fixtures.
//
// Rules:
//  - Lookups by id throw on unknown ids (typos fail loudly).
//  - Fallback defaults for missing blocks live in DEFAULTS below, nowhere else (port of the prototype's
//    src/data/balance.js normalisation: tower projectile/null/splash, enemy traits, plant unlockReq).
/** @import { Balance, TowerDef, EnemyDef, EnemyTrait, PlantDef, ResearchDef } from '../types/balance.js' */

/** Defaults for optional blocks. Mirrors the prototype's PIT_ROUTE_DEFAULTS (src/data/balance.js). */
export const DEFAULTS = Object.freeze({
  routes: {
    maxEntrancesByCourse: [[1, 1], [6, 2], [15, 3]],
    altEntranceWaveChance: { start: 6, base: 0.15, perCourse: 0.05, max: 0.5 },
    splitWaveChance: { start: 10, base: 0.1, perCourse: 0.04, max: 0.6 },
    forkFromCourse: 8,
    forkChance: 0.35,
    maxForks: 1,
    splitBudgetMult: 0.8,
  },
  procedural: {
    straightBias: 0.6,
    minBuildableNearPath: 30,
    themes: {},
  },
  // Enemy-trait knobs balance.json has no block for yet (design thread owns it; add the block there when it lands).
  // swarmSpread: pests with the `swarm` trait spawn within this many tiles along the path of their group, so they
  // arrive in tight clumps and splash matters (docs/TODO.md Phase 1 "Aphid swarm trait").
  enemyTraits: Object.freeze({ swarmSpread: 0.5 }),
});

/**
 * @typedef {object} GameData
 * @property {Balance} raw             normalised balance (defaults filled; never mutate at runtime)
 * @property {(id: string) => TowerDef} tower
 * @property {(id: string) => EnemyDef} enemy
 * @property {(id: string) => PlantDef} plant
 * @property {(towerId: string) => ResearchDef[]} researchFor   all tracks for a tower (power, reach, special)
 * @property {TowerDef[]} towers
 * @property {EnemyDef[]} enemies
 * @property {PlantDef[]} plants
 * @property {string[]} starterTowers   towers with unlockedBy === null
 * @property {typeof DEFAULTS.routes} routes   entrance/fork fallbacks; balance.courses.entrances wins (rules.js)
 * @property {import('../types/balance.js').ProceduralDef} procedural
 * @property {typeof DEFAULTS.enemyTraits} enemyTraits   enemy-trait knobs (no balance.json block yet)
 */

/**
 * @param {Balance} raw
 * @returns {GameData}
 */
export function createGameData(raw) {
  validate(raw);
  const b = normalise(raw);
  const towers = indexBy(b.towers, 'tower');
  const enemies = indexBy(b.enemies, 'enemy');
  const plants = indexBy(b.plants, 'plant');
  /** @type {Map<string, ResearchDef[]>} */
  const research = new Map();
  for (const r of b.research) research.set(r.towerId, [...(research.get(r.towerId) ?? []), r]);
  return {
    raw: b,
    tower: (id) => mustGet(towers, id, 'tower'),
    enemy: (id) => mustGet(enemies, id, 'enemy'),
    plant: (id) => mustGet(plants, id, 'plant'),
    researchFor: (towerId) => research.get(towerId) ?? [],
    towers: b.towers,
    enemies: b.enemies,
    plants: b.plants,
    starterTowers: b.towers.filter((t) => t.unlockedBy === null).map((t) => t.id),
    routes: { ...DEFAULTS.routes, ...(b.procedural?.routes ?? {}) },
    procedural: {
      straightBias: b.procedural?.straightBias ?? DEFAULTS.procedural.straightBias,
      minBuildableNearPath: b.procedural?.minBuildableNearPath ?? DEFAULTS.procedural.minBuildableNearPath,
      themes: b.procedural?.themes ?? DEFAULTS.procedural.themes,
    },
    enemyTraits: DEFAULTS.enemyTraits,
  };
}

/** The one enemy-trait lookup the sim uses (regen, burrow, ...). @param {EnemyDef} def @param {string} type */
export function traitOf(def, type) {
  return def.traits.find((t) => t.type === type);
}

/**
 * Structural checks that catch broken data at boot instead of mid-match (port of the prototype's src/core/validate.js;
 * the generated-course sampling lives in tests, which can import the generator).
 * @param {Balance} raw
 */
export function validate(raw) {
  for (const key of /** @type {const} */ (['towers', 'enemies', 'plants', 'research'])) {
    if (!Array.isArray(raw[key]) || raw[key].length === 0) throw new Error(`balance.json: "${key}" must be a non-empty array`);
  }
  if (!raw.courses) throw new Error('balance.json: "courses" section is required (course generator spec)');
  const towerIds = new Set(raw.towers.map((t) => t.id));
  const enemyIds = new Set(raw.enemies.map((e) => e.id));
  const plantIds = new Set(raw.plants.map((p) => p.id));
  for (const t of raw.towers) {
    for (const k of /** @type {const} */ (['id', 'name', 'cost', 'range', 'fireRate', 'damage'])) {
      if (t[k] === undefined) throw new Error(`balance.json: tower ${t.id} is missing "${k}"`);
    }
    if (t.unlockedBy != null && !plantIds.has(t.unlockedBy)) throw new Error(`balance.json: tower ${t.id} unlockedBy "${t.unlockedBy}" is not a plant`);
    for (const tier of t.tiers ?? []) if (typeof tier.cost !== 'number') throw new Error(`balance.json: tower ${t.id} has a tier without a cost`);
  }
  for (const p of raw.plants) {
    if (!(p.growSeconds > 0)) throw new Error(`balance.json: plant ${p.id} growSeconds must be > 0`);
    if (!towerIds.has(p.unlocksTower)) throw new Error(`balance.json: plant ${p.id} unlocks unknown tower ${p.unlocksTower}`);
    if (p.unlockReq != null && !/^course_\d+$/.test(String(p.unlockReq).replace(/^stage_/, 'course_'))) {
      throw new Error(`balance.json: plant ${p.id} unlockReq "${p.unlockReq}" must be course_<n>`);
    }
  }
  for (const r of raw.research) {
    if (!towerIds.has(r.towerId)) throw new Error(`balance.json: research ${r.id} references unknown tower ${r.towerId}`);
    let prev = -Infinity;
    for (const c of r.costs ?? []) {
      if (c <= prev) throw new Error(`balance.json: research ${r.id} costs are not ascending`);
      prev = c;
    }
  }
  const C = raw.courses;
  /** @type {{enemy: string, fromCourse: number, weight: number}[]} */
  const pestPool = C.pestPool ?? [];
  for (const p of pestPool) if (!enemyIds.has(p.enemy)) throw new Error(`balance.json: courses.pestPool references unknown enemy "${p.enemy}"`);
  /** @type {string[]} */
  const introPool = C.introWaves?.pool ?? [];
  for (const id of introPool) if (!enemyIds.has(id)) throw new Error(`balance.json: courses.introWaves references unknown enemy "${id}"`);
  if (!enemyIds.has(C.boss)) throw new Error(`balance.json: courses.boss "${C.boss}" is unknown`);
  if (!pestPool.some((p) => p.fromCourse <= 1)) throw new Error('balance.json: no pest available on course 1');
  if (!raw.towers.some((t) => t.unlockedBy == null)) throw new Error('balance.json: no starter tower (a tower with unlockedBy: null)');
}

/**
 * Fill defaults and normalise shapes (port of the prototype's src/data/balance.js). Clones, so the vendored JSON
 * is never mutated. Everything downstream may trust these fields.
 * @param {Balance} raw
 * @returns {Balance}
 */
function normalise(raw) {
  const b = /** @type {Balance} */ (structuredClone(raw));
  for (const t of b.towers) {
    t.targets ??= ['ground'];
    t.effects ??= [];
    t.tiers ??= [];
    t.minRange ??= 0;
    // splashRadius may sit in projectile or on the tower; keep it on the tower even when projectile is null.
    t.splashRadius = t.projectile?.splashRadius || t.splashRadius || 0;
    // speed 0 = instant hit (Snapjaw, Sunburst Daisy): no flying projectile, splash still applies at the target.
    t.projectile = t.projectile && t.projectile.speed > 0 ? t.projectile : null;
    t.attack ??= 'projectile';
    t.chargeSeconds ??= 0;
    t.unlockedBy ??= null;
  }
  for (const e of b.enemies) {
    e.armor ??= 0;
    e.leak ??= 1;
    // traits arrive as strings ("armored") or objects ({type:"regen",...}). Normalise to objects.
    e.traits = (/** @type {(string | EnemyTrait)[]} */ (e.traits ?? []).map((x) => (typeof x === 'string' ? { type: x } : x)));
    e.flying = !!(e.flying || e.traits.some((t) => t.type === 'flying'));
    e.isBoss = e.traits.some((t) => t.type === 'boss');
  }
  // Legacy "stage_k" references mean "course k" now that courses are generated.
  /** @param {string | null | undefined} id @returns {string | null} */
  const toCourse = (id) => (id == null ? null : String(id).replace(/^stage_/, 'course_'));
  for (const p of b.plants) {
    p.waterPerSecond ??= (p.waterPerHour || 0) / 3600;
    p.unlockReq = toCourse(p.unlockReq);
  }
  return b;
}

/**
 * @template {{id: string}} T
 * @param {T[]} list
 * @param {string} kind
 * @returns {Map<string, T>}
 */
function indexBy(list, kind) {
  /** @type {Map<string, T>} */
  const map = new Map();
  for (const item of list) {
    if (map.has(item.id)) throw new Error(`balance.json: duplicate ${kind} id "${item.id}"`);
    map.set(item.id, item);
  }
  return map;
}

/**
 * @template T
 * @param {Map<string, T>} map
 * @param {string} id
 * @param {string} kind
 * @returns {T}
 */
function mustGet(map, id, kind) {
  const v = map.get(id);
  if (v === undefined) throw new Error(`Unknown ${kind} id "${id}"`);
  return v;
}