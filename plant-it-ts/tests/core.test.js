import { describe, it, expect, vi } from 'vitest';
import { createRng, hashCourse } from '../src/core/rng.js';
import { createEventBus } from '../src/core/events.js';
import { createStore } from '../src/core/store.js';
import { createLoop, SIM_DT } from '../src/core/loop.js';

describe('rng (FROZEN: values pinned against the prototype)', () => {
  it('hashCourse matches the prototype', () => {
    expect([hashCourse(1), hashCourse(6), hashCourse(300)]).toEqual([34794308, 1318114411, 1924920651]);
  });
  it('mulberry32 sequence matches the prototype', () => {
    const r = createRng(12345);
    expect([r.next(), r.next(), r.next()]).toEqual([0.9797282677609473, 0.3067522644996643, 0.484205421525985]);
  });
  it('int is inclusive and pick rejects empty arrays', () => {
    const r = createRng(1);
    const seen = new Set(Array.from({ length: 500 }, () => r.int(1, 3)));
    expect([...seen].sort()).toEqual([1, 2, 3]);
    expect(() => r.pick([])).toThrow();
  });
});

describe('event bus', () => {
  it('delivers, unsubscribes, and isolates handler errors', () => {
    const onError = vi.fn();
    const bus = createEventBus(onError);
    /** @type {string[]} */
    const got = [];
    const off = bus.on('screen', (p) => got.push(p.name));
    bus.on('screen', () => { throw new Error('boom'); });
    bus.emit('screen', { name: 'garden' });
    off();
    bus.emit('screen', { name: 'match' });
    expect(got).toEqual(['garden']);
    expect(onError).toHaveBeenCalledTimes(2);
  });
});

describe('store', () => {
  it('notifies selectors only when the selected value changes', () => {
    const store = createStore({ a: 1, b: 1 });
    /** @type {number[]} */
    const seen = [];
    store.select((s) => s.a, (v) => seen.push(v), { immediate: false });
    store.update((s) => ({ ...s, b: 2 }));
    store.update((s) => ({ ...s, a: 5 }));
    expect(seen).toEqual([5]);
  });
});

describe('loop', () => {
  it('runs fixed steps scaled by speed', () => {
    let t = 0;
    /** @type {FrameRequestCallback} */
    let cb = () => {};
    /** @type {number[]} */
    const steps = [];
    const loop = createLoop({ step: (dt) => steps.push(dt), render: () => {} }, { now: () => t, raf: (f) => { cb = f; return 1; }, caf: () => {} });
    loop.setSpeed(3);
    loop.start();
    t = 100; cb(t);
    expect(steps.length).toBe(Math.floor(0.1 * 3 / SIM_DT));
  });
});
