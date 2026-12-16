// THE IDLE GARDEN — long-term meta (Aaron: "the idle game is long, each match is shorter and earns seeds"):
//   - Seeds (from matches) buy seed packets and plots; plants grow in REAL time (wall clock: plantedAt +
//     growSeconds), so offline growth needs no catch-up code — offline.js handles the absence window.
//   - The FIRST mature plant of a species unlocks its tower; plants are perennial (never harvested, never die).
//   - Every mature plant makes Water forever; the Rain Barrel adds a base rate; Compost multiplies it.
//   - Tower level cap grows with mature plants of the species (progression.levelCap).
//   - Repeat plantings cost x2 seeds and grow x1.5 longer (garden.repeatPlantCostMult/GrowMult).
// All functions are pure over (data, save, now) and return a NEW save (or a Result with one). Time is always
// passed in (`now`, epoch ms); never read Date.now() here. The caller (actions/) commits + persists + emits.
import { at } from '../../core/math.js';
import { ok, fail } from '../context.js';
import { buildingMult, buildingSum } from './buildings.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */
/** @import { Result } from '../context.js' */

/** How many plots hold a species (any stage, or mature only).
 * @param {SaveData} save @param {string} plantId @param {boolean} [matureOnly] @returns {number} */
export function count(save, plantId, matureOnly = false) {
  return save.plots.filter((p) => p.plantId === plantId && (!matureOnly || p.mature)).length;
}

/**
 * Packet price/grow time for the NEXT plant of this species (repeat plants cost/grow more; Beehive shortens grow).
 * @param {GameData} data @param {SaveData} save @param {string} plantId
 * @returns {{seedCost: number, growSeconds: number}}
 */
export function packet(data, save, plantId) {
  const P = data.plant(plantId);
  const G = data.raw.garden;
  const n = count(save, plantId);
  return {
    seedCost: Math.round(P.seedCost * Math.pow(G.repeatPlantCostMult, n)),
    growSeconds: P.growSeconds * Math.pow(G.repeatPlantGrowMult, n) * buildingMult(data, save, 'growTimeMult'),
  };
}

/** Shop availability: plant.unlockReq = the course id that must be cleared (null = always).
 * @param {GameData} data @param {SaveData} save @param {string} plantId @returns {boolean} */
export function packetUnlocked(data, save, plantId) {
  const req = data.plant(plantId).unlockReq;
  return !req || (save.courses[req]?.stars ?? 0) > 0;
}

/** 0..1 growth of a plot. @param {SaveData['plots'][number]} plot @param {number} now @returns {number} */
export function growthProgress(plot, now) {
  if (!plot.plantId) return 0;
  if (plot.mature || plot.growSeconds <= 0) return 1;
  return Math.min(1, Math.max(0, (now - plot.plantedAt) / 1000 / plot.growSeconds));
}

/** Seconds until this plot matures (0 when empty or mature).
 * @param {SaveData['plots'][number]} plot @param {number} now @returns {number} */
export function secondsLeft(plot, now) {
  return plot.plantId && !plot.mature ? Math.max(0, plot.growSeconds * (1 - growthProgress(plot, now))) : 0;
}

/**
 * Sprite stage matching garden.plotStages. Empty plots render as 'tilled' (fresh saves have no untilled state).
 * @param {SaveData['plots'][number]} plot @param {number} now @returns {string}
 */
export function stageName(plot, now) {
  if (!plot.plantId) return 'tilled';
  if (plot.withered) return 'withered';
  if (plot.mature) return 'mature';
  const p = growthProgress(plot, now);
  return p < 1 / 3 ? 'seedling' : p < 2 / 3 ? 'sprout' : p < 1 ? 'budding' : 'ready';
}

/** Rain Barrel base Water/s. @param {GameData} data @param {SaveData} save @returns {number} */
export function barrelRate(data, save) {
  const RB = data.raw.garden.rainBarrel;
  return (RB.baseWaterPerHour + RB.perLevel * (save.barrelLevel - 1)) / 3600;
}

