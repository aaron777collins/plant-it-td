// Match orchestration: create the state, advance one fixed step, end it. The only module that calls the other td
// modules. Step order (keep it; balance depends on it): waves -> towers -> projectiles -> status -> enemies ->
// zones -> end check. (The prototype ticked statuses inside the enemy loop; a pass just before enemies move is
// equivalent at 30 Hz and keeps effects.js the single owner of status rules.)
import { createGrid } from './grid.js';
import { updateWaves, callEarly } from './waves.js';
import { updateTowers } from './towers.js';
import { updateProjectiles } from './projectiles.js';
import { updateStatus, damage, applyEffect } from './effects.js';
import { updateEnemies } from './enemies.js';
import { inRadius } from './targeting.js';
import { starsFor, seedsFor } from './economy.js';
import { towerBaseStats, loadoutSlots } from '../garden/progression.js';
/** @import { SimContext } from '../context.js' */
/** @import { Course, MatchState } from '../../types/world.js' */
/** @import { SaveData } from '../../types/save.js' */

/**
 * Everything a running match needs. `state` is plain data (serialisable for debugging and replays).
 * @typedef {object} Match
 * @property {MatchState} state
 * @property {Course} course
 * @property {import('./grid.js').Grid} grid
 * @property {SimContext} ctx
 * @property {Record<string, import('../../types/world.js').TowerStats>} towerStats  per-tower base stats after
 *   permanent upgrades (Power/Reach/Special/Overgrowth), computed once at match start by
 *   garden/progression.towerBaseStats; towers.statsFor snapshots them per tower/tier
 */

/**
 * Start a match on `course`. Start Sunlight/hearts from economy (x course mult); loadout from the save (unlocked
 * towers, capped by loadoutSlots); base stats for every unlocked tower. The caller seeds ctx.rng (course seed +
 * attempt count) — the sim only ever draws randomness from that injected Rng (swarm spawn offsets), so matches are
 * reproducible.
 * @param {SimContext} ctx @param {Course} course @param {SaveData} save
 * @returns {Match}
 */
export function createMatch(ctx, course, save) {
  const E = ctx.data.raw.economy;
  /** @type {Record<string, import('../../types/world.js').TowerStats>} */
  const towerStats = {};
  for (const id of save.unlocked.towers) towerStats[id] = towerBaseStats(ctx.data, save, id);
  /** @type {MatchState} */
  const state = {
    courseN: course.n,
    phase: 'build',
    time: 0,
    sunlight: Math.round(E.startSunlight * course.mult.sunlight),
    hearts: E.startHearts,
    heartsStart: E.startHearts,
    waveIndex: 0,
    wave: null,
    wavesCleared: 0,
    betweenT: 0,
    calledEarly: false,
    towers: [],
    enemies: [],
    projectiles: [],
    clouds: [],
    patches: [],
    loadout: save.loadout.filter((id) => save.unlocked.towers.includes(id)).slice(0, loadoutSlots(ctx.data, save)),
    kills: 0,
    lastHeart: false,
    nextUid: 1,
    routeTurn: 0,
    result: null,
  };
  const match = { state, course, grid: createGrid(course), towerStats, ctx };
  ctx.events.emit('match:start', { courseN: course.n });
  return match;
}

/** Player pressed Start / Send early (waves.callEarly: only skipping a between-wave countdown earns the bonus).
 * @param {Match} match @returns {boolean} whether a wave started */
export function startNextWave(match) {
  return callEarly(match);
}

/** Player gave up: counts as a loss with the waves cleared so far (losses still pay Seeds, per design).
 * @param {Match} match */
export function quitMatch(match) {
  if (match.state.phase !== 'over') {
    match.state.phase = 'lost';
    finishMatch(match);
  }
}

/**
 * Advance one fixed step (SIM_DT). No per-step allocation beyond spawned objects (GC spikes on phones).
 * @param {Match} match @param {number} dt
 */
export function stepMatch(match, dt) {
  const state = match.state;
  if (state.phase === 'over') return;
  state.time += dt;
  updateWaves(match, dt);
  updateTowers(match, dt);
  updateProjectiles(match, dt);
  updateStatus(match, dt);
  updateEnemies(match, dt);
  updateZones(match, dt);
  if (state.hearts <= 0 && state.phase !== 'lost') state.phase = 'lost';
  if (state.lastHeart && (state.phase === 'lost' || state.phase === 'won')) {
    state.lastHeart = false;
    match.ctx.events.emit('match:lastHeart', { on: false });
  }
  if (state.phase === 'won' || state.phase === 'lost') finishMatch(match);
}

/**
 * Seed-shrapnel patches (Mortar tier-3 "burn_patch" perk; the data type stays burn_patch — theme rule: real
 * biology, no fire) and spore clouds (Spore Puffer spore_cloud; Aaron: "per shot, slight linger for aoe"). Clouds
 * apply the tower's poison stacks to ground pests inside every tickEvery s. Zones never hit fliers. Exported for
 * the selftest scenarios (tests/td-selftest.test.js) that drive zone ticks directly.
 * @param {Match} match @param {number} dt
 */
export function updateZones(match, dt) {
  const state = match.state;
  for (const p of state.patches) {
    p.timeLeft -= dt;
    for (const e of inRadius(state.enemies, p.pos.x, p.pos.y, p.r, { air: false })) {
      damage(match, e, p.dps * dt, { sourceUid: p.towerUid });
    }
  }
  if (state.patches.length) state.patches = state.patches.filter((p) => p.timeLeft > 0);
  for (const c of state.clouds) {
    c.timeLeft -= dt;
    c.acc += dt;
    if (c.acc >= c.tickEvery) {
      c.acc -= c.tickEvery;
      for (const e of inRadius(state.enemies, c.pos.x, c.pos.y, c.r, { air: false })) {
        for (let k = 0; k < c.stacks; k++) applyEffect(match, e, c.poison, c.towerUid);
      }
    }
  }
  if (state.clouds.length) state.clouds = state.clouds.filter((c) => c.timeLeft > 0);
}

/**
 * The match ended ('won' = all waves cleared, 'lost' = hearts at 0): pay out (stars from hearts left; seeds from
 * waves cleared + stars x course seed mult), record the result, emit match:end. Persisting it (wallet, course
 * record, milestone) is the app layer's job via garden/progression.recordMatch.
 * @param {Match} match
 */
export function finishMatch(match) {
  const state = match.state;
  if (state.phase === 'over') return;
  const won = state.phase === 'won';
  const stars = starsFor(match.ctx.data, won, state.hearts);
  const seeds = seedsFor(match.ctx.data, { wavesCleared: state.wavesCleared, stars, seedMult: match.course.mult.seeds });
  state.result = {
    courseN: state.courseN,
    won,
    stars,
    seeds,
    bonusSeeds: 0,
    milestone: null,
    wavesCleared: state.wavesCleared,
    heartsLeft: state.hearts,
    heartsStart: state.heartsStart,
    kills: state.kills,
  };
  state.phase = 'over';
  match.ctx.events.emit('match:end', {
    courseN: state.courseN, won, stars, seeds, wavesCleared: state.wavesCleared,
  });
}