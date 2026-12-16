// Garden rules — port of the prototype's tools/selftest.mjs garden/rewards/research sections, with the design
// fixes recorded in PROGRESS.md: offlineGains credits Water into the wallet itself, recordMatch PAYS bonus Seeds
// (the prototype computed but never paid them), repeat planting costs x2 / grows x1.5 longer. Wall-clock time is
// always injected (`now`); nothing here reads Date.now() or Math.random().
import { describe, it, expect } from 'vitest';
import { createGameData } from '../src/data/gameData.js';
import { freshSave } from '../src/core/storage.js';
import * as g from '../src/sim/garden/garden.js';
import * as bl from '../src/sim/garden/buildings.js';
import * as prog from '../src/sim/garden/progression.js';
import * as ms from '../src/sim/garden/milestones.js';
import { offlineGains } from '../src/sim/garden/offline.js';
import { seedsFor } from '../src/sim/td/economy.js';
import { courseRules } from '../src/sim/gen/rules.js';
import balance from '../vendor/balance.json';

const data = createGameData(/** @type {any} */ (balance));
const HOUR = 3600e3;

/** @returns {import('../src/types/save.js').Plot} */
const empty = () => ({ plantId: null, plantedAt: 0, growSeconds: 0, mature: false, withered: false });
/** @param {string} id @returns {import('../src/types/save.js').Plot} */
const mature = (id) => ({ plantId: id, plantedAt: 0, growSeconds: 1, mature: true, withered: false });
/** Indexed plot read that narrows for the typechecker (tests always know the plot exists).
 * @param {import('../src/types/save.js').Plot[]} plots @param {number} i @returns {import('../src/types/save.js').Plot} */
function plotAt(plots, i) {
  const p = plots[i];
  expect(p).toBeDefined();
  return /** @type {import('../src/types/save.js').Plot} */ (p);
}
/**
 * Fresh save with a rich wallet so tests fail on rules, not money.
 * @param {Partial<import('../src/types/save.js').SaveData>} [over]
 * @returns {import('../src/types/save.js').SaveData}
 */
function save(over) {
  const s = freshSave({ startPlots: data.raw.garden.startPlots, starterTowers: data.starterTowers, now: 1000 });
  return { ...s, wallet: { seeds: 1e6, water: 1e6 }, ...over };
}
/** @template T @param {import('../src/sim/context.js').Result<T>} r @returns {T} */
function must(r) {
  expect(r.ok).toBe(true);
  if (!r.ok) throw new Error(`unexpected fail: ${r.reason}`);
  return r.value;
}
/** @param {string} towerId @param {string} name @returns {import('../src/types/balance.js').ResearchDef} */
function track(towerId, name) {
  const r = data.researchFor(towerId).find((x) => x.track === name);
  expect(r).toBeDefined();
  return /** @type {import('../src/types/balance.js').ResearchDef} */ (r);
}

