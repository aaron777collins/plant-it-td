// Wave timing: spawn schedule within a wave, wave clear, between-wave timer, perfect-wave heal.
import { todo } from '../../core/assert.js';
/** @import { Match } from './match.js' */

/**
 * TODO(td/waves): port `update`: schedule spawns from wave.spawns (delay, gap) per lane; on clear pay the bonus,
 *   heal economy.heartsPerPerfectWave when no leaks (cap at startHearts, emit match:heartRestored), start the
 *   between-wave timer (economy.nextWaveDelay), and end the match after the last wave.
 * @param {Match} match @param {number} dt
 */
export function updateWaves(match, dt) {
  todo('sim/td/waves.updateWaves');
}
