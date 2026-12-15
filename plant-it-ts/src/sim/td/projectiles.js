// Projectiles in flight and their impacts (single target, splash, pierce, spore cloud placement, burn patches).
// Port of plant-it-td/src/td/projectiles.js + pierce (ProjectileDef.pierce; the prototype left it unused).
// Homing shots follow their target; `arc` shots (Pinecone Mortar) fly to the target's position at fire time and
// explode there (fast pests can outrun them: intended). Instant towers (projectile null) hit at impact directly.
// Pierce: on arrival the shot hits up to `pierceLeft` pests at the impact point (target first, then the nearest
// pests inside PIERCE_RADIUS); true fly-through can be added when balance data actually uses pierce > 1.
import { damage, applyEffect } from './effects.js';
import { killEnemy } from './enemies.js';
import { inRadius } from './targeting.js';
/** @import { Match } from './match.js' */
/** @import { Tower, Enemy, Projectile } from '../../types/world.js' */

/** Pest centres within this of the impact point can be pierced. @type {number} */
const PIERCE_RADIUS = 0.45;

/**
 * Fire at a target, or resolve an instant hit (projectile null).
 * @param {Match} match @param {Tower} tower @param {Enemy} target
 */
export function fireProjectile(match, tower, target) {
  const s = tower.stats;
  if (!s.projectile) { impactAt(match, tower, target, target.pos.x, target.pos.y); return; }
  const state = match.state;
  const proj = s.projectile;
  const dist = Math.hypot(target.pos.x - tower.pos.x, target.pos.y - tower.pos.y);
  /** @type {Projectile} */
  const p = {
    uid: state.nextUid++,
    towerUid: tower.uid,
    pos: { x: tower.pos.x, y: tower.pos.y },
    aim: { x: target.pos.x, y: target.pos.y },
    targetUid: proj.arc ? -1 : target.uid,
    speed: proj.speed,
    arc: !!proj.arc,
    t: 0,
    flight: Math.max(0.001, dist / proj.speed),
    sx: tower.pos.x,
    sy: tower.pos.y,
    z: 0,
    pierceLeft: proj.pierce ?? 1,
    hitUids: [],
    alive: true,
  };
  state.projectiles.push(p);
}

/**
 * Apply damage, splash/pierce victims and effects at (x, y). The tower's stats snapshot carries everything.
 * `target` may be null (arc shots, charged beams). Emits td:cloud when a spore cloud is placed and td:impact
 * unless quiet (aura pulses: the shoot event carries the visual). Creates burn patches (Mortar tier-3 perk).
 * @param {Match} match @param {Tower} tower @param {Enemy | null} target @param {number} x @param {number} y
 * @param {{quiet?: boolean, pierceLeft?: number, hitUids?: number[]}} [opts]
 */