describe('packets and planting', () => {
  it('plants in an empty plot, spends base Seeds, starts wall-clock growth', () => {
    const s0 = save();
    const pk = g.packet(data, s0, 'thornling');
    expect(pk.seedCost).toBe(data.plant('thornling').seedCost);        // 10, first plant = 1x
    expect(pk.growSeconds).toBe(data.plant('thornling').growSeconds);  // 600
    const s = must(g.plant(data, s0, 2, 'thornling', 5000));
    expect(s.wallet.seeds).toBe(1e6 - pk.seedCost);
    expect(s.plots[2]).toEqual({ plantId: 'thornling', plantedAt: 5000, growSeconds: pk.growSeconds, mature: false, withered: false });
  });
  it('rejects occupied plots, out-of-range indices and locked packets', () => {
    const s0 = save();
    const s1 = must(g.plant(data, s0, 0, 'thornling', 0));
    const busy = g.plant(data, s1, 0, 'thornling', 0);
    expect(busy.ok).toBe(false);
    if (!busy.ok) expect(busy.reason).toBe('invalid');
    const oob = g.plant(data, s1, 9, 'thornling', 0);
    expect(oob.ok).toBe(false);
    if (!oob.ok) expect(oob.reason).toBe('invalid');
    // spore_puffer unlocks on course_1 clear; locked on a fresh save
    const locked = g.plant(data, s0, 1, 'spore_puffer', 0);
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.reason).toBe('locked');
    const cleared = must(g.plant(data, { ...s0, courses: { course_1: { stars: 1, best: 10 } } }, 1, 'spore_puffer', 0));
    expect(plotAt(cleared.plots, 1).plantId).toBe('spore_puffer');
  });
  it('repeat plantings cost 2x Seeds and grow 1.5x longer (prototype: 30 -> 60)', () => {
    const s0 = save();
    const pk1 = g.packet(data, s0, 'thornling');
    const s1 = must(g.plant(data, s0, 0, 'thornling', 0));
    expect(s1.wallet.seeds).toBe(1e6 - pk1.seedCost);
    const pk2 = g.packet(data, s1, 'thornling');
    expect(pk2.seedCost).toBe(pk1.seedCost * 2);
    expect(pk2.growSeconds).toBeCloseTo(pk1.growSeconds * 1.5);
    const s2 = must(g.plant(data, s1, 1, 'thornling', 0));
    expect(s2.wallet.seeds).toBe(1e6 - pk1.seedCost - pk2.seedCost);
    expect(g.packet(data, s2, 'thornling').growSeconds).toBeCloseTo(pk1.growSeconds * 2.25);
  });
  it('Beehive (growTimeMult 0.85) shortens the next planting', () => {
    const s = save({ buildings: ['beehive'] });
    expect(g.packet(data, s, 'thornling').growSeconds).toBeCloseTo(data.plant('thornling').growSeconds * 0.85);
  });
});

describe('growth and maturity', () => {
  it('stages follow wall-clock progress; tickGrowth matures exactly once', () => {
    const s0 = save();
    expect(g.stageName(empty(), 0)).toBe('tilled');
    const s1 = must(g.plant(data, s0, 0, 'thornling', 0));            // growSeconds 600
    const plot = plotAt(s1.plots, 0);
    expect(g.growthProgress(plot, 0)).toBe(0);
    expect(g.stageName(plot, 0)).toBe('seedling');
    expect(g.stageName(plot, 100e3)).toBe('seedling');                 // 1/6 through
    expect(g.stageName(plot, 300e3)).toBe('sprout');                   // 1/2 through
    expect(g.stageName(plot, 500e3)).toBe('budding');
    expect(g.stageName(plot, 599e3)).toBe('budding');
    expect(g.stageName(plot, 600e3)).toBe('ready');                    // p = 1, before the tick flips it
    expect(g.secondsLeft(plot, 300e3)).toBeCloseTo(300);
    const t1 = g.tickGrowth(s1, 599e3);
    expect(t1.matured).toHaveLength(0);
    const t2 = g.tickGrowth(s1, 600e3);
    expect(t2.matured).toEqual([0]);
    expect(plotAt(t2.save.plots, 0).mature).toBe(true);
    expect(g.tickGrowth(t2.save, 600e3).matured).toHaveLength(0);     // idempotent
    expect(g.stageName(plotAt(t2.save.plots, 0), 600e3)).toBe('mature');
    expect(g.stageName({ ...plotAt(t2.save.plots, 0), withered: true }, 600e3)).toBe('withered');
  });
});

