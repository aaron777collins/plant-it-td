// Permanent progression: tower unlocks, the three upgrade tracks per tower (Aaron: Power / Reach / Special, so
// players specialise), Overgrowth (levels past 10), course records, milestones. Pure rules over save + GameData.
import { todo } from '../../core/assert.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */
/** @import { ResearchDef } from '../../types/balance.js' */
/** @import { Result } from '../context.js' */

/**
 * Current level of a track. Power = the tower's level (starts at 1, save.levels); Reach/Special tracks start at 0
 * (save.tracks). @param {SaveData} save @param {ResearchDef} r @returns {number}
 */
export function trackLevel(save, r) {
  const v = r.track === 'power' ? save.levels[r.towerId] : save.tracks[r.id];
  return v ?? (r.track === 'power' ? 1 : 0);
}

/** Cost of the next level, or null at max. TODO(progression): port `levelCap` + `trackCost` (the Power cap grows
 *   with mature plants — garden.levelCapBase/PerPlant/Max; Overgrowth beyond the cap from infinite.overgrowth).
 * @param {GameData} data @param {SaveData} save @param {ResearchDef} r @returns {number | null} */
export function trackCost(data, save, r) {
  return todo('sim/garden/progression.trackCost');
}

/** TODO(progression): port `buyTrack` (spend via the wallet, level up, emit research:track / unlock:tower).
 * @param {GameData} data @param {SaveData} save @param {ResearchDef} r @returns {Result<SaveData>} */
export function buyTrack(data, save, r) {
  return todo('sim/garden/progression.buyTrack');
}

/** Tower slots in the loadout: economy.loadoutSlots, +1 with the loadout_slot_5 milestone flag.
 * @param {GameData} data @param {SaveData} save @returns {number} */
export function loadoutSlots(data, save) {
  return data.raw.economy.loadoutSlots + (save.unlocked.flags.includes('loadout_slot_5') ? 1 : 0);
}

/**
 * Damage multiplier from the Power track: levels 1..10 add perLevel each (linear); Overgrowth levels multiply by
 * damageMultPerLevel each (infinite.overgrowth). perLevel falls back to economy.permanentDamagePerLevel.
 * @param {GameData} data @param {SaveData} save @param {string} towerId @returns {number}
 */
export function damageMultFromLevel(data, save, towerId) {
  const r = data.researchFor(towerId).find((x) => x.track === 'power');
  const O = data.raw.infinite?.overgrowth;
  const per = r?.perLevel ?? data.raw.economy.permanentDamagePerLevel;
  const L = save.levels[towerId] ?? 1;
  const from = O?.fromLevel ?? Number.POSITIVE_INFINITY;
  const base = Math.min(L, from - 1);
  const over = Math.max(0, L - (from - 1));
  return (1 + per * (base - 1)) * Math.pow(O?.damageMultPerLevel ?? 1, over);
}

/**
 * Apply Reach/Special track levels onto a stats snapshot (mutates and returns t). The Power track is NOT applied
 * here — damageMultFromLevel covers it. Unknown stats warn (DATA_SCHEMA).
 * @param {GameData} data @param {SaveData} save @param {string} towerId
 * @param {import('../../types/world.js').TowerStats} t
 * @returns {import('../../types/world.js').TowerStats}
 */
export function applyTracks(data, save, towerId, t) {
  for (const r of data.researchFor(towerId)) {
    if (r.track === 'power') continue;
    const L = trackLevel(save, r);
    if (!L) continue;
    const v = r.perLevel * L;
    switch (r.stat) {
      case 'rangeMult': t.range *= 1 + v; break;
      case 'armorPierce': t.armorPierce += v; break;
      case 'slowAmount':
        t.effects = t.effects.map((fx) => (fx.type === 'slow' ? { ...fx, amount: Math.min(0.9, (fx.amount ?? 0) + v) } : fx));
        t.slowBonus = v;
        break;
      case 'cloudRadius':
        t.effects = t.effects.map((fx) => (fx.type === 'spore_cloud'
          ? { ...fx, radius: (fx.radius ?? 0) + v, duration: (fx.duration ?? 0) + 0.3 * L }
          : fx));
        break;
      case 'chargeSeconds': t.chargeSeconds = Math.max(0.1, t.chargeSeconds + v); break;
      case 'fireRate': t.fireRate *= 1 + v; break;
      case 'splashRadius':
        t.splashBonus = v;
        t.splashRadius += v;
        if (t.projectile) t.projectile = { ...t.projectile, splashRadius: t.projectile.splashRadius + v };
        break;
      default: console.warn('[progression] unknown track stat', r.stat);
    }
  }
  return t;
}

/**
 * Tower stats at match start = balance def x permanent Power level + Reach/Special tracks. In-match tiers and the
 * tier-3 perk are towers.statsFor's job. Fresh snapshot per call (never shares arrays with the balance def).
 * @param {GameData} data @param {SaveData} save @param {string} towerId
 * @returns {import('../../types/world.js').TowerStats}
 */
export function towerBaseStats(data, save, towerId) {
  const d = data.tower(towerId);
  /** @type {import('../../types/world.js').TowerStats} */
  const t = {
    id: d.id,
    damage: d.damage * damageMultFromLevel(data, save, towerId),
    fireRate: d.fireRate,
    range: d.range,
    minRange: d.minRange,
    splashRadius: d.splashRadius,
    targets: [...d.targets],
    attack: d.attack,
    chargeSeconds: d.chargeSeconds,
    projectile: d.projectile ? structuredClone(d.projectile) : null,
    effects: structuredClone(d.effects),
    perk: null,
    shots: 1,
    poisonMaxStacks: 1,
    armorPierce: 0,
    slowBonus: 0,
    splashBonus: 0,
  };
  return applyTracks(data, save, towerId, t);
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