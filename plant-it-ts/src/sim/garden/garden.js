// The idle garden: plots, planting, growth, Water income, Rain Barrel, Compost, watering-can rush, extra plots.
// All functions are pure over (data, save, now) and return a NEW save (or a Result with one). The caller (actions/)
// commits it to the store and emits events. Time is always passed in (`now`, epoch ms); never read Date.now() here.
import { todo } from '../../core/assert.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */
/** @import { Result } from '../context.js' */

/**
 * 0..1 growth of a plot.
 * @param {SaveData['plots'][number]} plot @param {number} now
 */
export function growthProgress(plot, now) {
  if (!plot.plantId) return 0;
  if (plot.mature || plot.growSeconds <= 0) return 1;
  return Math.min(1, (now - plot.plantedAt) / 1000 / plot.growSeconds);
}

/**
 * Water per second from mature plants, barrel, compost and blueprint buildings (waterRateMult).
 * TODO(garden): port `waterRate` incl. buildingMult('waterRateMult') and compost multiplier.
 * @param {GameData} data @param {SaveData} save
 * @returns {number}
 */
export function waterRate(data, save) {
  return todo('sim/garden/garden.waterRate');
}

/**
 * Plant a packet. Fails 'seeds' | 'locked' | 'invalid' (plot busy). Repeat plantings cost/grow more
 * (repeatPlantCostMult, repeatPlantGrowMult); blueprint growTimeMult applies.
 * TODO(garden): port `plant`.
 * @param {GameData} data @param {SaveData} save @param {number} plot @param {string} plantId @param {number} now
 * @returns {Result<SaveData>}
 */
export function plant(data, save, plot, plantId, now) {
  return todo('sim/garden/garden.plant');
}

/** Finish growth now with Water (cost shrinks as the plant grows). TODO(garden): port `rushCost`/`rush`.
 * @param {GameData} data @param {SaveData} save @param {number} plot @param {number} now @returns {Result<SaveData>} */
export function rush(data, save, plot, now) {
  return todo('sim/garden/garden.rush');
}

/** Water cost to finish a plot now. @param {GameData} data @param {SaveData} save @param {number} plot @param {number} now @returns {number} */
export function rushCost(data, save, plot, now) {
  return todo('sim/garden/garden.rushCost');
}

/** Mark plots whose time is up as mature; returns the indices that just matured (for events). @param {SaveData} save @param {number} now
 * @returns {{save: SaveData, matured: number[]}} */
export function tickGrowth(save, now) {
  return todo('sim/garden/garden.tickGrowth');
}

/** Clear the next overgrown plot (plotCosts, then extraPlots from buildings). @param {GameData} data @param {SaveData} save @returns {Result<SaveData>} */
export function buyPlot(data, save) {
  return todo('sim/garden/garden.buyPlot');
}

/** Rain Barrel: capped at maxLevelBeforeUnlock until course unlockFullAt is cleared ("Unlocks at course 6").
 * @param {GameData} data @param {SaveData} save @returns {Result<SaveData>} */
export function upgradeBarrel(data, save) {
  return todo('sim/garden/garden.upgradeBarrel');
}

/** Compost: endless Seeds sink that multiplies Water rate. @param {GameData} data @param {SaveData} save @returns {Result<SaveData>} */
export function buyCompost(data, save) {
  return todo('sim/garden/garden.buyCompost');
}
