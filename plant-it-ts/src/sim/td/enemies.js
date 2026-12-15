// Pests: spawn on a lane's route, move (slow/burrow), take damage, die, or leak at the bed.
import { todo } from '../../core/assert.js';
/** @import { Match } from './match.js' */
/** @import { Enemy } from '../../types/world.js' */

/**
 * Spawn on `lane`; when that entrance has forks, alternate routes with state.routeTurn. Emits td:spawn.
 * TODO(td/enemies): port `spawn`/`place`. HP = def.hp * course hp mult * hpWaveGrowth^wave.
 * @param {Match} match @param {string} enemyId @param {number} waveIndex @param {number} lane
 * @returns {Enemy}
 */
export function spawnEnemy(match, enemyId, waveIndex, lane) {
  return todo('sim/td/enemies.spawnEnemy');
}

/**
 * Move every pest, apply slows, Mole burrow cycle (untargetable while down), leaks (td:leak, last-heart check).
 * TODO(td/enemies): port `update`, `leak`, `lastHeartCheck`.
 * @param {Match} match @param {number} dt
 */
export function updateEnemies(match, dt) {
  todo('sim/td/enemies.updateEnemies');
}
