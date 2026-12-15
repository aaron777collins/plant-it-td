// Permanent progression: tower unlocks, the three upgrade tracks per tower (Aaron: Power / Reach / Special, so players
// specialise), Overgrowth (levels past 10), course records, milestones.
import { todo } from '../../core/assert.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */
/** @import { TowerDef, ResearchDef } from '../../types/balance.js' */
/** @import { Result } from '../context.js' */

/** Current level of a track (Power lives in save.levels, others in save.tracks). @param {SaveData} save @param {ResearchDef} r */
export function trackLevel(save, r) {
  return (r.track === 'power' ? save.levels[r.towerId] : save.tracks[r.id]) ?? 0;
}

/** Cost of the next level, or null at max. Power's cap grows with mature plants (levelCapBase/PerPlant/Max).
 * TODO(progression): port `levelCap`, `trackCost`; Overgrowth beyond levelCapMax from infinite.overgrowth.
 * @param {GameData} data @param {SaveData} save @param {ResearchDef} r @returns {number | null} */
export function trackCost(data, save, r) {
  return todo('sim/garden/progression.trackCost');
}

/** @param {GameData} data @param {SaveData} save @param {ResearchDef} r @returns {Result<SaveData>} */
export function buyTrack(data, save, r) {
  return todo('sim/garden/progression.buyTrack');
}

/** Tower stats at match start with every permanent upgrade applied (port `towerBaseStats` + `applyTracks`).
 * @param {GameData} data @param {SaveData} save @param {string} towerId @returns {TowerDef} */
export function towerBaseStats(data, save, towerId) {
  return todo('sim/garden/progression.towerBaseStats');
}

/**
 * Record a finished match: best stars, seeds, first-clear milestone (milestones.js), unlocks.
 * TODO(progression): port `recordMatch` (returns milestone + bonusSeeds for the results screen).
 * @param {GameData} data @param {SaveData} save
 * @param {{courseN: number, won: boolean, stars: number, seeds: number}} result
 * @returns {{save: SaveData, milestone: string | null, bonusSeeds: number}}
 */
export function recordMatch(data, save, result) {
  return todo('sim/garden/progression.recordMatch');
}
