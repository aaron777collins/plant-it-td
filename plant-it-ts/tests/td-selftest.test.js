// Port of the prototype's headless selftest combat scenarios (plant-it-td/tools/selftest.mjs + docs/TODO.md
// Phase 1 "Selftest cases for every perk and trait"): the attack/perk/trait behaviours tests/td.test.js does not
// already cover. Fully deterministic: real balance.json, injected Rng, no Date.now / Math.random.
import { describe, it, expect } from 'vitest';
import { createGameData } from '../src/data/gameData.js';
import { createEventBus } from '../src/core/events.js';
import { createRng } from '../src/core/rng.js';
import { freshSave } from '../src/core/storage.js';
import { SIM_DT } from '../src/core/loop.js';
import balance from '../vendor/balance.json';
import { generateCourse } from '../src/sim/gen/course.js';
import { createMatch, stepMatch, startNextWave, updateZones } from '../src/sim/td/match.js';
import { statsFor, updateTowers } from '../src/sim/td/towers.js';
import { spawnEnemy, place } from '../src/sim/td/enemies.js';
import { impactAt } from '../src/sim/td/projectiles.js';
import { damage, applyEffect, tickStatus, speedMult } from '../src/sim/td/effects.js';
import { towerBaseStats } from '../src/sim/garden/progression.js';
/** @import { Match } from '../src/sim/td/match.js' */
/** @import { Enemy } from '../src/types/world.js' */

const data = createGameData(/** @type {any} */ (balance));

/**
 * Minimal match skeleton (no grid): everything the fake-tower scenarios touch. towerStats carries the real base
 * stats so statsFor can apply tiers + the tier-3 perk on top.
 * @param {string[]} [towerIds]
 * @returns {any}
 */
function fakeMatch(towerIds = []) {
  const events = createEventBus();
  const save = freshSave({ startPlots: 4, starterTowers: data.starterTowers, now: 0 });
  /** @type {Record<string, import('../src/types/world.js').TowerStats>} */
  const towerStats = {};
  for (const id of towerIds) towerStats[id] = towerBaseStats(data, save, id);
  /** @type {any} */
  const state = {
    time: 0, sunlight: 0, hearts: 20, heartsStart: 20, waveIndex: 0, wave: null, wavesCleared: 0,
    betweenT: 0, calledEarly: false, towers: [], enemies: [], projectiles: [], clouds: [], patches: [],
    loadout: [], kills: 0, lastHeart: false, nextUid: 1, routeTurn: 0, result: null,
  };
  return /** @type {any} */ ({
    course: { n: 1, waves: [], mult: { hp: 1, sunlight: 1, seeds: 1 } },
    ctx: { data, events, rng: createRng(1) }, events, state, towerStats,
  });
}

/**
 * A placed-style tower whose stats snapshot is statsFor(towerId, tier).
 * @param {any} m @param {string} towerId @param {number} tier @param {number} tx @param {number} ty
 * @returns {any}
 */
function towerAt(m, towerId, tier, tx, ty) {
  /** @type {any} */
  const t = {
    uid: m.state.nextUid++, id: towerId, tx, ty, pos: { x: tx + 0.5, y: ty + 0.5 }, tier, mode: 'first',
    stats: statsFor(m, towerId, tier), cooldown: 0, charging: null, aim: 0, kills: 0, spent: 0,
  };
  m.state.towers.push(t);
  return t;
}

/** A pest without a grid (pos set directly; uid assigned by the caller).
 * @param {string} id @param {number} x @param {number} y @param {number} [hp]
 * @returns {Enemy} */
function pest(id, x, y, hp) {
  const def = data.enemy(id);
  const maxHp = hp ?? def.hp;
  return {
    uid: 0, id, hp: maxHp, maxHp, route: 0, dist: 0, progress: 0, pos: { x, y }, dir: 0, alive: true,
    flying: def.flying, untargetable: false, burrowClock: 0, lastHitT: -99, reward: def.reward,
    isBoss: def.isBoss, status: [],
  };
}

/** Real match (full grid, no towers) for the scenarios that need route geometry.
 * @param {number} [seed] @param {import('../src/types/world.js').Course} [course]
 * @returns {Match} */
function realMatch(seed = 7, course) {
  const c = course ?? generateCourse(data, 1);
  const save = freshSave({ startPlots: 4, starterTowers: data.starterTowers, now: 0 });
  return createMatch({ data, events: createEventBus(), rng: createRng(seed) }, c, save);
}

