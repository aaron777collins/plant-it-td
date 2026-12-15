// Match camera: fit the map to the play area, zoom 1..MAX_ZOOM, pan, clamp so the map never leaves the screen.
// Pure math (no DOM), fully implemented and unit tested; the renderer and input both use it.
import { clamp } from '../core/math.js';

export const MAX_ZOOM = 3;

/**
 * @typedef {object} Camera
 * @property {number} zoom     1 = whole map fits
 * @property {number} cx       world px at the centre of the view
 * @property {number} cy
 * @property {number} viewW    css px of the play area
 * @property {number} viewH
 * @property {number} worldW   map size in world px
 * @property {number} worldH
 */

/** @param {number} worldW @param {number} worldH @param {number} viewW @param {number} viewH @returns {Camera} */
export function createCamera(worldW, worldH, viewW, viewH) {
  return { zoom: 1, cx: worldW / 2, cy: worldH / 2, viewW, viewH, worldW, worldH };
}

/** Screen px per world px. @param {Camera} c */
export const scaleOf = (c) => Math.min(c.viewW / c.worldW, c.viewH / c.worldH) * c.zoom;

/** Keep the centre inside the map so you can't pan into the void. @param {Camera} c @returns {Camera} */
export function clampCamera(c) {
  const s = scaleOf(c);
  const halfW = Math.min(c.worldW / 2, c.viewW / s / 2), halfH = Math.min(c.worldH / 2, c.viewH / s / 2);
  return { ...c, cx: clamp(c.cx, halfW, c.worldW - halfW), cy: clamp(c.cy, halfH, c.worldH - halfH) };
}

/** @param {Camera} c @param {number} sx @param {number} sy @returns {{x: number, y: number}} */
export function screenToWorld(c, sx, sy) {
  const s = scaleOf(c);
  return { x: c.cx + (sx - c.viewW / 2) / s, y: c.cy + (sy - c.viewH / 2) / s };
}

/** @param {Camera} c @param {number} wx @param {number} wy @returns {{x: number, y: number}} */
export function worldToScreen(c, wx, wy) {
  const s = scaleOf(c);
  return { x: (wx - c.cx) * s + c.viewW / 2, y: (wy - c.cy) * s + c.viewH / 2 };
}

/** Pan by a screen-space drag. @param {Camera} c @param {number} dx @param {number} dy */
export function pan(c, dx, dy) {
  const s = scaleOf(c);
  return clampCamera({ ...c, cx: c.cx - dx / s, cy: c.cy - dy / s });
}

/** Zoom by factor f keeping the world point under (sx, sy) fixed. @param {Camera} c @param {number} f @param {number} sx @param {number} sy */
export function zoomAt(c, f, sx, sy) {
  const before = screenToWorld(c, sx, sy);
  const z = { ...c, zoom: clamp(c.zoom * f, 1, MAX_ZOOM) };
  const after = screenToWorld(z, sx, sy);
  return clampCamera({ ...z, cx: z.cx + before.x - after.x, cy: z.cy + before.y - after.y });
}

/** The canvas transform for this camera (apply with ctx.setTransform(a, 0, 0, a, e, f)).
 * @param {Camera} c @param {number} dpr @returns {{scale: number, ox: number, oy: number}} */
export function transformOf(c, dpr) {
  const s = scaleOf(c);
  return { scale: s * dpr, ox: (c.viewW / 2 - c.cx * s) * dpr, oy: (c.viewH / 2 - c.cy * s) * dpr };
}
