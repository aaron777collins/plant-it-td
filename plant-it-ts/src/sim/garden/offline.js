// Offline progress, computed once on boot from save.savedAt.
// Design: "Water and growth both continue offline at 100% rate, capped at offlineCapSeconds (24 h, Aaron) since
// the last visit." gain = rate x min(now - savedAt, cap). Port of the prototype's src/garden/offline.js:
//   - a plant that matured partway through the absence earns only from its maturity moment;
//   - when the cap ran out, everything already past its grow time is marked withered (cosmetic; cleared by the
//     garden visit — actions sets withered = false when the player opens the garden screen).
import { barrelRate, compostMult, tickGrowth } from './garden.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */

/**
 * Simple rate x cap case (the welcome-back card's headline number; full version below).
 * @param {{savedAt: number, now: number, waterPerSecond: number, capSeconds: number}} p
 * @returns {{seconds: number, water: number, capped: boolean}}
 *   seconds actually credited; `capped` lets the welcome-back card say "capped at 24 h".
 */
export function offlineEarnings({ savedAt, now, waterPerSecond, capSeconds }) {
  const away = Math.max(0, (now - savedAt) / 1000);
  const seconds = Math.min(away, capSeconds);
  return { seconds, water: Math.floor(seconds * waterPerSecond), capped: away > capSeconds };
}

/**
 * Applies offline gains to a copy of the save (self-contained, pure): credits floored Water for the barrel + every
 * planted plot (each counted only from max(savedAt, maturity moment), x compost) into the wallet, marks plots past
 * their grow time as withered when the cap ran out (cosmetic; a garden visit clears it), and matures finished
 * growth. The summary feeds the "Welcome back" panel; `water` is the exact (unfloored) amount credited for display.
 * @param {GameData} data @param {SaveData} save @param {number} now epoch ms
 * @returns {{save: SaveData, seconds: number, cappedSeconds: number, water: number, matured: number[]}}
 */
export function offlineGains(data, save, now) {
  const G = data.raw.garden;
  const savedAt = save.savedAt || now;
  const away = Math.max(0, (now - savedAt) / 1000);
  const cap = G.offlineCapSeconds;
  const windowEnd = savedAt + Math.min(away, cap) * 1000;
  let water = barrelRate(data, save) * ((windowEnd - savedAt) / 1000);
  /** @type {SaveData['plots']} */
  const plots = save.plots.map((plot) => {
    if (!plot.plantId) return plot;
    const matureAt = plot.plantedAt + plot.growSeconds * 1000;
    const start = Math.max(savedAt, matureAt);
    if (start < windowEnd) water += ((windowEnd - start) / 1000) * data.plant(plot.plantId).waterPerSecond;
    if (away > cap && matureAt <= now && !plot.withered) return { ...plot, withered: true };
    return plot;
  });
  water *= compostMult(data, save);
  const credited = Math.floor(water);
  const matured = tickGrowth({ ...save, plots, wallet: { ...save.wallet, water: save.wallet.water + credited } }, now);
  return {
    save: matured.save,
    seconds: away,
    cappedSeconds: Math.min(away, cap),
    water: credited,
    matured: matured.matured,
  };
}