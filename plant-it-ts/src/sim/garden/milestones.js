// Milestones every 5 courses from course 6: next pot skin or decoration + next blueprint (Aaron). When blueprints
// run out, the reward becomes a 2x 3-star Seed bonus (confirmed by design — see the prototype's grantMilestone).
// Data: balance.courses.milestoneRewards (cosmetic/blueprint lists) + balance.courses.milestones (the per-course
// grant strings recordMatch pushes into save.unlocked.flags: "plant:<id>", "loadout_slot_5", "rain_barrel_max_6").
import { at } from '../../core/math.js';
import { seedsFor } from '../td/economy.js';
import { courseRules } from '../gen/rules.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { SaveData } from '../../types/save.js' */

/**
 * Is course n a reward milestone? (listed courses, then every `thenEvery` past the last listed one)
 * @param {GameData} data @param {number} n @returns {boolean}
 */
export function isMilestone(data, n) {
  const R = data.raw.courses?.milestoneRewards;
  if (!R) return false;
  const last = at(R.courses, R.courses.length - 1);
  return R.courses.includes(n) || (R.thenEvery > 0 && n > last && (n - last) % R.thenEvery === 0);
}

/**
 * Index into the cosmetic/blueprint lists (0 = first milestone course).
 * @param {GameData} data @param {number} n @returns {number}
 */
export function milestoneIndex(data, n) {
  const R = data.raw.courses.milestoneRewards;
  const last = at(R.courses, R.courses.length - 1);
  return R.courses.includes(n) ? R.courses.indexOf(n) : R.courses.length - 1 + (n - last) / R.thenEvery;
}

/**
 * Grant a milestone (first clear of a milestone course): the next cosmetic + the next blueprint, or bonus Seeds
 * when a list runs out. Pure: returns a new save + the reward; the caller emits 'milestone' and shows the popup.
 * @param {GameData} data @param {SaveData} save @param {number} n
 * @returns {{save: SaveData, cosmetic: string | null, blueprint: string | null, bonusSeeds: number}}
 */
export function grantMilestone(data, save, n) {
  const R = data.raw.courses.milestoneRewards;
  const i = milestoneIndex(data, n);
  const cosmetic = at(R.cosmetics, i) ?? null;
  const blueprint = at(R.blueprints, i)?.id ?? null;
  const U = save.unlocked;
  /** @type {SaveData} */
  const next = {
    ...save,
    unlocked: {
      ...U,
      cosmetics: cosmetic && !U.cosmetics.includes(cosmetic) ? [...U.cosmetics, cosmetic] : U.cosmetics,
      blueprints: blueprint && !U.blueprints.includes(blueprint) ? [...U.blueprints, blueprint] : U.blueprints,
    },
  };
  // The prototype's reading of "3x that course's Seeds": the normal reward plus 2x more (design-confirmed).
  const bonusSeeds = blueprint ? 0 : Math.round(
    seedsFor(data, { wavesCleared: 10, stars: 3, seedMult: courseRules(data, n).mult.seeds }) * 2,
  );
  return { save: next, cosmetic, blueprint, bonusSeeds };
}