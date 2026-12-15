// Sprite cache: SVG strings (window.SPRITES) -> rasterised canvases at the sizes we draw, created lazily, reused forever.
// Drawing an SVG image every frame is far too slow on phones; always draw from this cache.
// Pot skins (cosmetics) are applied by recolouring the SVG string before rasterising (window.POT_SKINS; assets/README.md).
import { todo } from '../core/assert.js';
/** @import { SpriteTable } from '../types/content.js' */

/**
 * @typedef {object} SpriteCache
 * @property {(id: string, sizePx: number, opts?: {skin?: string, biome?: string, flipX?: boolean}) => CanvasImageSource | null}
 *   get  null while the image is still decoding (draw nothing that frame); unknown ids log once and return null
 * @property {(ids: string[], sizePx: number) => Promise<void>} preload  await before showing a screen
 * @property {(id: string) => string} dataUrl   for <img> in DOM UI
 */

/**
 * TODO(render/sprites): implement with Image + data URL -> OffscreenCanvas (fallback HTMLCanvasElement), key by
 *   id|size|skin|biome|flip; recolour tile_* grass per biome (content.biomes, assets/biomes.json); round size to device pixels, cap memory (LRU) for zoom levels.
 * @param {SpriteTable} sprites @param {Record<string, Record<string, string>>} potSkins
 * @returns {SpriteCache}
 */
export function createSpriteCache(sprites, potSkins) {
  return todo('render/spriteCache.createSpriteCache');
}
