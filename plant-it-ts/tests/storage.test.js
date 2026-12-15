import { describe, it, expect } from 'vitest';
import { freshSave, load, persist, exportCode, importCode, SAVE_KEY } from '../src/core/storage.js';

/** In-memory StorageBackend. */
const memory = () => {
  /** @type {Map<string, string>} */
  const m = new Map();
  return {
    /** @param {string} k */ getItem: (k) => m.get(k) ?? null,
    /** @param {string} k @param {string} v */ setItem: (k, v) => { m.set(k, v); },
    /** @param {string} k */ removeItem: (k) => { m.delete(k); },
  };
};
const defaults = () => freshSave({ startPlots: 3, starterTowers: ['thornling'], now: 0 });

describe('storage', () => {
  it('round-trips through the backend', () => {
    const b = memory(); const s = defaults(); s.wallet.seeds = 42;
    expect(persist(b, s, 1000)).toBe(true);
    expect(load(b, defaults()).save.wallet.seeds).toBe(42);
  });
  it('fills keys added since the save was written', () => {
    const b = memory();
    /** @type {any} */
    const old = defaults(); delete old.settings.gardenCritters; delete old.buildings;
    b.setItem(SAVE_KEY, JSON.stringify(old));
    const { save } = load(b, defaults());
    expect(save.settings.gardenCritters).toBe(true);
    expect(save.buildings).toEqual([]);
  });
  it('keeps a corrupt save aside and starts fresh', () => {
    const b = memory(); b.setItem(SAVE_KEY, '{nope');
    const r = load(b, defaults());
    expect(r.recovered).toBe(true);
    expect(b.getItem(SAVE_KEY + '.corrupt')).toBe('{nope');
  });
  it('export/import round-trips, including non-ASCII text', () => {
    const s = defaults(); s.flags.seenTips = ['🌱 tip'];
    expect(importCode(exportCode(s), defaults())).toEqual(s);
    expect(importCode(JSON.stringify(s), defaults())).toEqual(s);
    expect(() => importCode('garbage!!', defaults())).toThrow(/could not be read/);
  });
});
