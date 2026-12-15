// Sprite cache: SVG strings (window.SPRITES) -> rasterised canvases at the sizes we draw, created lazily, reused forever.
// Drawing an SVG image every frame is far too slow on phones; always draw from this cache.
// Pot skins (cosmetics) recolour the SVG string before rasterising (window.POT_SKINS; assets/README.md); biomes work
// the same way: tile_* sprites get the 3 base grassColors replaced by the biome's grass palette (assets/biomes.json).
// Rasterised at sizePx x devicePixelRatio (rounded to device pixels), keyed by logical size, LRU-capped for zoom
// levels. get() returns null until the SVG has decoded — layers skip that sprite for the frame.
/** @import { SpriteTable, BiomeData } from '../types/content.js' */

/**
 * @typedef {object} SpriteCache
 * @property {(id: string, sizePx?: number, opts?: {skin?: string, biome?: string, flipX?: boolean}) => CanvasImageSource | null}
 *   get  null while the image is still decoding (draw nothing that frame); unknown ids log once and return null
 * @property {(ids: string[], sizePx: number) => Promise<void>} preload  await before showing a screen; resolves even
 *   when art is missing (screens must never hang on assets)
 * @property {(id: string) => string | null} dataUrl   data: URL for <img> in DOM UI; null for unknown ids
 */

/** LRU cap on rasterised canvases: zoom levels x skins x biomes x sizes; 500 stays well inside phone memory. */
const MAX_ENTRIES = 500;

/**
 * Create the cache. `biomes` is optional: without it a {biome} opt is a no-op (grass keeps base colours).
 * @param {SpriteTable} sprites @param {Record<string, Record<string, string>>} potSkins @param {BiomeData} [biomes]
 * @returns {SpriteCache}
 */
export function createSpriteCache(sprites, potSkins, biomes) {
  const dpr = () => Math.min(2, (typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 0) || 1);
  /** @type {Map<string, CanvasImageSource>} insertion order = oldest first (LRU) */
  const cache = new Map();
  /** @type {Map<string, HTMLImageElement>} variant (id|skin|biome) -> decoding image */
  const images = new Map();
  /** @type {Map<string, string | null>} */
  const urls = new Map();
  const warned = new Set();
  // Base pot/rim colours = the terracotta skin (the default art); every other skin replaces from those.
  const BASE = /** @type {{pot: string, rim: string}} */ (potSkins.terracotta ?? { pot: '#c8693a', rim: '#e3844c' });

  /** data: URL of the unrecoured SVG for <img> in DOM UI. */
  /** @param {string} id @returns {string | null} */
  function dataUrl(id) {
    if (!urls.has(id)) {
      const svg = sprites[id];
      urls.set(id, svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : null);
    }
    return urls.get(id) ?? null;
  }

  /** SVG variant: pot skin swaps pot/rim colours; biome swaps the 3 base grassColors on tile_* (string replace). */
  /** @param {string} id @param {{skin?: string, biome?: string}} [opts] @returns {string | null} */
  function svgFor(id, opts) {
    let svg = sprites[id];
    if (!svg) {
      if (!warned.has(id)) { warned.add(id); console.warn('[sprites] missing sprite', id); }
      return null;
    }
    const skin = opts?.skin;
    if (skin && skin !== 'terracotta' && potSkins[skin]) {
      const s = potSkins[skin];
      if (s.pot) svg = svg.split(BASE.pot).join(s.pot);
      if (s.rim) svg = svg.split(BASE.rim).join(s.rim);
    }
    const biomeId = opts?.biome;
    if (biomeId && biomes && id.startsWith('tile_')) {
      const b = biomes.biomes[biomeId];
      const base = biomes.grassColors;
      if (b && base) {
        for (let i = 0; i < base.length; i++) {
          const from = base[i], to = b.grass?.[i];
          if (from && to) svg = svg.split(from).join(to);
        }
      }
    }
    return svg;
  }

  /** Decoding <image> for a variant; onload drops that variant's stale rasters (re-rasterise at the new dpr). */
  /** @param {string} variant @param {string} url @returns {HTMLImageElement} */
  function imageFor(variant, url) {
    let img = images.get(variant);
    if (!img) {
      img = new Image();
      img.onload = () => { for (const k of [...cache.keys()]) if (k.startsWith(variant + '|')) cache.delete(k); };
      img.src = url;
      images.set(variant, img);
    }
    return img;
  }

  /** @param {number} w @param {number} h @returns {OffscreenCanvas | HTMLCanvasElement} */
  function makeCanvas(w, h) {
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  /**
   * Rasterised canvas (logical sizePx, device-pixel raster), or null when unknown / still decoding.
   * @param {string} id @param {number} [sizePx] @param {{skin?: string, biome?: string, flipX?: boolean}} [opts]
   * @returns {CanvasImageSource | null}
   */
  function get(id, sizePx = 64, opts = {}) {
    const size = Math.max(1, Math.round(sizePx));
    const variant = id + '|' + (opts.skin ?? '') + '|' + (opts.biome ?? '');
    const key = variant + '|' + size + '|' + (opts.flipX ? 'f' : 'n');
    const hit = cache.get(key);
    if (hit) { cache.delete(key); cache.set(key, hit); return hit; }   // LRU touch
    const svg = svgFor(id, opts);
    if (!svg) return null;
    const img = imageFor(variant, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    if (!img.complete || !img.naturalWidth) return null;   // still decoding: draw nothing that frame
    const raster = Math.max(1, Math.round(size * dpr()));
    const aspect = img.naturalWidth / img.naturalHeight || 1;
    const w = aspect >= 1 ? raster : Math.round(raster * aspect);
    const h = aspect >= 1 ? Math.round(raster / aspect) : raster;
    const canvas = makeCanvas(w, h);
    const g = canvas.getContext('2d');
    if (!g) return null;
    if (opts.flipX) { g.translate(w, 0); g.scale(-1, 1); }
    g.drawImage(img, 0, 0, w, h);
    cache.set(key, canvas);
    while (cache.size > MAX_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
    return canvas;
  }

  /**
   * Warm decoding + rasterisation of the default variants before a screen shows. Never rejects.
   * @param {string[]} ids @param {number} [sizePx]
   * @returns {Promise<void>}
   */
  function preload(ids, sizePx = 64) {
    return Promise.all(ids.map((id) => new Promise((resolve) => {
      const svg = svgFor(id);
      if (!svg) { resolve(undefined); return; }
      const img = imageFor(id, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
      const done = () => { get(id, sizePx); resolve(undefined); };
      if (img.complete && img.naturalWidth) { done(); return; }
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', () => resolve(undefined), { once: true });
    }))).then(() => {});
  }

  return { get, preload, dataUrl };
}