describe('Water income', () => {
  it('barrel: +10/h per level, Water costs [80,144,259,467,840], capped at 4 until course_6', () => {
    const RB = data.raw.garden.rainBarrel;
    const s0 = save();
    expect(g.barrelRate(data, s0)).toBeCloseTo(RB.baseWaterPerHour / 3600, 12);
    expect(g.barrelNextCost(data, s0)).toBe(RB.costs[0]);             // 80
    const s1 = must(g.upgradeBarrel(data, s0));
    expect(s1.barrelLevel).toBe(2);
    expect(s1.wallet.water).toBe(1e6 - RB.costs[0]);
    expect(g.barrelNextCost(data, s1)).toBe(RB.costs[1]);             // 144
    // cap: level 4 until course_6 cleared (or the milestone flag), then level 6
    expect(g.barrelMaxLevel(data, save({ barrelLevel: 4 }))).toBe(RB.maxLevelBeforeUnlock);
    const cleared = { ...save({ barrelLevel: 4 }), courses: { course_6: { stars: 1, best: 10 } } };
    expect(g.barrelMaxLevel(data, cleared)).toBe(RB.maxLevel);
    const flagged = save({ unlocked: { ...save().unlocked, flags: ['rain_barrel_max_6'] } });
    expect(g.barrelMaxLevel(data, flagged)).toBe(RB.maxLevel);
    const maxed = { ...save({ barrelLevel: RB.maxLevel }), courses: { course_6: { stars: 1, best: 10 } } };
    expect(g.barrelNextCost(data, maxed)).toBeNull();
    const r = g.upgradeBarrel(data, maxed);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('max');
    // can't afford -> wallet currency name
    const poor = g.upgradeBarrel(data, { ...s0, wallet: { seeds: 0, water: 10 } });
    expect(poor.ok).toBe(false);
    if (!poor.ok) expect(poor.reason).toBe('water');
  });
  it('waterRate: barrel + mature plants x compost x Drip Irrigation (prototype: 10+6+8 = 24/h)', () => {
    const s = save({ plots: [mature('thornling'), mature('frostmint'), empty(), empty()] });
    // balance.json carries the normalised per-second rates (0.001667 etc.), so sum those, not hours/3600
    const thornWPS = data.plant('thornling').waterPerSecond, frostWPS = data.plant('frostmint').waterPerSecond;
    const perSec = data.raw.garden.rainBarrel.baseWaterPerHour / 3600 + thornWPS + frostWPS;   // = 24/h worth
    expect(g.waterRate(data, s)).toBeCloseTo(perSec, 12);
    // withered plants pause their share (cosmetic until a garden visit)
    const w = { ...s, plots: s.plots.map((p, i) => (i === 0 ? { ...p, withered: true } : p)) };
    expect(g.waterRate(data, w)).toBeCloseTo(perSec - thornWPS, 12);
    // Compost level 1 = +10% Water rate (prototype selftest)
    const c = must(g.buyCompost(data, s));
    expect(g.waterRate(data, c)).toBeCloseTo(perSec * (1 + data.raw.infinite.compost.waterRateMultPerLevel), 12);
    // Drip Irrigation blueprint = +15%
    const d = { ...s, buildings: ['drip_irrigation'] };
    expect(g.waterRate(data, d)).toBeCloseTo(perSec * 1.15, 12);
  });
  it('compost: L0->L1 costs costBase, then x1.35 per level (prototype: 200 then 270); Worm Bin discounts', () => {
    const C = data.raw.infinite.compost;
    const s0 = save();
    expect(g.compostNextCost(data, s0)).toBe(C.costBase);             // 200
    const c1 = must(g.buyCompost(data, s0));
    expect(c1.compostLevel).toBe(1);
    expect(c1.wallet.seeds).toBe(1e6 - C.costBase);
    expect(g.compostNextCost(data, c1)).toBe(Math.round(C.costBase * C.costGrowth));   // 270
    const discounted = { ...c1, buildings: ['worm_bin'] };
    expect(g.compostNextCost(data, discounted)).toBe(Math.round(C.costBase * C.costGrowth * 0.9));
  });
});

