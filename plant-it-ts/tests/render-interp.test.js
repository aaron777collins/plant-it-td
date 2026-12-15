// interp tests: render-side lerp between the last two committed sim samples (smooth motion at any fps).
import { describe, it, expect } from 'vitest';
import { createInterp } from '../src/render/interp.js';

describe('createInterp', () => {
  it('first sight of a uid snaps to the current position', () => {
    const it = createInterp();
    expect(it.sample(1, 0, 5, 3, 0.5)).toEqual({ x: 5, y: 3 });
  });

  it('lerps prev -> cur across a step and keeps sliding within it', () => {
    const it = createInterp();
    it.sample(1, 0, 0, 0, 0);                       // commit sample at t=0
    expect(it.sample(1, 1, 2, 0, 0.5)).toEqual({ x: 1, y: 0 });   // new step: mid-lerp
    expect(it.sample(1, 1, 2, 0, 0.9)).toEqual({ x: 1.8, y: 0 }); // same step: slides on
    expect(it.sample(1, 1, 2, 0, 0)).toEqual({ x: 0, y: 0 });     // alpha 0 shows prev (one-step lag)
    expect(it.sample(1, 2, 4, 0, 0)).toEqual({ x: 2, y: 0 });     // next step commits: prev was 2
  });

  it('snaps instead of smearing teleports (> 2 tiles in one step)', () => {
    const it = createInterp();
    it.sample(2, 0, 0, 0, 0);
    expect(it.sample(2, 1, 10, 0, 0.5)).toEqual({ x: 10, y: 0 });
  });

  it('snaps when the sim clock restarts (new match reuses uids)', () => {
    const it = createInterp();
    it.sample(3, 300, 7, 7, 0);
    expect(it.sample(3, 0.5, 1, 1, 0.5)).toEqual({ x: 1, y: 1 });
    expect(it.sample(3, 1.5, 3, 1, 0.5)).toEqual({ x: 2, y: 1 });  // lerps normally afterwards
  });

  it('reset drops all samples', () => {
    const it = createInterp();
    it.sample(4, 0, 0, 0, 0);
    it.sample(4, 1, 2, 0, 0.5);
    it.reset();
    expect(it.sample(4, 2, 9, 9, 0.5)).toEqual({ x: 9, y: 9 });   // snaps as a first sight
  });
});