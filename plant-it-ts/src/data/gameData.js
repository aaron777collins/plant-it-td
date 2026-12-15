// GameData: the validated, indexed view of balance.json. Built once at boot and passed to every system that needs
// numbers (dependency injection, no global). Sim modules take `data` as an argument, so tests can feed small fixtures.
//
// Rules:
//  - Lookups by id throw on unknown ids (typos fail loudly).
//  - Fallback defaults for blocks that may be missing from balance.json live in DEFAULTS below, nowhere else.
/** @import { Balance, TowerDef, EnemyDef, PlantDef, ResearchDef } from '../types/balance.js' */

/** Defaults for optional blocks. Mirrors the prototype's PIT_ROUTE_DEFAULTS (src/data/balance.js). */
export const DEFAULTS = Object.freeze({
  routes: {
    maxEntrancesByCourse: [[1, 1], [6, 2], [15, 3]],
    forkFromCourse: 8,
    forkChance: 0.35,
    maxForks: 1,
    splitBudgetMult: 0.8,
  },
});

/**
 * @typedef {object} GameData
 * @property {Balance} raw
 * @property {(id: string) => TowerDef} tower
 * @property {(id: string) => EnemyDef} enemy
 * @property {(id: string) => PlantDef} plant
 * @property {(towerId: string) => ResearchDef[]} researchFor   all tracks for a tower (power, reach, special)
 * @property {TowerDef[]} towers
 * @property {EnemyDef[]} enemies
 * @property {PlantDef[]} plants
 * @property {string[]} starterTowers   towers with unlockedBy === null
 * @property {typeof DEFAULTS.routes} routes
 */

/**
 * @param {Balance} raw
 * @returns {GameData}
 */
export function createGameData(raw) {
  validate(raw);
  const towers = indexBy(raw.towers, 'tower');
  const enemies = indexBy(raw.enemies, 'enemy');
  const plants = indexBy(raw.plants, 'plant');
  /** @type {Map<string, ResearchDef[]>} */
  const research = new Map();
  for (const r of raw.research) research.set(r.towerId, [...(research.get(r.towerId) ?? []), r]);
  return {
    raw,
    tower: (id) => mustGet(towers, id, 'tower'),
    enemy: (id) => mustGet(enemies, id, 'enemy'),
    plant: (id) => mustGet(plants, id, 'plant'),
    researchFor: (towerId) => research.get(towerId) ?? [],
    towers: raw.towers,
    enemies: raw.enemies,
    plants: raw.plants,
    starterTowers: raw.towers.filter((t) => t.unlockedBy === null).map((t) => t.id),
    routes: { ...DEFAULTS.routes, ...(raw.procedural?.routes ?? {}) },
  };
}

/**
 * Structural checks that catch broken data at boot instead of mid-match.
 * TODO(data): extend with every cross-reference (plant.unlocksTower exists, research.towerId exists,
 *   tiers non-empty, costs ascending, pestPool enemies exist). Port the prototype's src/core/validate.js.
 * @param {Balance} raw
 */
export function validate(raw) {
  for (const key of /** @type {const} */ (['towers', 'enemies', 'plants', 'research'])) {
    if (!Array.isArray(raw[key]) || raw[key].length === 0) throw new Error(`balance.json: "${key}" must be a non-empty array`);
  }
  const towerIds = new Set(raw.towers.map((t) => t.id));
  for (const p of raw.plants) if (!towerIds.has(p.unlocksTower)) throw new Error(`balance.json: plant ${p.id} unlocks unknown tower ${p.unlocksTower}`);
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
