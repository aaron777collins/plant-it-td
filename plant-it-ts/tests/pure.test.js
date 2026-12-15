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
  it('economy helpers', () => {
    expect(starsFor(data, false, 20)).toBe(0);
    expect(starsFor(data, true, 1)).toBe(1);
    expect(sellValue(data, /** @type {any} */ ({ spent: 100 }))).toBe(Math.floor(100 * balance.economy.sellRefund));
  });
});

// Every TODO stub becomes a real test as it is implemented. Pending ones are listed so the count is visible.
describe.todo('gen/course: deterministic courses, entrance counts 1/2/3 by course, forks, buildable cells (port selftest)');
describe.todo('td/match: headless match per course 1..30 finishes, perfect wave heals, last heart fires (port selftest)');
describe.todo('garden: plant, rush, buy plot, barrel unlock at course 6, compost, buildings');
describe.todo('balance bots: port tools/balance-sim.mjs and compare to docs/balance-sim-latest.txt');
