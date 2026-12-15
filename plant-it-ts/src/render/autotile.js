// Terrain autotiling rules from the art thread (assets/README.md "Terrain sets"). Pure, implemented, unit tested.
//   tile_<kind>_<mask>: mask lists the sides (n,e,s,w order) whose neighbour is the SAME terrain; 'nesw' = surrounded,
//   'none' = lone cell. Inner corners: when both sides next to corner c are the same terrain but the diagonal is not,
//   draw overlay tile_<kind>_notch_<c> on top.
/** @import { TerrainKind } from '../types/world.js' */

/** Terrain kinds that use the mask tile sets. */
export const MASKED = /** @type {ReadonlySet<TerrainKind>} */ (new Set(['water', 'sand', 'stone']));

/**
 * @param {TerrainKind[][]} cells  [y][x]
 * @param {number} x @param {number} y
 * @returns {{base: string, notches: string[]} | null}  null when this kind isn't masked
 */
export function autotile(cells, x, y) {
  const kind = cells[y]?.[x];
  if (!kind || !MASKED.has(kind)) return null;
  /** @param {number} dx @param {number} dy */
  const same = (dx, dy) => cells[y + dy]?.[x + dx] === kind;
  const n = same(0, -1), e = same(1, 0), s = same(0, 1), w = same(-1, 0);
  const mask = (n ? 'n' : '') + (e ? 'e' : '') + (s ? 's' : '') + (w ? 'w' : '');
  /** @type {string[]} */
  const notches = [];
  if (n && e && !same(1, -1)) notches.push(`tile_${kind}_notch_ne`);
  if (n && w && !same(-1, -1)) notches.push(`tile_${kind}_notch_nw`);
  if (s && e && !same(1, 1)) notches.push(`tile_${kind}_notch_se`);
  if (s && w && !same(-1, 1)) notches.push(`tile_${kind}_notch_sw`);
  return { base: `tile_${kind}_${mask || 'none'}`, notches };
}
