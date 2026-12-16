// Garden rules the UI needs but may not import from the sim: every function here mirrors its sim/garden counterpart
// exactly (same formulas, same balance fields) so prices, rates and availability never drift from what actions
// enforce. Sources: sim/garden/garden.js (packet, packetUnlocked, waterRate, nextPlotCost), sim/garden/buildings.js
// (buildingMult/buildingSum), sim/garden/progression.js (loadoutSlots).
/** @import { GameData } from '../../../data/gameData.js' */
/** @import { SaveData } from '../../../types/save.js' */

/**
 * Seeds cost of the NEXT plant of this species (repeat plantings cost more) — mirrors garden.packet().
 * @param {GameData} data @param {SaveData} save @param {string} plantId @returns {number}
 */
export function packetSeedCost(data, save, plantId) {
  const P = data.plant(plantId);
  const n = save.plots.filter((p) => p.plantId === plantId).length;
  return Math.round(P.seedCost * data.raw.garden.repeatPlantCostMult ** n);
}

/** Grow time of the next plant of this species (Beehive shortens it) — mirrors garden.packet().
 * @param {GameData} data @param {SaveData} save @param {string} plantId @returns {number} seconds */
export function packetGrowSeconds(data, save, plantId) {
  const P = data.plant(plantId);
  const n = save.plots.filter((p) => p.plantId === plantId).length;
  return P.growSeconds * data.raw.garden.repeatPlantGrowMult ** n * buildingMult(data, save, 'growTimeMult');
}

/** Shop availability: the plant's course requirement is cleared (unlockReq is normalised to course_N).
 * Mirrors garden.packetUnlocked().
 * @param {GameData} data @param {SaveData} save @param {string} plantId @returns {boolean} */
export function plantUnlocked(data, save, plantId) {
  const req = data.plant(plantId).unlockReq;
  return !req || (save.courses[req]?.stars ?? 0) > 0;
}

/** Product of the built *Mult building amounts (1 when none) — mirrors buildings.buildingMult().
 * @param {GameData} data @param {SaveData} save @param {'growTimeMult' | 'waterRateMult' | 'compostCostMult'} key
 * @returns {number} */
export function buildingMult(data, save, key) {
  return (data.raw.courses?.milestoneRewards?.blueprints ?? [])
    .filter((b) => b.effect === key && save.buildings.includes(b.id))
    .reduce((s, b) => s * b.amount, 1);
}

/** Sum of the built *Sum building amounts (0 when none) — mirrors buildings.buildingSum().
 * @param {GameData} data @param {SaveData} save @param {'extraPlots'} key @returns {number} */
export function buildingSum(data, save, key) {
  return (data.raw.courses?.milestoneRewards?.blueprints ?? [])
    .filter((b) => b.effect === key && save.buildings.includes(b.id))
    .reduce((s, b) => s + b.amount, 0);
}

/** Water per hour the garden makes right now — mirrors garden.waterRate() x 3600 (barrel + mature non-withered
 * plants, x compost, x Drip Irrigation).
 * @param {GameData} data @param {SaveData} save @returns {number} */
export function waterRatePerHour(data, save) {
  const RB = data.raw.garden.rainBarrel;
  let r = (RB.baseWaterPerHour + RB.perLevel * (save.barrelLevel - 1)) / 3600;
  for (const plot of save.plots) {
    if (plot.plantId && plot.mature && !plot.withered) r += data.plant(plot.plantId).waterPerSecond;
  }
  const C = data.raw.infinite?.compost;
  const compost = 1 + (C ? C.waterRateMultPerLevel * save.compostLevel : 0);
  return r * compost * buildingMult(data, save, 'waterRateMult') * 3600;
}

/** Total bed capacity: maxPlots + Cold Frame/Greenhouse extra plots — mirrors garden.nextPlotCost()'s cap.
 * @param {GameData} data @param {SaveData} save @returns {number} */
export function plotCapacity(data, save) {
  return data.raw.garden.maxPlots + buildingSum(data, save, 'extraPlots');
}

/** Seeds cost of the next plot, null when the yard is full — mirrors garden.nextPlotCost() (incl. the pinned
 * "past maxPlots costs the last listed plotCost" decision).
 * @param {GameData} data @param {SaveData} save @returns {number | null} */
export function nextPlotCost(data, save) {
  const G = data.raw.garden;
  const n = save.plots.length;
  if (n >= plotCapacity(data, save)) return null;
  if (n >= G.maxPlots) return G.plotCosts[G.plotCosts.length - 1] ?? null;
  return G.plotCosts[n - G.startPlots] ?? null;
}

/** Loadout slots: economy.loadoutSlots +1 with the loadout_slot_5 milestone — mirrors progression.loadoutSlots().
 * @param {GameData} data @param {SaveData} save @returns {number} */
export function loadoutSlots(data, save) {
  return data.raw.economy.loadoutSlots + (save.unlocked.flags.includes('loadout_slot_5') ? 1 : 0);
}

/** Compact grow-time label ("45s", "38m", "2h 14m" — mockup format; unit letters are not strings.json copy).
 * @param {number} seconds @returns {string} */
export function formatDuration(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
}

/** Watering-can cost to finish a plot now — mirrors garden.rushCost().
 * @param {GameData} data @param {SaveData} save @param {number} index @param {number} nowMs @returns {number} */
export function rushCost(data, save, index, nowMs) {
  const plot = save.plots[index];
  if (!plot?.plantId || plot.mature) return 0;
  const p = Math.min(1, Math.max(0, (nowMs - plot.plantedAt) / 1000 / plot.growSeconds));
  return Math.ceil(plot.growSeconds * (1 - p) / 60) * data.raw.garden.wateringCanWaterPerMinute;
}

/** Growth 0..1 of a plot right now — mirrors garden.growthProgress().
 * @param {import('../../../types/save.js').Plot} plot @param {number} nowMs @returns {number} */
export function growthProgress(plot, nowMs) {
  if (!plot.plantId) return 0;
  if (plot.mature || plot.growSeconds <= 0) return 1;
  return Math.min(1, Math.max(0, (nowMs - plot.plantedAt) / 1000 / plot.growSeconds));
}