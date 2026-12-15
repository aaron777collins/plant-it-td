import { describe, it, expect } from 'vitest';
import { createCamera, zoomAt, pan, screenToWorld, worldToScreen, MAX_ZOOM } from '../src/render/camera.js';
import { autotile } from '../src/render/autotile.js';
import { pickTarget } from '../src/sim/td/targeting.js';
import { offlineEarnings } from '../src/sim/garden/offline.js';
import { createGameData } from '../src/data/gameData.js';
import { starsFor, sellValue } from '../src/sim/td/economy.js';
import balance from '../vendor/balance.json';

describe('camera', () => {
  const cam = createCamera(1024, 640, 1280, 700);
  it('screen <-> world round-trips', () => {
    const z = zoomAt(cam, 2, 300, 200);
    const w = screenToWorld(z, 123, 456), s = worldToScreen(z, w.x, w.y);
    expect(s.x).toBeCloseTo(123); expect(s.y).toBeCloseTo(456);
  });
  it('zoom keeps the point under the cursor fixed and clamps', () => {
    const before = screenToWorld(cam, 640, 350);
    const z = zoomAt(cam, 2, 640, 350), after = screenToWorld(z, 640, 350);
    expect(after.x).toBeCloseTo(before.x); expect(after.y).toBeCloseTo(before.y);
    expect(zoomAt(cam, 100, 0, 0).zoom).toBe(MAX_ZOOM);
    expect(zoomAt(cam, 0.01, 0, 0).zoom).toBe(1);
  });
  it('pan cannot leave the map', () => {
    const z = pan(zoomAt(cam, 3, 640, 350), 1e6, 1e6);
    expect(screenToWorld(z, 0, 0).x).toBeGreaterThanOrEqual(-1e-6);
  });
});

describe('autotile', () => {
  it('builds masks and inner-corner notches', () => {
    /** @type {any} */
    const g = [['water', 'water'], ['water', 'grass']];
    expect(autotile(g, 0, 0)).toEqual({ base: 'tile_water_es', notches: ['tile_water_notch_se'] });
    /** @type {any} */
    const full = [['water', 'water', 'water'], ['water', 'water', 'water'], ['water', 'water', 'grass']];
    expect(autotile(full, 1, 1)).toEqual({ base: 'tile_water_nesw', notches: ['tile_water_notch_se'] });
    expect(autotile(g, 1, 1)).toBeNull();
  });
});

describe('targeting', () => {
  /** @type {any[]} */
  const es = [{ dist: 3, hp: 10 }, { dist: 7, hp: 5 }, { dist: 5, hp: 50 }];
  it.each([['first', 7], ['last', 3], ['strong', 5]])('%s', (mode, dist) => {
    expect(pickTarget(/** @type {any} */ (mode), es, () => 0)?.dist).toBe(dist);
  });
});

describe('offline earnings (Aaron: 24 h cap)', () => {
  it('caps and reports it', () => {
    const r = offlineEarnings({ savedAt: 0, now: 36 * 3600e3, waterPerSecond: 1, capSeconds: 24 * 3600 });
    expect(r).toEqual({ seconds: 86400, water: 86400, capped: true });
  });
});

