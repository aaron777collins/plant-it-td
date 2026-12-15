// Towers: place, upgrade, sell, retarget, and the per-step attack logic for each AttackKind.
import { todo } from '../../core/assert.js';
/** @import { Match } from './match.js' */
/** @import { Tower, TargetMode } from '../../types/world.js' */
/** @import { Result } from '../context.js' */

/**
 * Validate and place. Fails with 'loadout' | 'tile' | 'sunlight'. Emits td:place.
 * TODO(td/towers): port `canPlace`/`place`.
 * @param {Match} match @param {string} towerId @param {number} tx @param {number} ty
 * @returns {Result<Tower>}
 */
export function placeTower(match, towerId, tx, ty) {
  return todo('sim/td/towers.placeTower');
}

/** Fails with 'max' | 'sunlight'. Emits td:upgrade. @param {Match} match @param {Tower} tower @returns {Result} */
export function upgradeTower(match, tower) {
  return todo('sim/td/towers.upgradeTower');
}

/** Refunds sellValue, frees the tile. Emits td:sell. @param {Match} match @param {Tower} tower @returns {Result<number>} */
export function sellTower(match, tower) {
  return todo('sim/td/towers.sellTower');
}

/** @param {Tower} tower @param {TargetMode} mode */
export function setTargetMode(tower, mode) {
  tower.mode = mode;
}

/**
 * Per step: cooldowns, targeting (targeting.pickTarget), and the attack by kind:
 *   projectile   spawn a projectile (multishot perk at tier 3)
 *   aura_pulse   Frostmint: hit everything in range at once (quiet impacts), slow
 *   charged_beam Sunburst: charge chargeSeconds on a target, then fire; charge resets if the target leaves
 * TODO(td/towers): port `update` from the prototype; keep each attack kind in its own function.
 * @param {Match} match @param {number} dt
 */
export function updateTowers(match, dt) {
  todo('sim/td/towers.updateTowers');
}

/**
 * Stats for a tower at a tier, after permanent upgrades. Used by the tower panel to show "next tier" deltas.
 * @param {Match} match @param {string} towerId @param {number} tier
 * @returns {{damage: number, fireRate: number, range: number, splashRadius: number}}
 */
export function statsFor(match, towerId, tier) {
  return todo('sim/td/towers.statsFor');
}