describe('charged_beam (Sunburst Daisy)', () => {
  it('locks the impact point when the charge starts; a pest that outruns it is missed', () => {
    const m = fakeMatch(['sunburst_daisy']);
    const t = towerAt(m, 'sunburst_daisy', 1, 0, 0);
    const runner = pest('aphid', 2, 0.5); runner.uid = 1; runner.progress = 0.5;
    const stay = pest('aphid', 1.5, 0); stay.uid = 2;
    m.state.enemies.push(runner, stay);
    updateTowers(m, SIM_DT);                                   // starts the charge on the furthest-along target
    expect(t.charging).toMatchObject({ x: 2, y: 0.5 });        // locked WHERE THE TARGET WAS
    runner.pos.x += 2;                                          // the charge winds for 0.5 s; the pest sprints on
    updateTowers(m, 0.5);                                       // charge lands at the locked point
    expect(runner.hp).toBe(runner.maxHp);                       // missed: it outran the splash (1.0 tiles)
    expect(stay.hp).toBe(stay.maxHp - 16);                      // the pest that held still took the splash
  });
});

describe('aura_pulse (Frostmint)', () => {
  it('hits every pest in range but skips burrowed Moles', () => {
    const m = fakeMatch(['frostmint']);
    const t = towerAt(m, 'frostmint', 1, 0, 0);
    const a = pest('aphid', 1, 0.5); a.uid = 1;
    const b = pest('caterpillar', 0.5, 1.5); b.uid = 2;
    const mole = pest('mole', 1.5, 0.5); mole.uid = 3; mole.untargetable = true;   // burrowed
    m.state.enemies.push(a, b, mole);
    updateTowers(m, SIM_DT);
    expect(a.hp).toBeLessThan(a.maxHp);
    expect(b.hp).toBeLessThan(b.maxHp);
    expect(a.status.some((s) => s.type === 'slow')).toBe(true);
    expect(mole.hp).toBe(mole.maxHp);                        // burrowed = untargetable, untouched
    mole.untargetable = false;                               // surfaces
    t.cooldown = 0;
    updateTowers(m, SIM_DT);
    expect(mole.hp).toBeLessThan(mole.maxHp);
  });
});

describe('spore_cloud (Spore Puffer)', () => {
  it('poisons ground pests on its ticks but never affects flyers', () => {
    const m = fakeMatch();
    const ground = pest('aphid', 0.2, 0); ground.uid = 1;
    const flyer = pest('locust', 0, 0.2); flyer.uid = 2;
    m.state.enemies.push(ground, flyer);
    m.state.clouds.push({
      pos: { x: 0, y: 0 }, r: 1, timeLeft: 2, towerUid: 1, tickEvery: 0.5, acc: 0.5, stacks: 2,
      poison: { type: 'poison', amount: 4, duration: 2, maxStacks: 5 },
    });
    updateZones(m, 0.5);                                     // acc reaches tickEvery -> one tick
    expect(ground.status.filter((s) => s.type === 'poison')).toHaveLength(2);
    expect(flyer.status).toHaveLength(0);
  });
});

