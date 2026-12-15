// Tower-defense sim rules: damage/effects/status, economy payouts, tower actions, headless full matches.
// The headless matches are the balance backbone: courses 1..30 must finish without throwing, and identical
// setups must produce identical results (the sim never draws randomness; ctx.rng is seeded by the caller).
import { describe, it, expect } from 'vitest';
import { createGameData } from '../src/data/gameData.js';
import { createEventBus } from '../src/core/events.js';
import { createRng, hashCourse } from '../src/core/rng.js';
import { freshSave } from '../src/core/storage.js';
import { SIM_DT } from '../src/core/loop.js';
import balance from '../vendor/balance.json';
import { generateCourse } from '../src/sim/gen/course.js';
import { createMatch, stepMatch, startNextWave, quitMatch } from '../src/sim/td/match.js';
import { placeTower, upgradeTower, sellTower } from '../src/sim/td/towers.js';
import { leakEnemy } from '../src/sim/td/enemies.js';
import { damage, applyEffect } from '../src/sim/td/effects.js';
import { impactAt } from '../src/sim/td/projectiles.js';
import { updateWaves } from '../src/sim/td/waves.js';
import { seedsFor } from '../src/sim/td/economy.js';

const data = createGameData(/** @type {any} */ (balance));

/**
 * A match with everything unlocked, extra sunlight and towers spread along the path, ready to run. Towers go on
 * the buildable tile nearest each evenly-sampled path cell (scan order alone clusters them at the entrance and
 * lets fliers through — the sim is right, a clustered test setup is not).
 * @param {number} n  course number
 * @param {string[] | null} towers  tower ids to place (null = a spread anti-air/ground mix)
 * @param {number} [maxTowers]
 * @param {boolean} [fifthSlot]  grant the loadout_slot_5 milestone flag
 */
function setupMatch(n, towers = null, maxTowers = 24, fifthSlot = false) {
  const course = generateCourse(data, n);
  const save = freshSave({ startPlots: 4, starterTowers: data.starterTowers, now: 0 });
  save.unlocked.towers = data.towers.map((t) => t.id);
  if (fifthSlot) save.unlocked.flags.push('loadout_slot_5');
  const ids = towers ?? ['thornling', 'frostmint', 'sunburst_daisy', 'spore_puffer', 'snapjaw', 'pinecone_mortar'];
  save.loadout = ids;
  const events = createEventBus();
  const ctx = { data, events, rng: createRng(hashCourse(n)) };
  const match = createMatch(ctx, course, save);
  match.state.sunlight = 100000;
  let placed = 0, i = 0;
  for (const r of course.routes) {
    const step = Math.max(1, Math.floor(r.cells.length / 8));
    for (let k = 0; k < r.cells.length && placed < maxTowers; k += step) {
      const c = r.cells[k];
      if (!c) continue;
      /** @type {{tx: number, ty: number} | null} */
      let best = null, bestD = Infinity;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const tx = c.tx + dx, ty = c.ty + dy;
          if (!match.grid.buildable(tx, ty)) continue;
          const d = dx * dx + dy * dy;
          if (d < bestD) { bestD = d; best = { tx, ty }; }
        }
      }
      if (!best) continue;
      const id = /** @type {string} */ (ids[i++ % ids.length]);
      if (placeTower(match, id, best.tx, best.ty).ok) placed++;
    }
  }
  return { match, events, placed };
}

/** Step until 'over' (or the cap). @param {any} match @param {number} [cap] @returns {number} steps run */
function runToEnd(match, cap = 60000) {
  startNextWave(match);
  let steps = 0;
  while (match.state.phase !== 'over' && steps++ < cap) stepMatch(match, SIM_DT);
  return steps;
}

/** Cheap fingerprint for determinism comparisons. @param {any} m @returns {string} */
const fingerprint = (m) => JSON.stringify({
  phase: m.state.phase, hearts: m.state.hearts, kills: m.state.kills, waves: m.state.wavesCleared,
  sunlight: m.state.sunlight, time: m.state.time, towers: m.state.towers.length,
});

