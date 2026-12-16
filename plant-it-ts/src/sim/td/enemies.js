// Pests: spawn on a lane's route, move (slow/stun/burrow/regen), take damage, die, or leak at the bed.
// Port of plant-it-td/src/td/enemies.js. Positions are in tile units; MatchState is plain serialisable data.
import { traitOf } from '../../data/gameData.js';
import { at } from '../../core/math.js';
import { speedMult } from './effects.js';
/** @import { Match } from './match.js' */
/** @import { Enemy } from '../../types/world.js' */

/**
 * Spawn a pest on `lane`'s routes (forks alternate via state.routeTurn so pests split evenly).
 * HP = def.hp * course hp mult * wave growth; bosses skip the wave growth. Wave growth is rounded to 4 decimals
 * (the prototype stored a rounded hpWaveMult per wave). Pests with the `swarm` trait (aphids) also get a small
 * deterministic offset along the path (ctx.rng, seeded by the caller), so they spawn in tight clumps and splash
 * matters against them (docs/TODO.md Phase 1 "Aphid swarm trait"). Emits td:spawn.
 * @param {Match} match @param {string} enemyId @param {number} waveIndex @param {number} lane
 * @returns {Enemy}
 */
export function spawnEnemy(match, enemyId, waveIndex, lane) {
  const { data, events } = match.ctx;
  const state = match.state;
  const def = data.enemy(enemyId);
  const growth = def.isBoss ? 1 : +(Math.pow(data.raw.courses.hpWaveGrowth, waveIndex)).toFixed(4);
  const hp = def.hp * match.course.mult.hp * growth;
  const rs = match.grid.routesFrom(Math.min(Math.max(0, lane), match.grid.entrances - 1));
  state.routeTurn++;
  const route = at(rs, state.routeTurn % rs.length);
  const dist = traitOf(def, 'swarm') ? match.ctx.rng.range(0, data.enemyTraits.swarmSpread) : 0;
  /** @type {Enemy} */
  const enemy = {
    uid: state.nextUid++,
    id: enemyId,
    hp,
    maxHp: hp,
    route,
    dist,
    progress: 0,
    pos: { x: 0, y: 0 },
    dir: 0,
    alive: true,
    flying: def.flying,
    untargetable: false,
    burrowClock: 0,
    lastHitT: -99,
    reward: Math.round(def.reward * match.course.mult.sunlight),
    isBoss: def.isBoss,
    status: [],
  };
  place(match, enemy);
  state.enemies.push(enemy);
  events.emit('td:spawn', { enemy });
  return enemy;
}

/** Derive pos/dir/progress from route + dist (flying pests fly the straight entrance->bed line).
 * @param {Match} match @param {Enemy} e */
export function place(match, e) {
  const p = e.flying ? match.grid.flyPointAt(e.route, e.dist) : match.grid.pointAt(e.route, e.dist);
  e.pos.x = p.x; e.pos.y = p.y; e.dir = p.dir;
  const R = match.grid.routes[e.route];
  const len = e.flying ? (R ? R.flyLength : 1) : (R ? R.length : 1);
  e.progress = len > 0 ? e.dist / len : 1;
}

/**
 * Kill a pest: pay its reward, credit the tower, emit td:kill. Idempotent (poison + splash can overlap).
 * @param {Match} match @param {Enemy} e @param {number} [sourceUid] tower uid for kill credit
 */
export function killEnemy(match, e, sourceUid) {
  if (!e.alive) return;
  e.alive = false;
  const state = match.state;
  state.sunlight += e.reward;
  state.kills++;
  if (sourceUid !== undefined) {
    const tower = state.towers.find((t) => t.uid === sourceUid);
    if (tower) tower.kills++;
  }
  match.ctx.events.emit('td:kill', { enemy: e, reward: e.reward });
}

/**
 * A pest reached the bed: lose its leak value in hearts, count the leak (a perfect wave restores a heart in
 * waves.js), emit td:leak and run the 1-heart warning check.
 * @param {Match} match @param {Enemy} e
 */
export function leakEnemy(match, e) {
  e.alive = false;
  const state = match.state;
  const def = match.ctx.data.enemy(e.id);
  state.hearts = Math.max(0, state.hearts - def.leak);
  if (state.wave) state.wave.leaks++;
  match.ctx.events.emit('td:leak', { enemy: e, hearts: def.leak });
  lastHeartCheck(match);
}

/** economy.lastHeartWarning: match:lastHeart {on} when hearts reach 1 / leave 1 (audio repeats the chime,
 *  the HUD shows the vignette + strings hud.lastHeart).
 * @param {Match} match */
export function lastHeartCheck(match) {
  if (!match.ctx.data.raw.economy.lastHeartWarning) return;
  const state = match.state;
  const on = state.hearts === 1;
  if (on !== state.lastHeart) {
    state.lastHeart = on;
    match.ctx.events.emit('match:lastHeart', { on });
  }
}

/**
 * Move every living pest: regen trait, burrow trait (Mole: untargetable while down, keeps moving), speed with
 * slows/stuns, then pos/progress; pests that reach the end leak. Dead pests are compacted out of the array
 * (projectiles hold refs and check .alive). Statuses are ticked by effects.updateStatus earlier in the step.
 * @param {Match} match @param {number} dt
 */
export function updateEnemies(match, dt) {
  const state = match.state;
  const data = match.ctx.data;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const def = data.enemy(e.id);
    // Trait: regen {amount (fraction of max HP per s), delay (s without being hit)}
    const regen = traitOf(def, 'regen');
    if (regen && state.time - e.lastHitT >= (regen.delay ?? 0)) {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (regen.amount ?? 0) * dt);
    }
    // Trait: burrow {every, duration}: untargetable but keeps moving.
    const burrow = traitOf(def, 'burrow');
    if (burrow) {
      e.burrowClock += dt;
      const every = burrow.every ?? 0, duration = burrow.duration ?? 0;
      const down = (e.burrowClock % (every + duration)) >= every;
      if (down !== e.untargetable) {
        match.ctx.events.emit('td:burrow', { enemy: e, down });
        e.untargetable = down;
      }
    }
    e.dist += def.speed * speedMult(e) * dt;
    place(match, e);
    if (e.progress >= 1) leakEnemy(match, e);
  }
  if (state.enemies.length > 64 && state.enemies.some((x) => !x.alive)) {
    state.enemies = state.enemies.filter((x) => x.alive);
  }
}

/** Living pests. @param {Match} match @returns {number} */
export function aliveCount(match) {
  return match.state.enemies.reduce((n, e) => n + (e.alive ? 1 : 0), 0);
}