describe('plots and rush', () => {
  it('plots: 60/90/... up to maxPlots; Cold Frame/Greenhouse extend past it; funds checked', () => {
    const G = data.raw.garden;
    const s0 = save();
    expect(g.nextPlotCost(data, s0)).toBe(G.plotCosts[0]);            // 60
    const s1 = must(g.buyPlot(data, s0));
    expect(s1.plots).toHaveLength(G.startPlots + 1);
    expect(s1.wallet.seeds).toBe(1e6 - G.plotCosts[0]);
    expect(g.nextPlotCost(data, s1)).toBe(G.plotCosts[1]);            // 90
    // yard full at maxPlots
    const full = { ...s1, plots: Array.from({ length: G.maxPlots }, empty) };
    const r = g.buyPlot(data, full);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('max');
    // buildings extend the yard; past-maxPlots plots cost the last listed plotCost (decision confirmed
    // 2026-12-16 while shipping — see the note in sim/garden/garden.js nextPlotCost)
    const ext = { ...full, buildings: ['cold_frame', 'greenhouse'] };
    expect(g.nextPlotCost(data, ext)).toBe(G.plotCosts[G.plotCosts.length - 1]);   // 1025
    const bought = must(g.buyPlot(data, ext));
    expect(bought.plots).toHaveLength(G.maxPlots + 1);
    expect(bought.wallet.seeds).toBe(1e6 - G.plotCosts[0] - G.plotCosts[G.plotCosts.length - 1]);
    const poor = g.buyPlot(data, { ...ext, wallet: { seeds: 10, water: 1e6 } });
    expect(poor.ok).toBe(false);
    if (!poor.ok) expect(poor.reason).toBe('seeds');
  });
  it('rush: Water = 1 per remaining minute, shrinks with growth; fails on mature/poor plots', () => {
    const s0 = save({ wallet: { seeds: 1e6, water: 10 } });
    const s1 = must(g.plant(data, s0, 0, 'thornling', 0));
    expect(g.rushCost(data, s1, 0, 300e3)).toBe(5);                   // 300 s left = 5 min x 1 water
    const s2 = must(g.rush(data, s1, 0, 300e3));
    expect(s2.wallet.water).toBe(5);
    expect(plotAt(s2.plots, 0).plantedAt).toBe(300e3 - plotAt(s1.plots, 0).growSeconds * 1000);
    const t = g.tickGrowth(s2, 300e3);
    expect(t.matured).toEqual([0]);                                   // actions ticks right after committing
    // mature plot -> invalid; not enough Water -> 'water'
    const done = g.rush(data, t.save, 0, 301e3);
    expect(done.ok).toBe(false);
    if (!done.ok) expect(done.reason).toBe('invalid');
    const poor = g.rush(data, { ...s1, wallet: { seeds: 1e6, water: 2 } }, 0, 300e3);
    expect(poor.ok).toBe(false);
    if (!poor.ok) expect(poor.reason).toBe('water');
  });
});

