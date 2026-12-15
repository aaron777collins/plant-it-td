// towers layer tests: animOffset (the pure body-transform math, prototype port). Drawing itself needs a canvas and
// is covered by the match screen smoke pass.
import { describe, it, expect } from 'vitest';
import { animOffset } from '../src/render/layers/towers.js';

describe('animOffset', () => {
  it('is the identity with no anim or k = 0', () => {
    expect(animOffset(undefined, 0, 0)).toEqual({ dx: 0, dy: 0, sx: 1, sy: 1 });
    expect(animOffset('recoil', 0, 0)).toEqual({ dx: 0, dy: 0, sx: 1, sy: 1 });
  });

  it('recoil pushes back along the aim, peaking at k = 0.5', () => {
    const r = animOffset('recoil', 0.5, 0);
    expect(r.dx).toBeCloseTo(-4); expect(r.dy).toBeCloseTo(0);
    expect(r.sx).toBeCloseTo(1.06); expect(r.sy).toBeCloseTo(0.94);
    const u = animOffset('recoil', 0.5, Math.PI / 2);
    expect(u.dx).toBeCloseTo(0); expect(u.dy).toBeCloseTo(-4);
  });

  it('lunge pushes forward along the aim', () => {
    const l = animOffset('lunge', 0.5, 0);
    expect(l.dx).toBeCloseTo(14); expect(l.dy).toBeCloseTo(0);
    expect(l.sx).toBeCloseTo(1.08); expect(l.sy).toBeCloseTo(1.08);
  });

  it('puff and lob squash at the peak', () => {
    const p = animOffset('puff', 0.5, 0);
    expect(p.dx).toBe(0); expect(p.sx).toBeCloseTo(1.12); expect(p.sy).toBeCloseTo(0.9);
    const b = animOffset('lob', 0.5, 0);
    expect(b.sx).toBeCloseTo(1.08); expect(b.sy).toBeCloseTo(0.85);
  });

  it('eases with sin(k*PI): peak at 0.5, zero at the ends', () => {
    expect(animOffset('lunge', 0.25, 0).dx).toBeCloseTo(14 * Math.SQRT1_2);
    expect(animOffset('lunge', 1, 0).dx).toBeCloseTo(0);
  });
});