describe('tier-3 perks (one scenario each)', () => {
  it('multishot (Thornling): a volley hits the two best targets', () => {
    const m = fakeMatch(['thornling']);
    expect(statsFor(m, 'thornling', 3).shots).toBe(2);
    towerAt(m, 'thornling', 3, 0, 0);
    const e1 = pest('aphid', 2, 0.5); e1.uid = 1; e1.progress = 0.5;
    const e2 = pest('aphid', 1, 0.5); e2.uid = 2; e2.progress = 0.4;
    const e3 = pest('aphid', 1.5, 0); e3.uid = 3; e3.progress = 0.3;
    m.state.enemies.push(e1, e2, e3);
    updateTowers(m, SIM_DT);
    expect(m.state.projectiles).toHaveLength(2);
    expect(m.state.projectiles.map((/** @type {any} */ p) => p.targetUid).sort()).toEqual([1, 2]);
  });

  it('slow (Frostmint): the perk replaces the on-hit slow with 50% for 2 s', () => {
    const m = fakeMatch(['frostmint']);
    const slow = statsFor(m, 'frostmint', 3).effects.find((fx) => fx.type === 'slow');
    expect(slow).toMatchObject({ amount: 0.5, duration: 2 });
    const e = pest('aphid', 0, 0);
    applyEffect(m, e, /** @type {any} */ (slow));
    expect(speedMult(e)).toBeCloseTo(0.5);
  });

  it('poison_max_stacks (Spore Puffer): 5 stacks, the 6th replaces the oldest', () => {
    const m = fakeMatch(['spore_puffer']);
    const s = statsFor(m, 'spore_puffer', 3);
    expect(s.poisonMaxStacks).toBe(5);
    const poison = s.effects.find((fx) => fx.type === 'poison');
    expect(poison?.maxStacks).toBe(5);
    const e = pest('garden_snail', 0, 0);
    for (let i = 0; i < 6; i++) applyEffect(m, e, /** @type {any} */ (poison));
    expect(e.status.filter((st) => st.type === 'poison')).toHaveLength(5);
  });

  it('splash_radius (Sunburst Daisy): the wider splash hits everything inside 1.5', () => {
    const m = fakeMatch(['sunburst_daisy']);
    const s = statsFor(m, 'sunburst_daisy', 3);
    expect(s.splashRadius).toBe(1.5);
    const t = towerAt(m, 'sunburst_daisy', 3, 0, 0);
    const near = pest('aphid', 1.2, 0); near.uid = 1;
    const far = pest('aphid', 2.2, 0); far.uid = 2;
    m.state.enemies.push(near, far);
    impactAt(m, t, null, 0, 0);
    expect(near.hp).toBeLessThan(near.maxHp);
    expect(far.hp).toBe(far.maxHp);
  });

  it('execute (Snapjaw): instant kill below 15% HP; bosses are immune', () => {
    const m = fakeMatch(['snapjaw']);
    const s = statsFor(m, 'snapjaw', 3);
    expect(s.perk).toMatchObject({ type: 'execute', amount: 0.15, bossImmune: true });
    const t = towerAt(m, 'snapjaw', 3, 0, 0);
    const weak = pest('aphid', 1, 0); weak.uid = 1; weak.maxHp = 100; weak.hp = 10;      // 10% < 15%
    const strong = pest('aphid', 1, 0); strong.uid = 2; strong.maxHp = 1000; strong.hp = 500;
    const boss = pest('mole', 1, 0); boss.uid = 3; boss.maxHp = 5000; boss.hp = 500;     // 10%, but a boss
    m.state.enemies.push(weak, strong, boss);
    impactAt(m, t, weak, 1, 0);
    expect(weak.alive).toBe(false);                       // executed
    impactAt(m, t, strong, 1, 0);
    expect(strong.alive).toBe(true);
    expect(strong.hp).toBe(500 - s.damage);              // ordinary tier-3 hit instead of the execute
    impactAt(m, t, boss, 1, 0);
    expect(boss.alive).toBe(true);
    expect(boss.hp).toBe(500 - (s.damage - data.enemy('mole').armor));   // hit, not executed (armor applies)
  });

  it('burn_patch (Pinecone Mortar): the seed-shrapnel zone keeps hurting ground pests, then expires', () => {
    const m = fakeMatch(['pinecone_mortar']);
    const s = statsFor(m, 'pinecone_mortar', 3);
    expect(s.perk).toMatchObject({ type: 'burn_patch', amount: 8, duration: 2 });
    const t = towerAt(m, 'pinecone_mortar', 3, 0, 0);
    const ground = pest('caterpillar', 0.3, 0, 10000); ground.uid = 1;
    const flyer = pest('locust', 0, 0.3); flyer.uid = 2;
    m.state.enemies.push(ground, flyer);
    impactAt(m, t, null, 0, 0);
    expect(m.state.patches).toHaveLength(1);
    expect(m.state.patches[0]).toMatchObject({ dps: 8, timeLeft: 2 });
    const afterImpact = ground.hp;                        // the splash hit once
    updateZones(m, 1);
    expect(ground.hp).toBeCloseTo(afterImpact - 8, 9);   // 8 dps for a second (caterpillar: no armor)
    expect(flyer.hp).toBe(flyer.maxHp);                  // zones never hit fliers
    expect(m.state.patches[0]?.timeLeft).toBeCloseTo(1);
    updateZones(m, 1);
    expect(m.state.patches).toHaveLength(0);             // the zone expires
  });
});

describe('flying pests', () => {
  it('fly the straight entrance -> bed line, ignoring the path', () => {
    const m = realMatch();
    const locust = spawnEnemy(m, 'locust', 0, 0);
    const R = /** @type {import('../src/sim/td/grid.js').RouteGeometry} */ (m.grid.routes[locust.route]);
    const spawn = R.spawn, bed = m.course.bed;
    expect(locust.pos.x).toBeCloseTo(spawn.x + 0.5);
    expect(locust.pos.y).toBeCloseTo(spawn.y + 0.5);
    locust.dist = R.flyLength / 2;
    place(m, locust);
    expect(locust.pos.x).toBeCloseTo(spawn.x + 0.5 + (bed.tx - spawn.x) / 2);
    expect(locust.pos.y).toBeCloseTo(spawn.y + 0.5 + (bed.ty - spawn.y) / 2);
    expect(locust.progress).toBeCloseTo(0.5);
  });
});

describe('slug regen trait', () => {
  it('heals 3% max HP/s after the 2 s delay; a fresh hit pauses it', () => {
    const m = realMatch();
    const slug = spawnEnemy(m, 'slug', 0, 0);
    damage(m, slug, 50);
    slug.lastHitT = -10;                                  // delay already elapsed
    const before = slug.hp;
    for (let i = 0; i < 30; i++) stepMatch(m, SIM_DT);   // one sim second
    expect(slug.hp - before).toBeCloseTo(slug.maxHp * 0.03, 6);
    damage(m, slug, 10);                                 // hit again: the delay restarts
    const hit = slug.hp;
    for (let i = 0; i < 30; i++) stepMatch(m, SIM_DT);
    expect(slug.hp).toBe(hit);
  });
});

