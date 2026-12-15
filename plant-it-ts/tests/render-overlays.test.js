// overlays layer tests: the pure helpers — warnInfo (when + which lanes), laneEnemies (lane -> pest preview),
// forkPoints (fork cells + leave angles). Drawing needs a canvas; covered by the match screen smoke pass.
import { describe, it, expect } from 'vitest';
import { warnInfo, laneEnemies, forkPoints } from '../src/render/layers/overlays.js';

/** @param {string} enemy @param {number} [lane] @returns {any} */
const sp = (enemy, lane) => ({ enemy, count: 1, gap: 1, delay: 0, lane });

describe('warnInfo', () => {
  /** @param {string} phase @param {number} waveIndex @returns {any} */
  const state = (phase, waveIndex) => ({ phase, waveIndex, wave: null });
  /** @returns {any} */
  const course = () => ({ waves: [{ lanes: [0], spawns: [] }, { lanes: [0, 1], spawns: [] }] });
  it('warns the about-to-start wave lanes during build and between', () => {
    expect(warnInfo(state('build', 1), course())?.lanes).toEqual([0, 1]);
    expect(warnInfo(state('between', 0), course())?.lanes).toEqual([0]);
  });
  it('is silent while pests are already out or the match is over', () => {
    expect(warnInfo(state('spawning', 0), course())).toBeNull();
    expect(warnInfo(state('clearing', 0), course())).toBeNull();
    expect(warnInfo(state('won', 2), course())).toBeNull();
    expect(warnInfo(state('build', 5), course())).toBeNull();   // past the last wave
  });
});

describe('laneEnemies', () => {
  /** @param {any} spawns @param {boolean} split @returns {any} */
  const wave = (spawns, split) => ({ index: 0, lanes: [], spawns, split, bonus: 0, boss: false });
  it('filters by lane and dedupes, in spawn order', () => {
    const w = wave([sp('aphid', 0), sp('beetle', 1), sp('aphid', 0), sp('slug')], false);
    expect(laneEnemies(w, 0)).toEqual(['aphid', 'slug']);    // laneless (undefined) counts for every lane
    expect(laneEnemies(w, 1)).toEqual(['beetle', 'slug']);
  });
  it('split waves spread across lanes: every pest is in every lane', () => {
    const w = wave([sp('aphid', 0), sp('beetle', 1)], true);
    expect(laneEnemies(w, 0)).toEqual(['aphid', 'beetle']);
    expect(laneEnemies(w, 1)).toEqual(['aphid', 'beetle']);
  });
});

describe('forkPoints', () => {
  /** @param {any} routes @returns {any} */
  const c = (routes) => ({ routes });
  it('finds the shared-prefix divergence and both leave angles', () => {
    const pts = forkPoints(c([
      { entrance: 0, cells: [{ tx: 0, ty: 0 }, { tx: 1, ty: 0 }, { tx: 2, ty: 0 }, { tx: 3, ty: 0 }] },
      { entrance: 1, cells: [{ tx: 0, ty: 0 }, { tx: 1, ty: 0 }, { tx: 2, ty: 0 }, { tx: 2, ty: 1 }] },
    ]));
    expect(pts).toHaveLength(1);
    expect(pts[0]?.x).toBe(2);
    expect(pts[0]?.y).toBe(0);
    expect(pts[0]?.angles[0]).toBeCloseTo(0);            // east
    expect(pts[0]?.angles[1]).toBeCloseTo(Math.PI / 2);  // south
  });
  it('is empty for a single route or routes with no shared prefix', () => {
    expect(forkPoints(c([{ entrance: 0, cells: [{ tx: 0, ty: 0 }, { tx: 1, ty: 0 }] }]))).toEqual([]);
    expect(forkPoints(c([
      { entrance: 0, cells: [{ tx: 0, ty: 0 }, { tx: 0, ty: 1 }] },
      { entrance: 1, cells: [{ tx: 5, ty: 5 }, { tx: 5, ty: 6 }] },
    ]))).toEqual([]);
  });
});