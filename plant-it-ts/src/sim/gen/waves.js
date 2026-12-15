// Waves for a course: threat budget -> pest groups, boss wave, lanes. Port of the prototype's genWaves +
// assignLanes (plant-it-td/src/gen/course.js), rules from balance.courses (design spec) and balance.economy.
import { at } from '../../core/math.js';
/** @import { GameData } from '../../data/gameData.js' */
/** @import { Rng } from '../../core/rng.js' */
/** @import { Wave, WaveSpawn } from '../../types/world.js' */
/** @import { CourseRules } from './rules.js' */
/** @import { RouteLayout } from './routes.js' */

/**
 * @param {GameData} data @param {CourseRules} rules @param {RouteLayout} layout @param {Rng} rng
 * @returns {Wave[]}
 */
export function generateWaves(data, rules, layout, rng) {
  void layout; // waves depend on the course number and the budget, not the drawn layout
  const C = data.raw.courses;
  const E = data.raw.economy;
  /** @param {string} id */
  const enemy = (id) => data.enemy(id);
  /** @type {{enemy: string, fromCourse: number, weight: number}[]} */
  const pool = C.pestPool.filter((p) => p.fromCourse <= rules.n);
  /** @type {import('../../types/balance.js').WaveTheme[]} */
  const themes = C.themes.filter((th) => (th.fromCourse ?? 1) <= rules.n);
  /** @type {Wave[]} */
  const waves = [];
  /** @type {string | null} */
  let lastTheme = null;
  for (let w = 1; w <= C.wavesPerCourse; w++) {
    let budget = C.waveBudget.base + C.waveBudget.perWave * (w - 1); // base pest HP, before multipliers
    /** @type {WaveSpawn[]} */
    const spawns = [];
    if (w === C.bossWave) {
      spawns.push({ enemy: C.boss, count: 1, gap: 1, delay: 0 });
      budget *= C.bossWaveAddsShare;
    }
    /** @type {string[]} */
    let picks;
    if (w <= C.introWaves.count) {
      picks = C.introWaves.pool.filter((id) => pool.some((p) => p.enemy === id));
    } else {
      // theme: seeded, never the same twice in a row
      const choices = C.noSameThemeTwiceInARow ? themes.filter((th) => th.id !== lastTheme) : themes;
      const th = rng.pick(choices.length ? choices : themes);
      lastTheme = th.id;
      /** @param {import('../../types/balance.js').PestEntry} p */
      const weight = (p) => {
        let wt = p.weight * (th.weightMult[p.enemy] ?? 1);
        if (enemy(p.enemy).armor > 0) wt *= 1 + C.armorWeightGrowthPerCourse * (rules.n - 1);
        return wt;
      };
      const k = rng.int(C.typesPerWave[0], C.typesPerWave[1]);
      const bag = pool.slice();
      picks = [];
        while (picks.length < k && bag.length) {
          const total = bag.reduce((s, p) => s + weight(p), 0);
          let r = rng.next() * total, i = 0;
          for (; i < bag.length - 1; i++) {
            r -= weight(at(bag, i));
            if (r <= 0) break;
          }
          const e = bag.splice(i, 1)[0];
          if (e) picks.push(e.enemy);
        }
    }
    // Split the budget evenly (no type above maxTypeShareOfBudget); count = max(1, round(share / threat)); cap total.
    const share = Math.min(budget / Math.max(1, picks.length), budget * (C.maxTypeShareOfBudget ?? 1));
    /** @param {string} id */
    const threat = (id) => enemy(id).hp * (C.threatMult?.[id] ?? 1);
    let counts = picks.map((id) => Math.max(1, Math.round(share / threat(id))));
    const total = counts.reduce((a, b) => a + b, 0);
    if (total > C.maxPestsPerWave) counts = counts.map((c) => Math.max(1, Math.floor((c * C.maxPestsPerWave) / total)));
    let delay = spawns.length ? 0.5 : 0;
    picks.forEach((id, i) => {
      const count = at(counts, i);
      spawns.push({ enemy: id, count, gap: +(C.spawnWindowSeconds / count).toFixed(2), delay: +delay.toFixed(1) });
      const [g0, g1] = C.spawnGroupGapSeconds;
      delay += rng.range(g0, g1);
    });
    waves.push({
      index: w - 1,
      spawns,
      lanes: [0],
      split: false,
      bonus: E.waveClearBonus.base + E.waveClearBonus.perWave * w,
      boss: spawns.some((g) => enemy(g.enemy).isBoss),
    });
  }
  assignLanes(rng, waves, rules, data);
  return waves;
}

/**
 * Lanes per wave (design: from course 6 a wave may come from the other entrance; from 10 a wave may split its budget
 * across entrances at once). Each group gets `lane` = entrance index; wave.lanes lists the ones used. The boss always
 * uses lane 0 (the main road).
 * @param {Rng} rng @param {Wave[]} waves @param {CourseRules} rules @param {GameData} data
 */
function assignLanes(rng, waves, rules, data) {
  const R = rules.ramps;
  const k = rules.entrances;
  waves.forEach((w) => {
    const boss = w.spawns.some((g) => data.enemy(g.enemy).isBoss);
    let lanes = [0];
    if (k > 1) {
      if (rng.chance(rampChance(R.splitWaveChance, rules.n))) {
        // split: every entrance at once, budget x splitBudgetMult (bosses stay on the main road)
        lanes = Array.from({ length: k }, (_, i) => i);
        const mult = R.splitBudgetMult ?? 1;
        if (mult !== 1) {
          w.spawns.forEach((g) => {
            if (!data.enemy(g.enemy).isBoss) g.count = Math.max(1, Math.round(g.count * mult));
          });
        }
        w.split = true;
      } else if (!boss && rng.chance(rampChance(R.altEntranceWaveChance, rules.n))) {
        lanes = [rng.int(1, k - 1)]; // alternate entrance
      }
    }
    w.spawns.forEach((g, gi) => {
      g.lane = data.enemy(g.enemy).isBoss ? 0 : at(lanes, gi % lanes.length);
    });
    w.lanes = [...new Set(w.spawns.map((g) => g.lane ?? 0))].sort((a, b) => a - b);
  });
}

/** Ramp spec {start, base, perCourse, max} -> chance for course n (0 before start).
 * @param {import('../../types/balance.js').RampSpec | null | undefined} r @param {number} n
 * @returns {number} */
function rampChance(r, n) {
  if (!r || n < r.start) return 0;
  return Math.min(r.max, r.base + r.perCourse * (n - r.start));
}