describe('game data from the real balance.json', () => {
  const data = createGameData(/** @type {any} */ (balance));
  it('indexes and validates', () => {
    expect(data.tower('thornling').name).toBe('Thornling');
    expect(() => data.tower('nope')).toThrow(/Unknown tower/);
    expect(data.starterTowers.length).toBeGreaterThan(0);
    expect(data.researchFor('thornling').map((r) => r.track)).toContain('power');
  });
  it('normalises towers (port of the prototype balance.js)', () => {
    const thorn = data.tower('thornling');
    expect(thorn.projectile?.speed).toBe(10);
    expect(thorn.attack).toBe('projectile');
    expect(thorn.minRange).toBe(0);
    // speed 0 = instant hit: projectile null, splash hoisted to the tower
    const daisy = data.tower('sunburst_daisy');
    expect(daisy.projectile).toBeNull();
    expect(daisy.splashRadius).toBe(1);
    expect(daisy.attack).toBe('charged_beam');
    expect(daisy.chargeSeconds).toBe(0.5);
    const snap = data.tower('snapjaw');
    expect(snap.projectile).toBeNull();
    expect(snap.splashRadius).toBe(0);
    expect(data.tower('frostmint').attack).toBe('aura_pulse');
    // the vendored JSON itself is never mutated
    expect(balance.towers.find((t) => t.id === 'sunburst_daisy').projectile.speed).toBe(0);
  });
  it('normalises enemies (traits are objects, flying/isBoss derived)', () => {
    const mole = data.enemy('mole');
    expect(mole.isBoss).toBe(true);
    expect(mole.traits.map((t) => t.type)).toContain('burrow');
    expect(mole.traits.find((t) => t.type === 'burrow').every).toBe(8);
    const slug = data.enemy('slug');
    expect(slug.traits.find((t) => t.type === 'regen').delay).toBe(2);
    expect(data.enemy('locust').flying).toBe(true);
    expect(data.enemy('aphid').isBoss).toBe(false);
  });
  it('normalises plants (stage_ -> course_, waterPerSecond)', () => {
    expect(data.plant('spore_puffer').unlockReq).toBe('course_1');
    expect(data.plant('thornling').unlockReq).toBeNull();
    expect(data.plant('thornling').waterPerSecond).toBeCloseTo(6 / 3600, 6);
  });
  it('economy helpers', () => {
    expect(starsFor(data, false, 20)).toBe(0);
    expect(starsFor(data, true, 1)).toBe(1);
    expect(sellValue(data, /** @type {any} */ ({ spent: 100 }))).toBe(Math.floor(100 * balance.economy.sellRefund));
  });
});

describe('validate (broken data fails loudly at boot)', () => {
  it('accepts the real balance.json', () => {
    expect(() => createGameData(/** @type {any} */ (structuredClone(balance)))).not.toThrow();
  });
  /** @param {(b: any) => void} mutate @param {RegExp} message */
  const rejects = (mutate, message) => {
    const bad = /** @type {any} */ (structuredClone(balance));
    mutate(bad);
    expect(() => createGameData(bad)).toThrow(message);
  };
  it('rejects broken references', () => {
    rejects((b) => { b.courses.pestPool = [{ enemy: 'ghost', fromCourse: 1, weight: 1 }]; }, /pestPool references unknown enemy/);
    rejects((b) => { b.courses.boss = 'dragon'; }, /courses\.boss/);
    rejects((b) => { b.courses.pestPool = [{ enemy: 'aphid', fromCourse: 9, weight: 1 }]; }, /no pest available on course 1/);
    rejects((b) => { b.plants[0].unlocksTower = 'ghost_tower'; }, /unlocks unknown tower/);
    rejects((b) => { b.research[0].towerId = 'ghost'; }, /unknown tower/);
    rejects((b) => { b.research[0].costs = [5, 4]; }, /not ascending/);
    rejects((b) => { b.towers.forEach((t) => { t.unlockedBy = 'thornling'; }); }, /no starter tower/);
    rejects((b) => { b.towers[0].damage = undefined; }, /missing "damage"/);
    rejects((b) => { delete b.courses; }, /"courses" section is required/);
  });
});

// Every TODO stub becomes a real test as it is implemented. Pending ones are listed so the count is visible.
describe.todo('gen/course: deterministic courses, entrance counts 1/2/3 by course, forks, buildable cells (port selftest)');
describe.todo('td/match: headless match per course 1..30 finishes, perfect wave heals, last heart fires (port selftest)');
describe.todo('garden: plant, rush, buy plot, barrel unlock at course 6, compost, buildings');
describe.todo('balance bots: port tools/balance-sim.mjs and compare to docs/balance-sim-latest.txt');