export function impactAt(match, tower, target, x, y, opts = {}) {
  const s = tower.stats;
  const state = match.state;
  const splash = s.splashRadius;
  /** @type {Enemy[]} */
  const victims = [];
  if (splash > 0) {
    victims.push(...inRadius(state.enemies, x, y, splash, { air: s.targets.includes('air'), ground: s.targets.includes('ground') }));
  } else {
    let left = Math.max(1, opts.pierceLeft ?? 1);
    if (target && target.alive && !target.untargetable) { victims.push(target); left--; }
    if (left > 0) {
      /** @type {{e: Enemy, d2: number}[]} */
      const near = [];
      const hit = opts.hitUids ?? [];
      for (const e of state.enemies) {
        if (!e.alive || e.untargetable || e.uid === target?.uid || hit.includes(e.uid)) continue;
        if (e.flying ? !s.targets.includes('air') : !s.targets.includes('ground')) continue;
        const d2 = (e.pos.x - x) ** 2 + (e.pos.y - y) ** 2;
        if (d2 <= PIERCE_RADIUS * PIERCE_RADIUS) near.push({ e, d2 });
      }
      near.sort((a, b) => a.d2 - b.d2);
      for (const n of near.slice(0, left)) victims.push(n.e);
    }
  }
  for (const e of victims) {
    // Perk: execute (Snapjaw tier 3) — eats non-boss pests below amount x maxHP (bossImmune in the data).
    if (s.perk?.type === 'execute' && !(e.isBoss && s.perk.bossImmune) && e.hp / e.maxHp < (s.perk.amount ?? 0)) {
      killEnemy(match, e, tower.uid);
      continue;
    }
    damage(match, e, s.damage, { armorPierce: s.armorPierce, sourceUid: tower.uid });
    for (const fx of s.effects) {
      if (fx.type === 'spore_cloud') continue;   // the zone is created below, once per impact
      applyEffect(match, e, fx, tower.uid);
    }
  }
  // Perk: burn_patch (Mortar tier 3) = "seed shrapnel": the zone keeps hurting for its duration (no fire — theme rule).
  if (s.perk?.type === 'burn_patch') {
    state.patches.push({ pos: { x, y }, r: splash || 1, dps: s.perk.amount ?? 0, timeLeft: s.perk.duration ?? 2, towerUid: tower.uid });
  }
  // Effect spore_cloud: a short-lived poison zone where the shot lands (radius/duration grow with the Special track).
  const cloud = s.effects.find((fx) => fx.type === 'spore_cloud');
  const poison = s.effects.find((fx) => fx.type === 'poison');
  if (cloud && poison) {
    const r = cloud.radius ?? 0.6, duration = cloud.duration ?? 1.5;
    state.clouds.push({ pos: { x, y }, r, timeLeft: duration, towerUid: tower.uid, tickEvery: cloud.tickEvery ?? 1, acc: 0, stacks: cloud.appliesPoisonStacks ?? 1, poison });
    match.ctx.events.emit('td:cloud', { pos: { x, y }, r, duration, kind: tower.id });
  }
  if (!opts.quiet) match.ctx.events.emit('td:impact', { pos: { x, y }, splash, kind: tower.id });
}

/** The tower that fired a projectile (stats + kill credit); null if it was sold mid-flight.
 * @param {Match} match @param {number} uid @returns {Tower | null} */
function towerByUid(match, uid) {
  return match.state.towers.find((t) => t.uid === uid) ?? null;
}

/**
 * Move every live projectile. Arcs lob to their locked point (z is the render height); homing shots chase their
 * target and arrive at `aim`. Arrivals resolve the impact: splash shots (and pierce shots) still explode when the
 * target died mid-flight; plain single-target shots fizzle. Dead projectiles are compacted in batches.
 * @param {Match} match @param {number} dt
 */
export function updateProjectiles(match, dt) {
  const state = match.state;
  for (const p of state.projectiles) {
    if (!p.alive) continue;
    if (p.arc) {
      p.t += dt;
      const k = Math.min(1, p.t / p.flight);
      p.pos.x = p.sx + (p.aim.x - p.sx) * k;
      p.pos.y = p.sy + (p.aim.y - p.sy) * k;
      p.z = Math.sin(k * Math.PI) * 1.5;
      if (k >= 1) {
        p.alive = false;
        const tower = towerByUid(match, p.towerUid);
        if (tower) impactAt(match, tower, null, p.aim.x, p.aim.y, { pierceLeft: p.pierceLeft, hitUids: p.hitUids });
      }
      continue;
    }
    const target = p.targetUid >= 0 ? state.enemies.find((e) => e.uid === p.targetUid && e.alive) ?? null : null;
    if (target) { p.aim.x = target.pos.x; p.aim.y = target.pos.y; }
    const d = Math.hypot(p.aim.x - p.pos.x, p.aim.y - p.pos.y);
    const step = p.speed * dt;
    if (d <= step) {
      p.alive = false;
      const tower = towerByUid(match, p.towerUid);
      if (!tower) continue;
      const pierce = tower.stats.projectile?.pierce ?? 1;
      if (target || tower.stats.splashRadius > 0 || pierce > 1) {
        impactAt(match, tower, target, p.aim.x, p.aim.y, { pierceLeft: p.pierceLeft, hitUids: p.hitUids });
      }
    } else {
      p.pos.x += ((p.aim.x - p.pos.x) / d) * step;
      p.pos.y += ((p.aim.y - p.pos.y) / d) * step;
    }
  }
  if (state.projectiles.length > 128) state.projectiles = state.projectiles.filter((p) => p.alive);
}