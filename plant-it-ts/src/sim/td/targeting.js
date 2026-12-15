// Target selection. Pure: candidates arrive pre-filtered by the caller (towers.js uses canTarget).
/** @import { Enemy, TargetMode, Tower } from '../../types/world.js' */

/** Order shown in the tower panel's segmented control. */
export const TARGET_MODES = /** @type {const} */ (['first', 'last', 'strong', 'close']);

/**
 * Score for a mode (prototype ordering; 'first'/'last' use progress, which is comparable across forked routes of
 * different lengths — 'first' = furthest along the path).
 * @param {TargetMode} mode @param {Enemy} e @param {(e: Enemy) => number} distTo @returns {number}
 */
function score(mode, e, distTo) {
  return mode === 'first' ? e.progress : mode === 'last' ? -e.progress : mode === 'strong' ? e.hp : -distTo(e);
}

/**
 * @param {TargetMode} mode
 * @param {readonly Enemy[]} candidates   in range, targetable by this tower
 * @param {(e: Enemy) => number} distTo    distance from the tower
 * @returns {Enemy | null}
 */
export function pickTarget(mode, candidates, distTo) {
  let best = null, bestScore = -Infinity;
  for (const e of candidates) {
    const s = score(mode, e, distTo);
    if (s > bestScore) { bestScore = s; best = e; }
  }
  return best;
}

/**
 * Up to `count` pests, best first (multishot volleys).
 * @param {TargetMode} mode @param {readonly Enemy[]} candidates @param {(e: Enemy) => number} distTo @param {number} count
 * @returns {Enemy[]}
 */
export function pickTargets(mode, candidates, distTo, count) {
  return candidates
    .map((e) => ({ e, s: score(mode, e, distTo) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, count)
    .map((x) => x.e);
}

/**
 * Live, surfaced pest this tower may hit right now (ground/air targets, range, minRange blind spot).
 * @param {Tower} t @param {Enemy} e @returns {boolean}
 */
export function canTarget(t, e) {
  if (!e.alive || e.untargetable) return false;
  const s = t.stats;
  if (e.flying ? !s.targets.includes('air') : !s.targets.includes('ground')) return false;
  const d2 = (t.pos.x - e.pos.x) ** 2 + (t.pos.y - e.pos.y) ** 2;
  return d2 <= s.range * s.range && d2 >= s.minRange * s.minRange;
}

/**
 * Live, surfaced pests within r of (x, y): splash, aura pulses, spore clouds, seed-shrapnel patches.
 * @param {readonly Enemy[]} enemies @param {number} x @param {number} y @param {number} r
 * @param {{air?: boolean, ground?: boolean}} [kinds]
 * @returns {Enemy[]}
 */
export function inRadius(enemies, x, y, r, kinds = {}) {
  const { air = true, ground = true } = kinds;
  const r2 = r * r;
  /** @type {Enemy[]} */
  const out = [];
  for (const e of enemies) {
    if (!e.alive || e.untargetable) continue;
    if (e.flying ? !air : !ground) continue;
    if ((e.pos.x - x) ** 2 + (e.pos.y - y) ** 2 <= r2) out.push(e);
  }
  return out;
}