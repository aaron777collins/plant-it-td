// enemies layer tests: the pure parts — statusVisuals (tints/shiver/cling from particles.json status specs) and
// showHpBar. Drawing needs a canvas; covered by the match screen smoke pass.
import { describe, it, expect } from 'vitest';
import { statusVisuals, showHpBar, lateralOffset } from '../src/render/layers/enemies.js';
/** @import { StatusEffect, Enemy } from '../src/types/world.js' */
/** @import { StatusOverlaySpec } from '../src/types/content.js' */

const CHILLED = /** @type {StatusOverlaySpec} */ ({
  mode: 'code', tint: { color: '#9fe8ff', alpha: 0.45 }, shiver: { px: 1.5, hz: 11 },
});
const POISONED = /** @type {StatusOverlaySpec} */ ({
  mode: 'cling', sprite: 'fx_spore', perStack: 1, maxShown: 6, tint: { color: '#9b6bd6', alpha: 0.25 },
  orbit: { rx: 0.3, ry: 0.2, offsetY: -0.18, speedDeg: 35 }, size: [9, 12], pulse: { amp: 0.12, hz: 1.4 },
});
/** @param {StatusEffect['type']} type @param {number} timeLeft @returns {StatusEffect} */
const st = (type, timeLeft) => ({ type, amount: 0, timeLeft });

describe('statusVisuals', () => {
  it('is empty with no statuses', () => {
    const sv = statusVisuals([], CHILLED, POISONED);
    expect(sv).toEqual({ tints: [], shiverPx: 0, shiverHz: 0, cling: 0 });
  });
  it('chilled: tint + shiver while a slow is active, nothing once it expires', () => {
    const sv = statusVisuals([st('slow', 1)], CHILLED, POISONED);
    expect(sv.tints).toEqual([{ color: '#9fe8ff', alpha: 0.45 }]);
    expect(sv.shiverPx).toBe(1.5);
    expect(sv.shiverHz).toBe(11);
    expect(statusVisuals([st('slow', 0)], CHILLED, POISONED).tints).toEqual([]);
  });
  it('poisoned: purple tint + one cling sprite per stack, capped by maxShown', () => {
    const sv = statusVisuals([st('poison', 2), st('poison', 1)], CHILLED, POISONED);
    expect(sv.tints).toEqual([{ color: '#9b6bd6', alpha: 0.25 }]);
    expect(sv.cling).toBe(2);
    const many = statusVisuals(Array.from({ length: 8 }, () => st('poison', 1)), null, POISONED);
    expect(many.cling).toBe(6);
  });
  it('perStack multiplies the cling count', () => {
    const sv = statusVisuals([st('poison', 1), st('poison', 1)], null, { ...POISONED, perStack: 2 });
    expect(sv.cling).toBe(4);
  });
  it('ignores statuses without a look and specs without a sprite', () => {
    expect(statusVisuals([st('armor_break', 1), st('stun', 1)], CHILLED, POISONED).cling).toBe(0);
    expect(statusVisuals([st('poison', 1)], null, { ...POISONED, sprite: undefined }).cling).toBe(0);
  });
});

describe('showHpBar', () => {
  /** @param {Partial<Enemy>} o @returns {Enemy} */
  const e = (o) => ({
    uid: 1, id: 'aphid', hp: 10, maxHp: 10, route: 0, dist: 0, progress: 0,
    pos: { x: 0, y: 0 }, dir: 0, alive: true, flying: false, untargetable: false,
    burrowClock: 0, lastHitT: 0, reward: 1, isBoss: false, status: [], ...o,
  });
  it('only when damaged, always for bosses', () => {
    expect(showHpBar(e({}))).toBe(false);
    expect(showHpBar(e({ hp: 5 }))).toBe(true);
    expect(showHpBar(e({ hp: 10, isBoss: true }))).toBe(true);
  });
});

describe('lateralOffset (enemy separation)', () => {
  it('is deterministic, bounded to ±0.11 tiles, and spreads pests out', () => {
    expect(lateralOffset(7)).toBe(lateralOffset(7));
    let spread = false;
    for (let uid = 0; uid < 200; uid++) {
      const off = lateralOffset(uid);
      expect(Math.abs(off)).toBeLessThanOrEqual(0.11);
      if (off > 0.05) spread = true;
    }
    expect(spread).toBe(true);
  });
});