describe('headless matches (port of the prototype selftest)', () => {
  it('courses 1..30 all finish', () => {
    for (let n = 1; n <= 30; n++) {
      const { match, placed } = setupMatch(n);
      expect(placed, `course ${n}: no towers placed`).toBeGreaterThan(0);
      const steps = runToEnd(match);
      expect(match.state.phase, `course ${n} phase`).toBe('over');
      expect(match.state.result, `course ${n} result`).not.toBeNull();
      expect(steps, `course ${n} step cap`).toBeLessThan(60000);
    }
  }, 300000);

  it('course 1 with a full garden is winnable and deterministic', () => {
    const a = setupMatch(1);
    const b = setupMatch(1);
    runToEnd(a.match);
    runToEnd(b.match);
    expect(a.match.state.result?.won).toBe(true);
    expect(a.match.state.result?.wavesCleared).toBe(a.match.course.waves.length);
    // Stars depend on leaks (the Mole boss burrows through level-1 towers); proving 3-star feasibility is the
    // balance-bot's job (see the todo in pure.test.js). Here we pin: wins, clears everything, reproducible.
    expect(a.match.state.result?.stars).toBeGreaterThanOrEqual(1);
    expect(fingerprint(a.match)).toBe(fingerprint(b.match));
  }, 120000);

  it('a loss still pays seeds (no stars)', () => {
    const { match } = setupMatch(10, ['thornling'], 1);
    runToEnd(match);
    expect(match.state.phase).toBe('over');
    expect(match.state.result?.won).toBe(false);
    expect(match.state.result?.stars).toBe(0);
    expect(match.state.result?.seeds).toBeGreaterThan(0);
  }, 120000);

  it('quit counts as a loss with the waves cleared so far', () => {
    const { match } = setupMatch(1);
    startNextWave(match);
    for (let i = 0; i < 600; i++) stepMatch(match, SIM_DT);
    quitMatch(match);
    expect(match.state.phase).toBe('over');
    expect(match.state.result?.won).toBe(false);
    expect(match.state.result?.seeds).toBeGreaterThan(0);
  });
});

/** Minimal match skeleton for rule tests (no grid; only what the code under test touches).
 * @param {any} [course] @param {any} [stateOverride] @returns {any} */
function fakeMatch(course = null, stateOverride = {}) {
  const events = createEventBus();
  /** @type {any} */
  const state = {
    time: 0, sunlight: 0, hearts: 20, heartsStart: 20, waveIndex: 0, wave: null, wavesCleared: 0,
    betweenT: 0, calledEarly: false, towers: [], enemies: [], projectiles: [], clouds: [], patches: [],
    loadout: [], kills: 0, lastHeart: false, nextUid: 1, routeTurn: 0, result: null, ...stateOverride,
  };
  const c = course ?? { n: 1, waves: [], mult: { hp: 1, sunlight: 1, seeds: 1 } };
  return /** @type {any} */ ({ course: c, ctx: { data, events, rng: createRng(1) }, events, state });
}

/** A pest object without a grid (pos set directly).
 * @param {string} id @param {number} x @param {number} y @param {number} [hp]
 * @returns {import('../src/types/world.js').Enemy} */
function fakeEnemy(id, x, y, hp = 10000) {
  const def = data.enemy(id);
  return {
    uid: 0, id, hp, maxHp: hp, route: 0, dist: 0, progress: 0, pos: { x, y }, dir: 0, alive: true,
    flying: def.flying, untargetable: false, burrowClock: 0, lastHitT: -99, reward: def.reward,
    isBoss: def.isBoss, status: [],
  };
}

