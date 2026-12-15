// spriteCache tests: node has no canvas, so Image/document are stubbed with recording fakes. Covers data URLs,
// warn-once for unknown ids, null-while-decoding, raster sizes, pot-skin + biome recolouring (asserted on the data
// URL the fake image received), cache keys by size/flip/variant, the LRU cap and preload.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { createSpriteCache } from '../src/render/spriteCache.js';

/** @type {Record<string, string>} */
const SPRITES = {
  tower_thornling: '<svg><path fill="#c8693a" d="M0 0"/><path fill="#e3844c" d="M1 1"/></svg>',
  tile_grass: '<svg><rect fill="#4fae45"/><rect fill="#93d86a"/><rect fill="#2f7a3a"/></svg>',
};
/** @type {Record<string, Record<string, string>>} */
const POT_SKINS = {
  terracotta: { name: 'Terracotta', pot: '#c8693a', rim: '#e3844c' },
  glazed_blue: { name: 'Glazed Blue', pot: '#2f6f9e', rim: '#4a90c2' },
};
const BIOMES = {
  grassColors: ['#4fae45', '#93d86a', '#2f7a3a'],
  biomes: {
    meadow: { name: 'Meadow', grass: ['#4fae45', '#93d86a', '#2f7a3a'] },
    orchard: { name: 'Orchard', grass: ['#8db64f', '#c8dd6c', '#5c7a28'] },
  },
};

/** Every src assigned to a fake image, in order (recolour assertions read the last one). */
/** @type {string[]} */
let srcs = [];
/** 'sync' = the image decodes immediately; 'pending' = it never does. */
let decodeMode = 'sync';

class FakeImage {
  constructor() {
    this.onload = null;
    this.complete = decodeMode === 'sync';
    this.naturalWidth = this.complete ? 64 : 0;
    this.naturalHeight = this.complete ? 64 : 0;
    this._src = '';
  }
  /** @param {string} u */
  set src(u) { this._src = u; srcs.push(u); }
  /** @returns {string} */
  get src() { return this._src; }
  addEventListener() {}
}

/** @returns {any} canvas-ish stub capturing width/height. */
function fakeCanvas() {
  return { width: 0, height: 0, getContext: () => ({ translate() {}, scale() {}, drawImage() {} }) };
}

beforeEach(() => {
  srcs = [];
  decodeMode = 'sync';
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('document', { createElement: () => fakeCanvas() });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** @param {string | null | undefined} url @returns {string} */
const decoded = (url) => decodeURIComponent(url ?? '');

describe('spriteCache basics', () => {
  it('dataUrl round-trips known ids and nulls unknown ones', () => {
    const c = createSpriteCache(SPRITES, POT_SKINS);
    const u = c.dataUrl('tower_thornling');
    expect(u?.startsWith('data:image/svg+xml')).toBe(true);
    expect(decoded(u)).toContain('#c8693a');
    expect(c.dataUrl('nope')).toBeNull();
  });

  it('unknown ids warn exactly once and return null', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const c = createSpriteCache(SPRITES, POT_SKINS);
    expect(c.get('nope')).toBeNull();
    expect(c.get('nope')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('spriteCache raster behaviour', () => {
  it('returns null while the SVG is still decoding, a canvas once it is not', () => {
    decodeMode = 'pending';
    const c = createSpriteCache(SPRITES, POT_SKINS);
    expect(c.get('tower_thornling')).toBeNull();
    expect(c.get('tower_thornling', 64)).toBeNull();
    decodeMode = 'sync';
    const fresh = createSpriteCache(SPRITES, POT_SKINS);
    /** @type {any} */
    const canvas = fresh.get('tower_thornling', 64);
    expect(canvas.width).toBe(64);
    expect(canvas.height).toBe(64);
  });

  it('recolours pot + rim for a skin, leaves the base alone otherwise', () => {
    const c = createSpriteCache(SPRITES, POT_SKINS);
    c.get('tower_thornling', 64, { skin: 'glazed_blue' });
    const svg = decoded(srcs.at(-1));
    expect(svg).toContain('#2f6f9e');
    expect(svg).toContain('#4a90c2');
    expect(svg).not.toContain('#c8693a');
    c.get('tower_thornling', 64, { skin: 'terracotta' });
    expect(decoded(srcs.at(-1))).toContain('#c8693a');
  });

  it('recolors tile_* grass per biome, but not other sprites', () => {
    const c = createSpriteCache(SPRITES, POT_SKINS, BIOMES);
    c.get('tile_grass', 64, { biome: 'orchard' });
    const svg = decoded(srcs.at(-1));
    expect(svg).toContain('#8db64f');
    expect(svg).not.toContain('#4fae45');
    c.get('tower_thornling', 64, { biome: 'orchard' });
    expect(decoded(srcs.at(-1))).not.toContain('#8db64f');
    c.get('tile_grass', 64);
    expect(decoded(srcs.at(-1))).toContain('#4fae45');
  });

  it('keys the cache by size, flip and variant (same key -> same raster)', () => {
    const c = createSpriteCache(SPRITES, POT_SKINS);
    const a = c.get('tower_thornling', 64);
    expect(c.get('tower_thornling', 64)).toBe(a);
    expect(c.get('tower_thornling', 32)).not.toBe(a);
    expect(c.get('tower_thornling', 64, { flipX: true })).not.toBe(a);
    expect(c.get('tower_thornling', 64, { skin: 'glazed_blue' })).not.toBe(a);
  });

  it('preloads without hanging on missing art and warms the cache', async () => {
    const c = createSpriteCache(SPRITES, POT_SKINS);
    await expect(c.preload(['tower_thornling', 'missing_id'], 64)).resolves.toBeUndefined();
    expect(c.get('tower_thornling', 64)).not.toBeNull();
  });

  it('evicts oldest entries past the LRU cap', () => {
    const c = createSpriteCache(SPRITES, POT_SKINS);
    const first = c.get('tower_thornling', 1);
    for (let s = 2; s <= 502; s++) c.get('tower_thornling', s);   // 501 more entries
    expect(c.get('tower_thornling', 1)).not.toBe(first);          // evicted -> re-rasterised
  });
});
