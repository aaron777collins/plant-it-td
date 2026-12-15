// Permanent progression: tower unlocks, the three upgrade tracks per tower (Aaron: Power / Reach / Special, so
// players specialise), Overgrowth (levels past 10), course records, milestones. Pure rules over save + GameData.
import { ok, fail } from '../context.js';
import { count } from './garden.js';
import { isMilestone, grantMilestone } from './milestones.js';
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

/**
 * Mature plants of the species that unlocks `towerId` (the Power level cap grows with these).
 * @param {GameData} data @param {SaveData} save @param {string} towerId @returns {number}
 */
export function maturePlantsFor(data, save, towerId) {
  const plantId = data.plants.find((p) => p.unlocksTower === towerId)?.id;
  return plantId ? count(save, plantId, true) : 0;
}

/**
 * Power level cap: levelCapBase + levelCapPerPlant x mature plants (max levelCapMax). Overgrowth unlocks past the
 * cap once the cap can reach fromLevel-1 and requiresPlants mature plants exist (infinite.overgrowth).
 * @param {GameData} data @param {SaveData} save @param {string} towerId @returns {number}
 */
export function levelCap(data, save, towerId) {
  const G = data.raw.garden;
  const O = data.raw.infinite?.overgrowth;
  const mature = maturePlantsFor(data, save, towerId);
  const cap = Math.min(G.levelCapMax, G.levelCapBase + G.levelCapPerPlant * mature);
  return O && cap >= O.fromLevel - 1 && mature >= O.requiresPlants ? Number.POSITIVE_INFINITY : cap;
}

/**
 * Cost of the next upgrade for a track, null at max. Power: costs[L-2] is the price of level L (2..10); past the
 * cap, Overgrowth levels cost costBase x costGrowth^(L-(fromLevel-1)). Reach/Special: costs[current level].
 * @param {GameData} data @param {SaveData} save @param {ResearchDef} r @returns {number | null}
 */
export function trackCost(data, save, r) {
  const O = data.raw.infinite?.overgrowth;
  const cur = trackLevel(save, r);
  if (r.track === 'power') {
    const L = cur + 1;
    if (L > levelCap(data, save, r.towerId)) return null;
    if (O && L >= O.fromLevel) return Math.round(O.costBase * Math.pow(O.costGrowth, L - (O.fromLevel - 1)));
    if (L > (r.maxLevel || 10)) return null;
    return r.costs[L - 2] ?? null;
  }
  return cur >= r.maxLevel ? null : r.costs[cur] ?? null;
}

/**
 * Buy the next level of a track: spends its currency, bumps save.levels (power) / save.tracks (reach/special).
 * The caller emits research:track / unlock:tower as appropriate.
 * @param {GameData} data @param {SaveData} save @param {ResearchDef} r @returns {Result<SaveData>}
 */
export function buyTrack(data, save, r) {
  const c = trackCost(data, save, r);
  if (c == null) return fail('max');
  const cur = r.currency || 'water';
  if ((save.wallet[cur] ?? 0) < c) return fail(cur);
  /** @type {SaveData} */
  const next = { ...save, wallet: { ...save.wallet, [cur]: save.wallet[cur] - c } };
  if (r.track === 'power') {
    next.levels = { ...save.levels, [r.towerId]: trackLevel(save, r) + 1 };
  } else {
    next.tracks = { ...save.tracks, [r.id]: (save.tracks[r.id] ?? 0) + 1 };
  }
  return ok(next);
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
 * Record a finished match into the save: best stars/wave per course, Seeds to the wallet, the course's milestone
 * flag ("plant:x" etc., recorded for the garden) and — on the FIRST clear of a reward milestone course — the next
 * cosmetic + blueprint (or bonus Seeds when blueprints run out; the prototype computed bonusSeeds but never paid
 * them into the wallet — design says 3x, so we do). Pure: actions commits the save, emits 'milestone' and shows
 * the results screen.
 * @param {GameData} data @param {SaveData} save
 * @param {{courseN: number, won: boolean, stars: number, seeds: number, wavesCleared: number}} result
 * @returns {{save: SaveData, milestone: {course: number, cosmetic: string | null, blueprint: string | null} | null, bonusSeeds: number}}
 */
export function recordMatch(data, save, result) {
  const id = `course_${result.courseN}`;
  const rec = save.courses[id] ?? { stars: 0, best: 0 };
  const firstClear = result.won && rec.stars === 0;
  /** @type {SaveData} */
  let next = {
    ...save,
    wallet: { ...save.wallet, seeds: save.wallet.seeds + result.seeds },
    courses: {
      ...save.courses,
      [id]: { stars: Math.max(rec.stars, result.stars), best: Math.max(rec.best, result.wavesCleared) },
    },
  };
  /** @type {{course: number, cosmetic: string | null, blueprint: string | null} | null} */
  let milestone = null;
  let bonusSeeds = 0;
  if (result.won) {
    const flag = data.raw.courses.milestones?.[String(result.courseN)];
    if (flag && !next.unlocked.flags.includes(flag)) {
      next = { ...next, unlocked: { ...next.unlocked, flags: [...next.unlocked.flags, flag] } };
    }
    if (firstClear && isMilestone(data, result.courseN)) {
      const g = grantMilestone(data, next, result.courseN);
      next = { ...g.save, wallet: { ...g.save.wallet, seeds: g.save.wallet.seeds + g.bonusSeeds } };
      milestone = { course: result.courseN, cosmetic: g.cosmetic, blueprint: g.blueprint };
      bonusSeeds = g.bonusSeeds;
    }
  }
  return { save: next, milestone, bonusSeeds };
}