describe('damage, armor and status effects', () => {
  it('armor subtracts per hit; armorPierce and poison bypass it; the min fraction floors the hit', () => {
    const m = fakeMatch();
    const beetle = fakeEnemy('beetle', 0, 0);           // armor 4
    expect(damage(m, beetle, 50)).toBe(46);
    const snail = fakeEnemy('garden_snail', 0, 0);      // armor 8
    expect(damage(m, snail, 3)).toBeCloseTo(0.6);       // max(3 - 8, 0.2 * 3)
    expect(damage(m, beetle, 50, { armorPierce: 10 })).toBe(50);
    expect(damage(m, beetle, 50, { ignoresArmor: true })).toBe(50);
  });

  it('poison stacks up to maxStacks, then replaces the stack closest to expiry', () => {
    const m = fakeMatch();
    const e = fakeEnemy('aphid', 0, 0);
    /** @type {import('../src/types/balance.js').EffectDef} */
    const fx = { type: 'poison', amount: 5, duration: 3, maxStacks: 2 };
    applyEffect(m, e, fx);
    applyEffect(m, e, fx);
    expect(e.status.filter((s) => s.type === 'poison')).toHaveLength(2);
    const first = /** @type {any} */ (e.status[0]);
    first.timeLeft = 0.5;
    applyEffect(m, e, fx);
    const stacks = e.status.filter((s) => s.type === 'poison');
    expect(stacks).toHaveLength(2);
    expect(stacks.some((s) => s.timeLeft === 0.5)).toBe(false);
  });

  it('slow: strongest wins; stun: bosses are immune', () => {
    const m = fakeMatch();
    const e = fakeEnemy('aphid', 0, 0);
    applyEffect(m, e, { type: 'slow', amount: 0.3, duration: 2 });
    applyEffect(m, e, { type: 'slow', amount: 0.2, duration: 5 });   // weaker: ignored
    applyEffect(m, e, { type: 'slow', amount: 0.5, duration: 1 });   // stronger: replaces
    expect(e.status.find((s) => s.type === 'slow')).toMatchObject({ amount: 0.5, timeLeft: 1 });
    const mole = fakeEnemy('mole', 0, 0);
    applyEffect(m, mole, { type: 'stun', duration: 1 });
    expect(mole.status).toHaveLength(0);
    applyEffect(m, e, { type: 'stun', duration: 1 });
    expect(e.status.find((s) => s.type === 'stun')?.timeLeft).toBe(1);
  });
});

/** A stand-in tower (stats snapshot shape) for impact tests. @param {any} [over] @returns {any} */
function impactTower(over = {}) {
  return {
    uid: 1, id: 'thornling', tx: 0, ty: 0, pos: { x: 0, y: 0 }, tier: 1, mode: 'first',
    stats: {
      id: 'thornling', damage: 10, fireRate: 1, range: 5, minRange: 0, splashRadius: 0,
      targets: ['ground'], attack: 'projectile', chargeSeconds: 0, projectile: null, effects: [],
      perk: null, shots: 1, poisonMaxStacks: 1, armorPierce: 0, slowBonus: 0, splashBonus: 0, ...over,
    },
    cooldown: 0, charging: null, aim: 0, kills: 0, spent: 0,
  };
}

describe('impacts: pierce and spore clouds', () => {
  it('a pierce shot hits several pests around the impact point', () => {
    const m = fakeMatch();
    const target = fakeEnemy('aphid', 5, 5); target.uid = 2;
    const near = fakeEnemy('aphid', 5.2, 5); near.uid = 3;
    const far = fakeEnemy('aphid', 6.5, 5); far.uid = 4;
    m.state.enemies.push(target, near, far);
    const t = impactTower({ projectile: { speed: 10, splashRadius: 0, pierce: 2 } });
    impactAt(m, t, target, 5, 5, { pierceLeft: 2 });
    expect(target.hp).toBe(9990);
    expect(near.hp).toBe(9990);
    expect(far.hp).toBe(10000);
  });

  it('a spore cloud impact places the zone, emits td:cloud, and poisons only on its own ticks', () => {
    const m = fakeMatch();
    const poison = { type: 'poison', amount: 4, duration: 2 };
    const cloud = { type: 'spore_cloud', radius: 0.8, duration: 3, tickEvery: 1, appliesPoisonStacks: 2 };
    const t = impactTower({ effects: [poison, cloud], projectile: { speed: 8, splashRadius: 0 } });
    /** @type {any[]} */
    const seen = [];
    m.events.on('td:cloud', (/** @type {any} */ p) => seen.push(p));
    const e = fakeEnemy('aphid', 1, 1);
    m.state.enemies.push(e);
    impactAt(m, t, e, 1, 1);
    expect(m.state.clouds).toHaveLength(1);
    expect(m.state.clouds[0]).toMatchObject({ r: 0.8, stacks: 2, towerUid: 1 });
    expect(seen).toHaveLength(1);
    // The impact itself applies the tower's poison effect once; the zone adds stacks on its ticks.
    expect(e.status.filter((s) => s.type === 'poison')).toHaveLength(1);
  });
});

