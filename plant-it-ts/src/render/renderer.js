// Match renderer: draws a Match through the camera in fixed layers. Read-only over sim state; never mutates it.
// Layer order (back to front) is the LAYERS array; each layer is its own module with draw(view).
// Static layers (terrain, path, decor) are pre-rendered to one offscreen canvas per course and redrawn only on resize.
import { transformOf } from './camera.js';
import { drawTerrain } from './layers/terrain.js';
import { drawTowers } from './layers/towers.js';
import { drawEnemies } from './layers/enemies.js';
import { drawProjectiles } from './layers/projectiles.js';
import { drawOverlays } from './layers/overlays.js';
/** @import { Camera } from './camera.js' */
/** @import { SpriteCache } from './spriteCache.js' */
/** @import { ParticleSystem } from '../fx/particles.js' */
/** @import { Match } from '../sim/td/match.js' */

/** World px per tile. Sprites are authored on a 64 px grid. */
export const TILE = 64;

/**
 * Everything a layer may read for one frame.
 * @typedef {object} View
 * @property {CanvasRenderingContext2D} ctx
 * @property {Match} match
 * @property {SpriteCache} sprites
 * @property {ParticleSystem} fx
 * @property {number} alpha          interpolation between the last two sim steps (smooth motion at any fps)
 * @property {number} time           seconds, for idle animation
 * @property {import('../types/content.js').BiomeData} [biomes]  biome palettes + decor (terrain layer recolours
 *   grass and picks decor per course.theme; optional so tests/fakes can omit it)
 * @property {{selectedUid: number | null, hover: {tx: number, ty: number} | null, placing: string | null}} ui
 */

/** @type {ReadonlyArray<(v: View) => void>} */
const LAYERS = [drawTerrain, drawTowers, drawEnemies, drawProjectiles, (v) => v.fx.draw(v.ctx, 'world'), drawOverlays];

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {{draw: (view: Omit<View, 'ctx'>, cam: Camera) => void, resize: () => {w: number, h: number}}}
 */
export function createRenderer(canvas) {
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  let dpr = 1;
  return {
    resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      return { w, h };
    },
    draw(view, cam) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const t = transformOf(cam, dpr), shake = view.fx.shakeOffset();
      ctx.setTransform(t.scale, 0, 0, t.scale, t.ox + shake.x * dpr, t.oy + shake.y * dpr);
      const full = { ...view, ctx };
      for (const layer of LAYERS) layer(full);
    },
  };
}