describe('research tracks, level caps, Overgrowth', () => {
  it('trackLevel: Power starts at 1 (the tower level), Reach/Special at 0', () => {
    const s = save();
    expect(prog.trackLevel(s, track('thornling', 'power'))).toBe(1);
    expect(prog.trackLevel(s, track('thornling', 'reach'))).toBe(0);
    expect(prog.trackLevel({ ...s, tracks: { thornling_reach: 3 } }, track('thornling', 'reach'))).toBe(3);
  });
  it('buyTrack spends its currency and bumps the right field; costs are data-driven', () => {
    const power = track('thornling', 'power');       // water, costs[L-2] prices level L
    const reach = track('thornling', 'reach');
    const s0 = save();
    const pc = power.costs[0] ?? 0, rc = reach.costs[0] ?? 0;
    expect(prog.trackCost(data, s0, power)).toBe(pc);     // 40 -> L2
    expect(prog.trackCost(data, s0, reach)).toBe(rc);     // 60 -> L1
    const s1 = must(prog.buyTrack(data, s0, power));
    expect(s1.levels.thornling).toBe(2);
    expect(s1.wallet.water).toBe(1e6 - pc);
    const s2 = must(prog.buyTrack(data, s1, reach));
    expect(s2.tracks[reach.id]).toBe(1);
    expect(s2.wallet.water).toBe(1e6 - pc - rc);
    // maxed track -> 'max'; poor -> the track currency
    const reachMax = { ...s2, tracks: { ...s2.tracks, [reach.id]: reach.maxLevel } };
    expect(prog.trackCost(data, reachMax, reach)).toBeNull();
    const r = prog.buyTrack(data, reachMax, reach);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('max');
    const poor = prog.buyTrack(data, { ...s2, wallet: { seeds: 0, water: 1 } }, power);
    expect(poor.ok).toBe(false);
    if (!poor.ok) expect(poor.reason).toBe(power.currency);
  });
  it('towerBaseStats = def x Power damage x Reach range (prototype: Reach 2 = +10% range)', () => {
    const power = track('thornling', 'power');
    const reach = track('thornling', 'reach');
    const d = data.tower('thornling');
    const base = prog.towerBaseStats(data, save(), 'thornling');
    expect(base.damage).toBeCloseTo(d.damage);
    expect(base.range).toBeCloseTo(d.range);
    const s = save({ levels: { thornling: 2 }, tracks: { [reach.id]: 2 } });
    const t = prog.towerBaseStats(data, s, 'thornling');
    expect(t.damage).toBeCloseTo(d.damage * (1 + (2 - 1) * power.perLevel));   // Power: +8% per level past 1
    expect(t.range).toBeCloseTo(d.range * (1 + 2 * reach.perLevel));           // Reach: +5% per level
  });
  it('Spore Load (+1 cloudRadius): cloud 0.6 -> 0.7 radius, 1.5 -> 1.8 s (prototype)', () => {
    const sp = track('spore_puffer', 'special');
    const t = prog.towerBaseStats(data, save({ tracks: { [sp.id]: 1 } }), 'spore_puffer');
    const cl = t.effects.find((fx) => fx.type === 'spore_cloud');
    expect(cl?.radius).toBeCloseTo(0.7);
    expect(cl?.duration).toBeCloseTo(1.8);
  });
  it('levelCap: base 4, +3 per mature plant (max 10); Overgrowth past the cap with 2 mature', () => {
    const G = data.raw.garden;
    const O = data.raw.infinite.overgrowth;
    expect(prog.levelCap(data, save(), 'thornling')).toBe(G.levelCapBase);                   // 0 mature -> 4
    const one = save({ plots: [mature('thornling'), empty(), empty(), empty()] });
    expect(prog.levelCap(data, one, 'thornling')).toBe(G.levelCapBase + G.levelCapPerPlant); // 7
    const two = save({ plots: [mature('thornling'), mature('thornling'), empty(), empty()] });
    expect(prog.levelCap(data, two, 'thornling')).toBe(Number.POSITIVE_INFINITY);            // 4+3*2 = 10 >= fromLevel-1, needs 2
    expect(prog.maturePlantsFor(data, one, 'thornling')).toBe(1);
    expect(prog.maturePlantsFor(data, one, 'spore_puffer')).toBe(0);
    // at the normal cap, power L5 is out of reach until Overgrowth
    const capped = save({ levels: { thornling: G.levelCapBase } });
    expect(prog.trackCost(data, capped, track('thornling', 'power'))).toBeNull();
    // past the cap: L11 costs costBase x costGrowth^1
    const over = save({ levels: { thornling: O.fromLevel - 1 }, plots: [mature('thornling'), mature('thornling'), empty(), empty()] });
    expect(prog.trackCost(data, over, track('thornling', 'power')))
      .toBe(Math.round(O.costBase * Math.pow(O.costGrowth, 1)));
  });
  it('damageMultFromLevel: linear to L10 (x0.08/level), then x1.04 per Overgrowth level', () => {
    const power = track('thornling', 'power');
    const O = data.raw.infinite.overgrowth;
    expect(prog.damageMultFromLevel(data, save(), 'thornling')).toBeCloseTo(1);
    const l10 = save({ levels: { thornling: 10 } });
    expect(prog.damageMultFromLevel(data, l10, 'thornling')).toBeCloseTo(1 + power.perLevel * 9);
    const l12 = save({ levels: { thornling: 12 }, plots: [mature('thornling'), mature('thornling'), empty(), empty()] });
    expect(prog.damageMultFromLevel(data, l12, 'thornling'))
      .toBeCloseTo((1 + power.perLevel * 9) * Math.pow(O.damageMultPerLevel, 2));
  });
  it('loadoutSlots = economy.loadoutSlots, +1 with the loadout_slot_5 flag', () => {
    expect(prog.loadoutSlots(data, save())).toBe(data.raw.economy.loadoutSlots);   // 4
    const s = save();
    const flagged = { ...s, unlocked: { ...s.unlocked, flags: ['loadout_slot_5'] } };
    expect(prog.loadoutSlots(data, flagged)).toBe(data.raw.economy.loadoutSlots + 1);
  });
});