describe('waves: clear bonus, perfect-wave heal, last-heart warning', () => {
  const course = () => ({
    n: 1,
    waves: [{ index: 0, spawns: [], lanes: [], split: false, bonus: 30, boss: false }],
    mult: { hp: 1, sunlight: 2, seeds: 1 },
  });

  it('a perfect wave restores a heart (capped at start) and pays bonus x sunlight mult', () => {
    const m = fakeMatch(course(), {
      phase: 'clearing', hearts: 18,
      wave: { index: 0, t: 1, groups: [], leaks: 0, early: false, spawnedAll: true },
    });
    /** @type {any[]} */
    const restored = [];
    m.events.on('match:heartRestored', (/** @type {any} */ p) => restored.push(p));
    updateWaves(m, SIM_DT);
    expect(m.state.hearts).toBe(19);
    expect(restored).toEqual([{ hearts: 19, amount: 1 }]);
    expect(m.state.sunlight).toBe(60);           // 30 x mult.sunlight 2
    expect(m.state.wavesCleared).toBe(1);
    expect(m.state.phase).toBe('won');           // single-wave course
  });

  it('a leaked wave does not heal; calling early pays +callEarlyBonus', () => {
    const m = fakeMatch(course(), {
      phase: 'clearing', hearts: 18,
      wave: { index: 0, t: 1, groups: [], leaks: 1, early: true, spawnedAll: true },
    });
    updateWaves(m, SIM_DT);
    expect(m.state.hearts).toBe(18);
    expect(m.state.sunlight).toBe(66);           // 30 x 2 x 1.1
  });

  it('hearts reaching 1 fire match:lastHeart {on: true}', () => {
    const m = fakeMatch(course(), {
      phase: 'clearing', hearts: 2,
      wave: { index: 0, t: 1, groups: [], leaks: 0, early: false, spawnedAll: true },
    });
    /** @type {any[]} */
    const seen = [];
    m.events.on('match:lastHeart', (/** @type {any} */ p) => seen.push(p));
    const e = fakeEnemy('aphid', 0, 0);
    leakEnemy(m, e);
    expect(m.state.hearts).toBe(1);
    expect(m.state.lastHeart).toBe(true);
    expect(seen).toEqual([{ on: true }]);
  });
});

describe('economy payouts (the prototype pinned numbers)', () => {
  it('course 1: 3-star win = 65 seeds, loss on wave 5 = 32, bloom doubles', () => {
    expect(seedsFor(data, { wavesCleared: 10, stars: 3, seedMult: 1 })).toBe(65);   // 20 + 3x10 + 5x3
    expect(seedsFor(data, { wavesCleared: 4, stars: 0, seedMult: 1 })).toBe(32);    // 20 + 3x4
    expect(seedsFor(data, { wavesCleared: 10, stars: 3, seedMult: 2 })).toBe(130);
  });
});

describe('tower actions', () => {
  it('place pays and occupies; upgrade re-snapshots; sell refunds 70% of spent', () => {
    const { match } = setupMatch(1, ['thornling'], 1);
    /** @type {{tx: number, ty: number} | null} */
    let spot = null;
    for (let ty = 0; ty < match.course.height && !spot; ty++) {
      for (let tx = 0; tx < match.course.width && !spot; tx++) {
        if (match.grid.buildable(tx, ty)) spot = { tx, ty };
      }
    }
    expect(spot).not.toBeNull();
    if (!spot) return;
    match.state.sunlight = 5000;
    const placed = placeTower(match, 'thornling', spot.tx, spot.ty);
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;
    const tower = placed.value;
    expect(match.state.sunlight).toBe(5000 - data.tower('thornling').cost);
    const again = placeTower(match, 'thornling', spot.tx, spot.ty);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.reason).toBe('tile');
    const up = upgradeTower(match, tower);
    expect(up.ok).toBe(true);
    expect(tower.tier).toBe(2);
    expect(tower.stats.damage).toBeGreaterThan(data.tower('thornling').damage);
    const before = match.state.sunlight;
    const sold = sellTower(match, tower);
    expect(sold.ok).toBe(true);
    expect(match.state.sunlight).toBe(before + Math.floor(tower.spent * balance.economy.sellRefund));
    expect(match.grid.buildable(spot.tx, spot.ty)).toBe(true);
  });

  it('a tower outside the loadout cannot be placed', () => {
    const { match } = setupMatch(1, ['thornling'], 1);
    const res = placeTower(match, 'frostmint', 0, 0);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('loadout');
  });
});