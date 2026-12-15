// Blueprint buildings in the garden yard (Beehive, Drip Irrigation, Worm Bin, Cold Frame, Greenhouse...).
// Granted by milestones (balance.courses.milestoneRewards.blueprints), built with Seeds into save.buildings.
// Effects: growTimeMult / waterRateMult / compostCostMult multiply; extraPlots sums.
import { ok, fail } from '../context.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */
/** @import { Result } from '../context.js' */

/** @typedef {'growTimeMult' | 'waterRateMult' | 'compostCostMult'} BuildingMult */
/** @typedef {'extraPlots'} BuildingSum */

/** @param {GameData} data @returns {import('../../types/balance.js').BuildingBlueprint[]} */
const blueprints = (data) => data.raw.courses?.milestoneRewards?.blueprints ?? [];

/**
 * Product of the built *Mult building amounts (1 when none built).
 * @param {GameData} data @param {SaveData} save @param {BuildingMult} key @returns {number}
 */
export function buildingMult(data, save, key) {
  return blueprints(data)
    .filter((b) => b.effect === key && save.buildings.includes(b.id))
    .reduce((s, b) => s * b.amount, 1);
}

/**
 * Sum of the built *Sum building amounts (0 when none built).
 * @param {GameData} data @param {SaveData} save @param {BuildingSum} key @returns {number}
 */
export function buildingSum(data, save, key) {
  return blueprints(data)
    .filter((b) => b.effect === key && save.buildings.includes(b.id))
    .reduce((s, b) => s + b.amount, 0);
}

/**
 * Build an unlocked blueprint: spends its Seeds cost, appends the id to save.buildings.
 * @param {GameData} data @param {SaveData} save @param {string} id @returns {Result<SaveData>}
 */
export function build(data, save, id) {
  const b = blueprints(data).find((x) => x.id === id);
  if (!b) return fail('invalid');
  if (!save.unlocked.blueprints.includes(id)) return fail('locked');
  if (save.buildings.includes(id)) return fail('max');
  if (save.wallet.seeds < b.buildCostSeeds) return fail('seeds');
  return ok({
    ...save,
    wallet: { ...save.wallet, seeds: save.wallet.seeds - b.buildCostSeeds },
    buildings: [...save.buildings, id],
  });
}