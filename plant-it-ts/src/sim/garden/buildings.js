// Blueprint buildings in the garden yard (Beehive, Drip Irrigation, Worm Bin, Cold Frame, Greenhouse, Bird Feeder...).
// Effects: growTimeMult, waterRateMult, compostCostMult, extraPlots. Multipliers multiply, sums add.
import { todo } from '../../core/assert.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */
/** @import { Result } from '../context.js' */

/** @typedef {'growTimeMult' | 'waterRateMult' | 'compostCostMult'} BuildingMult */
/** @typedef {'extraPlots'} BuildingSum */

/** @param {GameData} data @param {SaveData} save @param {BuildingMult} key @returns {number} */
export function buildingMult(data, save, key) {
  return todo('sim/garden/buildings.buildingMult');
}

/** @param {GameData} data @param {SaveData} save @param {BuildingSum} key @returns {number} */
export function buildingSum(data, save, key) {
  return todo('sim/garden/buildings.buildingSum');
}

/** Build an unlocked blueprint. @param {GameData} data @param {SaveData} save @param {string} id @returns {Result<SaveData>} */
export function build(data, save, id) {
  return todo('sim/garden/buildings.build');
}
