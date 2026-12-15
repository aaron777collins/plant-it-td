// Match orchestration: create the state, advance it one fixed step, end it. The only module that calls the others.
// Step order (keep it; balance depends on it): waves -> enemies -> towers -> projectiles -> clouds -> status -> end check.
import { todo } from '../../core/assert.js';
/** @import { SimContext } from '../context.js' */
/** @import { Course, MatchState } from '../../types/world.js' */
/** @import { Grid } from './grid.js' */
/** @import { SaveData } from '../../types/save.js' */

/**
 * Everything a running match needs. `state` is plain data (serialisable for debugging and replays).
 * @typedef {object} Match
 * @property {MatchState} state
 * @property {Course} course
 * @property {Grid} grid
 * @property {SimContext} ctx
 * @property {Record<string, import('../../types/balance.js').TowerDef>} towerStats  per-tower stats after permanent
 *   upgrades (Power/Reach/Special, Overgrowth), computed once at match start by garden/progression.towerBaseStats
 */

/**
 * TODO(td/match): port plant-it-td/src/td/match.js `start`. Starting Sunlight and hearts from economy; loadout from the
 *   save; seed the match RNG from course seed + attempt count so retries differ but replays reproduce.
 * @param {SimContext} ctx @param {Course} course @param {SaveData} save
 * @returns {Match}
 */
export function createMatch(ctx, course, save) {
  return todo('sim/td/match.createMatch');
}

/**
 * Advance one fixed step (SIM_DT). Must not allocate per step beyond spawned objects (GC spikes on phones).
 * TODO(td/match): port `update`, including spore cloud ticks, last-heart on/off, heal on perfect wave (waves.js).
 * @param {Match} match @param {number} dt
 */
export function stepMatch(match, dt) {
  todo('sim/td/match.stepMatch');
}

/**
 * Player pressed Start / Send early. Early send pays callEarlyBonus of the next wave's bonus.
 * @param {Match} match
 */
export function startNextWave(match) {
  todo('sim/td/match.startNextWave');
}
