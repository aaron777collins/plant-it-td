// Target selection. Pure: picks from candidates already filtered by range/flying in towers.js.
/** @import { Enemy, TargetMode } from '../../types/world.js' */

/** Order shown in the tower panel's segmented control. */
export const TARGET_MODES = /** @type {const} */ (['first', 'last', 'strong', 'close']);

/**
 * @param {TargetMode} mode
 * @param {readonly Enemy[]} candidates   in range, targetable by this tower
 * @param {(e: Enemy) => number} distTo    distance from the tower
 * @returns {Enemy | null}
 */
export function pickTarget(mode, candidates, distTo) {
  let best = null, bestScore = -Infinity;
  for (const e of candidates) {
    const score = mode === 'first' ? e.dist : mode === 'last' ? -e.dist : mode === 'strong' ? e.hp : -distTo(e);
    if (score > bestScore) { bestScore = score; best = e; }
  }
  return best;
}