describe('milestones and match records', () => {
  it('reward courses: 6,10,15,20,25 then every 5; not in-between courses', () => {
    for (const n of [6, 10, 15, 20, 25, 30, 35]) expect(ms.isMilestone(data, n)).toBe(true);
    for (const n of [1, 5, 11, 26, 31]) expect(ms.isMilestone(data, n)).toBe(false);
  });
  it('grantMilestone: course 6 -> first cosmetic + beehive blueprint, no seed bonus', () => {
    const g6 = ms.grantMilestone(data, save(), 6);
    expect(g6.cosmetic).toBe(data.raw.courses.milestoneRewards.cosmetics[0]);
    expect(g6.blueprint).toBe('beehive');
    expect(g6.bonusSeeds).toBe(0);
    expect(g6.save.unlocked.cosmetics).toContain(g6.cosmetic);
    expect(g6.save.unlocked.blueprints).toContain('beehive');
  });
  it('recordMatch: first clear pays Seeds + course flag; replays keep best; losses pay but grant nothing', () => {
    const s0 = save();
    const w1 = prog.recordMatch(data, s0, { courseN: 1, won: true, stars: 2, seeds: 32, wavesCleared: 10 });
    expect(w1.save.wallet.seeds).toBe(1e6 + 32);
    expect(w1.save.courses.course_1).toEqual({ stars: 2, best: 10 });
    expect(w1.save.unlocked.flags).toContain('plant:spore_puffer');
    expect(w1.milestone).toBeNull();                                   // course 1 is not a reward course
    // replay with fewer stars: best sticks, no duplicate flag
    const w1b = prog.recordMatch(data, w1.save, { courseN: 1, won: true, stars: 1, seeds: 20, wavesCleared: 6 });
    expect(w1b.save.courses.course_1).toEqual({ stars: 2, best: 10 });
    expect(w1b.save.wallet.seeds).toBe(1e6 + 52);
    expect(w1b.save.unlocked.flags.filter((f) => f === 'plant:spore_puffer')).toHaveLength(1);
    // loss on a flag course: seeds paid, no flag pushed
    const loss = prog.recordMatch(data, w1b.save, { courseN: 2, won: false, stars: 0, seeds: 26, wavesCleared: 4 });
    expect(loss.save.courses.course_2).toEqual({ stars: 0, best: 4 });
    expect(loss.save.unlocked.flags).not.toContain('plant:sunburst_daisy');
    expect(loss.milestone).toBeNull();
  });
  it('reward course first clear: cosmetic + blueprint + course flag; repeat clear grants nothing more', () => {
    const s0 = save();
    const w6 = prog.recordMatch(data, s0, { courseN: 6, won: true, stars: 1, seeds: 65, wavesCleared: 10 });
    expect(w6.milestone).toEqual({ course: 6, cosmetic: 'pot_skin:glazed_blue', blueprint: 'beehive' });
    expect(w6.bonusSeeds).toBe(0);
    expect(w6.save.unlocked.flags).toContain('rain_barrel_max_6');     // courses.milestones['6']
    const again = prog.recordMatch(data, w6.save, { courseN: 6, won: true, stars: 3, seeds: 65, wavesCleared: 10 });
    expect(again.milestone).toBeNull();
    expect(again.save.courses.course_6).toEqual({ stars: 3, best: 10 });
    expect(again.save.unlocked.blueprints.filter((b) => b === 'beehive')).toHaveLength(1);
  });
  it('blueprints exhausted (course 30): 2x 3-star Seed bonus, PAID into the wallet (design fix)', () => {
    const bonus = Math.round(seedsFor(data, { wavesCleared: 10, stars: 3, seedMult: courseRules(data, 30).mult.seeds }) * 2);
    const w = prog.recordMatch(data, save(), { courseN: 30, won: true, stars: 3, seeds: 65, wavesCleared: 10 });
    // milestone index 5: the 6th cosmetic ('birdbath'), past the last of the 5 blueprints -> seed bonus
    expect(w.milestone).toEqual({ course: 30, cosmetic: 'birdbath', blueprint: null });
    expect(w.bonusSeeds).toBe(bonus);
    expect(w.save.wallet.seeds).toBe(1e6 + 65 + bonus);
  });
});