/** Design + Aaron: capped at maxLevelBeforeUnlock (4) until unlockFullAt (course_6) is cleared, then maxLevel.
 * @param {GameData} data @param {SaveData} save @returns {number} */
export function barrelMaxLevel(data, save) {
  const RB = data.raw.garden.rainBarrel;
  const full = !RB.unlockFullAt || (save.courses[RB.unlockFullAt]?.stars ?? 0) > 0
    || save.unlocked.flags.includes('rain_barrel_max_6');
  return full ? RB.maxLevel : Math.min(RB.maxLevelBeforeUnlock ?? 4, RB.maxLevel);
}

/** Water cost of the next barrel level, null when maxed. @param {GameData} data @param {SaveData} save @returns {number | null} */
export function barrelNextCost(data, save) {
  const L = save.barrelLevel;
  return L >= barrelMaxLevel(data, save) ? null : data.raw.garden.rainBarrel.costs[L - 1] ?? null;
}

/** @param {GameData} data @param {SaveData} save @returns {Result<SaveData>} */
export function upgradeBarrel(data, save) {
  const RB = data.raw.garden.rainBarrel;
  const c = barrelNextCost(data, save);
  if (c == null) return fail('max');
  const cur = /** @type {'seeds' | 'water'} */ (RB.currency);
  if (save.wallet[cur] < c) return fail(cur);
  return ok({ ...save, barrelLevel: save.barrelLevel + 1, wallet: { ...save.wallet, [cur]: save.wallet[cur] - c } });
}

/** Compost multiplier on Water rate (1 + perLevel x level). @param {GameData} data @param {SaveData} save @returns {number} */
export function compostMult(data, save) {
  const C = data.raw.infinite?.compost;
  return 1 + (C ? C.waterRateMultPerLevel * save.compostLevel : 0);
}

/** Seeds cost of the next compost level (Worm Bin discounts). @param {GameData} data @param {SaveData} save @returns {number | null} */
export function compostNextCost(data, save) {
  const C = data.raw.infinite?.compost;
  if (!C) return null;
  return Math.round(C.costBase * Math.pow(C.costGrowth, save.compostLevel) * buildingMult(data, save, 'compostCostMult'));
}

/** @param {GameData} data @param {SaveData} save @returns {Result<SaveData>} */
export function buyCompost(data, save) {
  const C = data.raw.infinite?.compost;
  const c = compostNextCost(data, save);
  if (c == null || !C) return fail('max');
  const cur = /** @type {'seeds' | 'water'} */ (C.currency);
  if (save.wallet[cur] < c) return fail(cur);
  return ok({ ...save, compostLevel: save.compostLevel + 1, wallet: { ...save.wallet, [cur]: save.wallet[cur] - c } });
}

/** Water/s: (barrel + mature non-withered plants) x compost x Drip Irrigation. @param {GameData} data @param {SaveData} save @returns {number} */
export function waterRate(data, save) {
  let r = barrelRate(data, save);
  for (const plot of save.plots) {
    if (plot.plantId && plot.mature && !plot.withered) r += data.plant(plot.plantId).waterPerSecond;
  }
  return r * compostMult(data, save) * buildingMult(data, save, 'waterRateMult');
}

/** Seeds cost of the next plot, null when the yard is full (Cold Frame/Greenhouse add plots).
 * @param {GameData} data @param {SaveData} save @returns {number | null} */
export function nextPlotCost(data, save) {
  const G = data.raw.garden;
  const n = save.plots.length;
  if (n >= G.maxPlots + buildingSum(data, save, 'extraPlots')) return null;
  // Decision (default confirmed 2026-12-16 while shipping; was the prototype's garden.js GUESS): plots past
  // maxPlots — including the ones Cold Frame/Greenhouse add — cost the last listed plotCost.
  // Pinned by tests/garden.test.js "plots: 60/90/... up to maxPlots".
  if (n >= G.maxPlots) return at(G.plotCosts, G.plotCosts.length - 1) ?? null;
  return G.plotCosts[n - G.startPlots] ?? null;
}

