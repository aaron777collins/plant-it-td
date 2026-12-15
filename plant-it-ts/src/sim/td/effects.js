// Damage and status effects. The one place armor, poison stacks, slows and armor break are computed.
import { todo } from '../../core/assert.js';
/** @import { Match } from './match.js' */
/** @import { Enemy } from '../../types/world.js' */
/** @import { EffectDef } from '../../types/balance.js' */

/**
 * Apply damage after armor (minimum economy.minDamageFraction of the hit). Emits td:hit, and td:kill on death.
 * TODO(td/effects): port `damage` (armorPierce option, armor_break reduces armor, poison ignoresArmor).
 * @param {Match} match @param {Enemy} enemy @param {number} amount @param {{armorPierce?: number, sourceUid?: number}} [opts]
 */
export function damage(match, enemy, amount, opts = {}) {
  todo('sim/td/effects.damage');
}

/**
 * Apply an on-hit effect (slow, poison with maxStacks, armor_break). spore_cloud is handled by projectiles.js.
 * @param {Match} match @param {Enemy} enemy @param {EffectDef} effect
 */
export function applyEffect(match, enemy, effect) {
  todo('sim/td/effects.applyEffect');
}

/** Tick poison and expire statuses. @param {Match} match @param {number} dt */
export function updateStatus(match, dt) {
  todo('sim/td/effects.updateStatus');
}