describe('mole burrow trait', () => {
  it('is untargetable for 2 s of every 8 s cycle, then surfaces', () => {
    const m = realMatch();
    /** @type {boolean[]} */
    const downs = [];
    m.ctx.events.on('td:burrow', (/** @type {any} */ p) => downs.push(p.down));
    const mole = spawnEnemy(m, 'mole', 0, 0);
    expect(mole.untargetable).toBe(false);
    for (let i = 0; i < 250; i++) stepMatch(m, SIM_DT);  // ~8.3 s: past `every`
    expect(mole.untargetable).toBe(true);
    for (let i = 0; i < 70; i++) stepMatch(m, SIM_DT);   // ~2.3 s more: past `duration`
    expect(mole.untargetable).toBe(false);
    expect(downs).toEqual([true, false]);
  });
});

describe('armor rules', () => {
  it('poison ticks ignore armor entirely', () => {
    const m = fakeMatch();
    const beetle = pest('beetle', 0, 0);                 // armor 4
    const hp0 = beetle.hp;
    damage(m, beetle, 10);
    expect(hp0 - beetle.hp).toBe(6);                    // 10 - 4 armor
    beetle.hp = hp0; beetle.status = [];
    applyEffect(m, beetle, { type: 'poison', amount: 10, duration: 2, maxStacks: 1 });
    tickStatus(m, beetle, 1);
    expect(hp0 - beetle.hp).toBeCloseTo(10, 9);         // full 10 dps for 1 s, no armor subtraction
  });
});

describe('aphid swarm trait', () => {
  it('spawn offsets stay inside the spread and are deterministic per seed', () => {
    const spread = data.enemyTraits.swarmSpread;
    /** @param {number} seed @returns {Match} */
    const run = (seed) => {
      const m = realMatch(seed);
      for (let i = 0; i < 6; i++) spawnEnemy(m, 'aphid', 0, 0);
      spawnEnemy(m, 'caterpillar', 0, 0);
      return m;
    };
    const a = run(42), b = run(42);
    for (const e of a.state.enemies) {
      expect(e.dist).toBeGreaterThanOrEqual(0);
      expect(e.dist).toBeLessThanOrEqual(e.id === 'aphid' ? spread : 0);   // only swarm pests get an offset
    }
    // The clump is real, not a stack: the offsets actually vary.
    expect(new Set(a.state.enemies.filter((e) => e.id === 'aphid').map((e) => e.dist)).size).toBeGreaterThan(1);
    expect(a.state.enemies.map((e) => [e.id, e.dist, e.pos.x, e.pos.y]))
      .toEqual(b.state.enemies.map((e) => [e.id, e.dist, e.pos.x, e.pos.y]));
  });

  it('a wave of aphids arrives clustered (positions within a tight window)', () => {
    const spread = data.enemyTraits.swarmSpread;
    /** @param {number} seed @returns {Match} */
    const runWave = (seed) => {
      const course = {
        ...generateCourse(data, 1),
        waves: [{
          index: 0, lanes: [0], split: false, bonus: 0, boss: false,
          spawns: [
            { enemy: 'aphid', count: 8, gap: 0.01, delay: 0, lane: 0 },
            { enemy: 'caterpillar', count: 2, gap: 0.01, delay: 0, lane: 0 },
          ],
        }],
      };
      const m = realMatch(seed, course);
      startNextWave(m);
      for (let i = 0; i < 4; i++) stepMatch(m, SIM_DT);   // the whole group spawns inside this window
      return m;
    };
    const a = runWave(42), b = runWave(42);
    const aphids = a.state.enemies.filter((e) => e.id === 'aphid');
    expect(aphids).toHaveLength(8);
    // Tight window: spawn offsets <= spread; the spawn window adds at most a few steps of movement.
    const window = spread + 0.15;
    for (const e of aphids) {
      for (const f of aphids) {
        expect(Math.hypot(e.pos.x - f.pos.x, e.pos.y - f.pos.y)).toBeLessThanOrEqual(window);
      }
    }
    // Control: caterpillars carry no swarm trait (their no-offset spawn is pinned by the test above).
    expect(a.state.enemies.filter((e) => e.id === 'caterpillar')).toHaveLength(2);
    // Same seed -> the same clump.
    expect(a.state.enemies.map((e) => [e.id, e.pos.x, e.pos.y]))
      .toEqual(b.state.enemies.map((e) => [e.id, e.pos.x, e.pos.y]));
  });
});