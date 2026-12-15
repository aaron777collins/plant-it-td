// Wave timing: spawn schedule within a wave, wave clear (bonus + perfect-wave heal), between-wave countdown, win
// check. Port of plant-it-td/src/td/waves.js.
// Flow: build (player starts wave 1) -> spawning -> clearing -> [clear bonus] -> between (nextWaveDelay countdown,
// or the player calls early for +callEarlyBonus) -> next wave ... after the last wave: won (courses are generated
// forever, so there is no endless mode).
import { spawnEnemy, aliveCount, lastHeartCheck } from './enemies.js';
/** @import { Match } from './match.js' */
/** @import { Wave } from '../../types/world.js' */

/** The wave definition at index i, or null past the end. @param {Match} match @param {number} i @returns {Wave | null} */
export const waveAt = (match, i) => match.course.waves[i] ?? null;

/** Total waves this course. @param {Match} match @returns {number} */
export const waveTotal = (match) => match.course.waves.length;

/**
 * Start the wave at state.waveIndex: build the spawn schedule (each group starts `delay` s in and spawns `count`
 * pests every `gap` s; groups run in parallel), record whether the player called it early, emit match:wave.
 * @param {Match} match
 */
export function startWave(match) {
  const state = match.state;
  const def = waveAt(match, state.waveIndex);
  if (!def) return;
  state.wave = {
    index: state.waveIndex,
    t: 0,
    groups: def.spawns.map((g) => ({
      enemy: g.enemy, count: g.count, gap: g.gap, delay: g.delay, lane: g.lane ?? 0, spawned: 0, next: g.delay,
    })),
    leaks: 0,
    early: state.calledEarly,
    spawnedAll: false,
  };
  state.calledEarly = false;
  state.phase = 'spawning';
  match.ctx.events.emit('match:wave', { index: state.waveIndex, total: waveTotal(match) });
}

/**
 * Player pressed Start / Send early. Wave 1 from the build phase is just "Start"; only skipping a between-wave
 * countdown earns callEarlyBonus on that wave's clear bonus.
 * @param {Match} match @returns {boolean} whether a wave actually started
 */
export function callEarly(match) {
  const state = match.state;
  if (state.phase !== 'between' && state.phase !== 'build') return false;
  if (state.phase === 'between') state.calledEarly = true;
  startWave(match);
  return true;
}

/**
 * Advance the spawn schedule; on clear, pay the bonus, heal perfect waves, and roll into the next wave (or win).
 * @param {Match} match @param {number} dt
 */
export function updateWaves(match, dt) {
  const state = match.state;
  if (state.phase === 'spawning' && state.wave) {
    const W = state.wave;
    W.t += dt;
    let done = true;
    for (const g of W.groups) {
      while (g.spawned < g.count && W.t >= g.next) {
        spawnEnemy(match, g.enemy, W.index, g.lane);
        g.spawned++;
        g.next += g.gap;
      }
      if (g.spawned < g.count) done = false;
    }
    if (done) { W.spawnedAll = true; state.phase = 'clearing'; }
  }
  // The clear check runs even right after the last spawn (pests may all have died mid-spawn).
  if (state.phase === 'clearing' && state.wave && aliveCount(match) === 0) clearWave(match);
  if (state.phase === 'between') {
    state.betweenT -= dt;
    if (state.betweenT <= 0) startWave(match);
  }
}

/**
 * A wave cleared: Aaron: "how do they get hearts back?" — a wave with no leaks restores heartsPerPerfectWave, up to
 * heartsStart. Bonus = wave.bonus x course sunlightMult (x 1 + callEarlyBonus when called early). Then the
 * between-wave countdown, or 'won' after the last wave.
 * @param {Match} match
 */
function clearWave(match) {
  const state = match.state;
  const W = state.wave;
  if (!W) return;
  const E = match.ctx.data.raw.economy;
  const def = waveAt(match, W.index);
  const heal = E.heartsPerPerfectWave || 0;
  if (heal > 0 && W.leaks === 0 && state.hearts < state.heartsStart) {
    state.hearts = Math.min(state.heartsStart, state.hearts + heal);
    match.ctx.events.emit('match:heartRestored', { hearts: state.hearts, amount: heal });
    lastHeartCheck(match);
  }
  const mult = W.early ? 1 + (E.callEarlyBonus || 0) : 1;
  const bonus = Math.round((def?.bonus ?? 0) * match.course.mult.sunlight * mult);
  state.sunlight += bonus;
  state.wavesCleared = W.index + 1;
  match.ctx.events.emit('match:waveCleared', { index: W.index, bonus });
  state.waveIndex = W.index + 1;
  state.wave = null;
  if (state.waveIndex >= waveTotal(match)) { state.phase = 'won'; return; }
  state.phase = 'between';
  state.betweenT = E.nextWaveDelay;
}