describe('blueprint buildings', () => {
  it('build: unknown -> invalid, ungranted -> locked, built -> max, broke -> seeds; success spends and appends', () => {
    const s0 = save();
    const unknownId = bl.build(data, s0, 'ghost');
    expect(unknownId.ok).toBe(false);
    if (!unknownId.ok) expect(unknownId.reason).toBe('invalid');
    const locked = bl.build(data, s0, 'beehive');
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.reason).toBe('locked');
    const granted = { ...s0, unlocked: { ...s0.unlocked, blueprints: ['beehive'] } };
    const built = must(bl.build(data, granted, 'beehive'));
    expect(built.buildings).toContain('beehive');
    expect(built.wallet.seeds).toBe(1e6 - (data.raw.courses.milestoneRewards.blueprints[0]?.buildCostSeeds ?? 0));
    const twice = bl.build(data, built, 'beehive');
    expect(twice.ok).toBe(false);
    if (!twice.ok) expect(twice.reason).toBe('max');
    const poor = bl.build(data, { ...granted, wallet: { seeds: 1, water: 0 } }, 'beehive');
    expect(poor.ok).toBe(false);
    if (!poor.ok) expect(poor.reason).toBe('seeds');
  });
  it('effects: beehive growTimeMult 0.85, drip waterRateMult 1.15, worm_bin compostCostMult 0.9, cold frame + greenhouse +3 plots', () => {
    const s = save({ buildings: ['beehive'] });
    expect(bl.buildingMult(data, s, 'growTimeMult')).toBe(0.85);
    const w = save({ buildings: ['drip_irrigation'] });
    expect(bl.buildingMult(data, w, 'waterRateMult')).toBe(1.15);
    const c = save({ buildings: ['worm_bin'] });
    expect(bl.buildingMult(data, c, 'compostCostMult')).toBe(0.9);
    const p = save({ buildings: ['cold_frame', 'greenhouse'] });
    expect(bl.buildingSum(data, p, 'extraPlots')).toBe(3);
    expect(bl.buildingSum(data, save(), 'extraPlots')).toBe(0);
  });
});

describe('offline gains', () => {
  it('36 h away (cap 24 h): barrel + mature plants x cap window; mid-window maturer earns from maturity; withers', () => {
    // Prototype selftest scenario: rate = barrel 10/h + mature plants; window = first 24 h after leaving.
    const savedAt = 1000;                                  // any non-zero epoch (0 would read as "unset")
    const now = savedAt + 36 * HOUR;
    const s0 = save({
      savedAt,
      plots: [
        { plantId: 'frostmint', plantedAt: savedAt - 60 * HOUR, growSeconds: 1, mature: false, withered: false },  // matured long before leaving
        { plantId: 'thornling', plantedAt: savedAt, growSeconds: 3600, mature: false, withered: false },           // matures 1 h into the absence
        empty(), empty(),
      ],
    });
    const r = offlineGains(data, s0, now);
    // barrel 10/h x 24 h + frostmint 8/h x 24 h + thornling 6/h x 23 h = 570 (node-verified exact floats)
    const expected = Math.floor(data.raw.garden.rainBarrel.baseWaterPerHour / 3600 * 86400
      + data.plant('frostmint').waterPerSecond * 86400
      + data.plant('thornling').waterPerSecond * (86400 - 3600));
    expect(expected).toBe(570);
    expect(r.water).toBe(expected);
    expect(r.save.wallet.water).toBe(1e6 + expected);                     // credited into the wallet, not just reported
    expect(r.seconds).toBe(36 * 3600);
    expect(r.cappedSeconds).toBe(24 * 3600);
    expect(r.matured).toEqual([0, 1]);                                    // tickGrowth catches up both past-due plots
    expect(plotAt(r.save.plots, 1).mature).toBe(true);
    // away > cap: everything past its grow time is withered (cosmetic; a garden visit clears it)
    expect(plotAt(r.save.plots, 0).withered).toBe(true);
    expect(plotAt(r.save.plots, 1).withered).toBe(true);
  });
  it('short absence: no cap, no withering; a plot maturing inside the window earns only its tail', () => {
    const savedAt = 1000;
    const now = savedAt + HOUR;
    const growS = data.plant('thornling').growSeconds;          // 600 s = 10 min
    const s0 = save({
      savedAt,
      plots: [{ plantId: 'thornling', plantedAt: savedAt, growSeconds: growS, mature: false, withered: false }, empty(), empty(), empty()],
    });
    const r = offlineGains(data, s0, now);
    // barrel 10/h x 1 h + thornling 6/h x 50 min = 15 (node-verified exact)
    const expected = Math.floor(data.raw.garden.rainBarrel.baseWaterPerHour / 3600 * 3600
      + data.plant('thornling').waterPerSecond * (3600 - growS));
    expect(expected).toBe(15);
    expect(r.water).toBe(expected);
    expect(r.save.wallet.water).toBe(1e6 + r.water);
    expect(r.cappedSeconds).toBe(3600);
    expect(r.matured).toEqual([0]);
    expect(plotAt(r.save.plots, 0).withered).toBe(false);
  });
});