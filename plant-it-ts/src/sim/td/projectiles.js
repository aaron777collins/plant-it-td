// Projectiles in flight and their impacts (single target, splash, pierce, spore cloud placement).
import { todo } from '../../core/assert.js';
/** @import { Match } from './match.js' */

/**
 * TODO(td/projectiles): port `update` and `impact` (splash = projectile.splashRadius || tower splashRadius, armorPierce,
 *   spore_cloud pushes a cloud once per impact and emits td:cloud instead of applying per victim).
 * @param {Match} match @param {number} dt
 */
export function updateProjectiles(match, dt) {
  todo('sim/td/projectiles.updateProjectiles');
}