/** @param {GameData} data @param {SaveData} save @returns {Result<SaveData>} */
export function buyPlot(data, save) {
  const G = data.raw.garden;
  const c = nextPlotCost(data, save);
  if (c == null) return fail('max');
  const cur = /** @type {'seeds' | 'water'} */ (G.plotCurrency);
  if (save.wallet[cur] < c) return fail(cur);
  return ok({
    ...save,
    wallet: { ...save.wallet, [cur]: save.wallet[cur] - c },
    plots: [...save.plots, { plantId: null, plantedAt: 0, growSeconds: 0, mature: false, withered: false }],
  });
}

/** Watering-can cost to finish a plot now (shrinks as the plant grows).
 * @param {GameData} data @param {SaveData} save @param {number} index @param {number} now @returns {number} */
export function rushCost(data, save, index, now) {
  const plot = save.plots[index];
  return plot ? Math.ceil(secondsLeft(plot, now) / 60) * data.raw.garden.wateringCanWaterPerMinute : 0;
}

/**
 * Finish growth now with Water: sets plantedAt so the plot sits at 100%; maturing (and its tower unlock) happens
 * on the next tickGrowth — actions calls tickGrowth right after committing, so it is effectively immediate.
 * @param {GameData} data @param {SaveData} save @param {number} index @param {number} now @returns {Result<SaveData>}
 */
export function rush(data, save, index, now) {
  const plot = save.plots[index];
  if (!plot || !plot.plantId || plot.mature) return fail('invalid');
  const c = Math.ceil(secondsLeft(plot, now) / 60) * data.raw.garden.wateringCanWaterPerMinute;
  if ((save.wallet.water ?? 0) < c) return fail('water');
  return ok({
    ...save,
    wallet: { ...save.wallet, water: save.wallet.water - c },
    plots: save.plots.map((p, i) => (i === index ? { ...p, plantedAt: now - p.growSeconds * 1000 } : p)),
  });
}

/**
 * Plant a packet: spends Seeds, starts wall-clock growth. Fails 'locked' (course requirement), 'invalid' (plot
 * busy), 'seeds' (cannot afford). Repeat plantings cost/grow more (packet()).
 * @param {GameData} data @param {SaveData} save @param {number} index @param {string} plantId @param {number} now
 * @returns {Result<SaveData>}
 */
export function plant(data, save, index, plantId, now) {
  const plot = save.plots[index];
  if (!plot || plot.plantId) return fail('invalid');
  if (!packetUnlocked(data, save, plantId)) return fail('locked');
  const pk = packet(data, save, plantId);
  if (save.wallet.seeds < pk.seedCost) return fail('seeds');
  return ok({
    ...save,
    wallet: { ...save.wallet, seeds: save.wallet.seeds - pk.seedCost },
    plots: save.plots.map((p, i) => (i === index
      ? { ...p, plantId, plantedAt: now, growSeconds: pk.growSeconds, mature: false, withered: false }
      : p)),
  });
}

/**
 * Flip plots whose time is up to mature; returns the indices that just matured (actions emits garden:mature and
 * checks tower unlocks via unlocksTowerFor). Growth is wall-clock, so this is idempotent across frames.
 * @param {SaveData} save @param {number} now @returns {{save: SaveData, matured: number[]}}
 */
export function tickGrowth(save, now) {
  /** @type {number[]} */
  const matured = [];
  const plots = save.plots.map((p, i) => {
    if (p.plantId && !p.mature && now >= p.plantedAt + p.growSeconds * 1000) {
      matured.push(i);
      return { ...p, mature: true };
    }
    return p;
  });
  return { save: matured.length ? { ...save, plots } : save, matured };
}

/**
 * The tower a plant unlocks (the FIRST mature plant of the species does — actions checks save.unlocked.towers).
 * @param {GameData} data @param {string} plantId @returns {string}
 */
export function unlocksTowerFor(data, plantId) {
  return data.plant(plantId).unlocksTower;
}