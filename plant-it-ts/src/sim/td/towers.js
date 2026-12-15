// Towers: place, upgrade, sell, retarget, and the per-step attack logic for each AttackKind.
// Port of plant-it-td/src/td/towers.js. Tower stats = permanent base (match.towerStats, built at match start by
// garden/progression.towerBaseStats) x in-match tier + tier-3 perk (statsFor); the snapshot lives on the tower and
// is recomputed on place/upgrade. Tier model (design doc): tier 1 = placed; tier 2 = tiers[0]; tier 3 = tiers[1] + perk.
import { at } from '../../core/math.js';
import { ok, fail } from '../context.js';
import { canTarget, pickTargets } from './targeting.js';
import { fireProjectile, impactAt } from './projectiles.js';
import { placeCost, upgradeCost, sellValue } from './economy.js';
/** @import { Match } from './match.js' */
/** @import { Tower, TargetMode, Enemy, TowerStats } from '../../types/world.js' */
/** @import { Result } from '../context.js' */

/**
 * Effective stats for a tower at a tier: permanent base x tiers + tier-3 perk. Pure; safe for UI previews
 * (the tower panel's "next tier" deltas).
 * @param {Match} match @param {string} towerId @param {number} tier
 * @returns {TowerStats}
 */
export function statsFor(match, towerId, tier) {
  const def = match.ctx.data.tower(towerId);
  /** @type {TowerStats} */
  const s = structuredClone(/** @type {TowerStats} */ (match.towerStats[towerId]));
  // tiers are cumulative multipliers on BASE (tier 3 damageMult 2.6 = 2.6x base, not 1.6x2.6)
  let damageMult = 1;
  for (let i = 0; i < tier - 1 && i < def.tiers.length; i++) {
    const t = at(def.tiers, i);
    if (t.damageMult) damageMult = t.damageMult;
    if (t.rangeAdd) s.range += t.rangeAdd;
    if (t.fireRateMult) s.fireRate *= t.fireRateMult;
  }
  s.damage *= damageMult;
  const perk = tier >= 3 ? def.tier3Perk ?? null : null;
  s.perk = perk;
  s.shots = 1;
  if (perk) {
    switch (perk.type) {
      case 'multishot': s.shots = perk.amount ?? 1; break;
      case 'slow':
        s.effects = s.effects.map((fx) => (fx.type === 'slow'
          ? { ...fx, amount: (perk.amount ?? 0) + s.slowBonus, duration: perk.duration ?? fx.duration }
          : fx));
        break;
      case 'poison_max_stacks': s.poisonMaxStacks = perk.amount ?? s.poisonMaxStacks; break;
      case 'splash_radius': {
        const r = (perk.amount ?? 0) + s.splashBonus;
        s.splashRadius = r;
        if (s.projectile) s.projectile = { ...s.projectile, splashRadius: r };
        break;
      }
      case 'execute': case 'burn_patch': break;  // resolved at the impact point (projectiles.js)
      default: console.warn('[towers] unknown perk', perk.type);
    }
  }
  // Resolve poison stacks once here so impacts never spread effects per victim.
  s.effects = s.effects.map((fx) => (fx.type === 'poison' ? { ...fx, maxStacks: s.poisonMaxStacks } : fx));
  return s;
}

/** Can this tower go here right now (in the loadout, free buildable tile, affordable)? Pure: no events, no mutation.
 * @param {Match} match @param {string} towerId @param {number} tx @param {number} ty
 * @returns {Result<void>} */
export function canPlace(match, towerId, tx, ty) {
  const state = match.state;
  if (!state.loadout.includes(towerId)) return fail('loadout');
  if (!match.grid.buildable(tx, ty)) return fail('tile');
  if (state.sunlight < placeCost(match.ctx.data, towerId)) return fail('sunlight');
  return ok(undefined);
}

/** Place a tower: spends Sunlight, occupies the tile, snapshots tier-1 stats. Emits td:place.
 * @param {Match} match @param {string} towerId @param {number} tx @param {number} ty
 * @returns {Result<Tower>} */
export function placeTower(match, towerId, tx, ty) {
  const check = canPlace(match, towerId, tx, ty);
  if (!check.ok) return check;
  const cost = placeCost(match.ctx.data, towerId);
  const state = match.state;
  state.sunlight -= cost;
  /** @type {Tower} */
  const tower = {
    uid: state.nextUid++,
    id: towerId,
    tx, ty,
    pos: { x: tx + 0.5, y: ty + 0.5 },
    tier: 1,
    mode: 'first',
    stats: statsFor(match, towerId, 1),
    cooldown: 0,
    charging: null,
    aim: 0,
    kills: 0,
    spent: cost,
  };
  state.towers.push(tower);
  match.grid.setOccupied(tx, ty, true);
  match.ctx.events.emit('td:place', { tower });
  return ok(tower);
}

/** Pay for the next tier and re-snapshot stats. Fully grown = fail('max'). Emits td:upgrade.
 * @param {Match} match @param {Tower} tower @returns {Result<Tower>} */
export function upgradeTower(match, tower) {
  const cost = upgradeCost(match.ctx.data, tower);
  if (cost == null) return fail('max');
  if (match.state.sunlight < cost) return fail('sunlight');
  match.state.sunlight -= cost;
  tower.spent += cost;
  tower.tier++;
  tower.stats = statsFor(match, tower.id, tower.tier);
  match.ctx.events.emit('td:upgrade', { tower });
  return ok(tower);
}

/** Dig up: refund economy.sellRefund of everything spent and free the tile. Projectiles in flight from this tower
 *  fizzle on arrival (towerByUid finds nothing). Emits td:sell.
 * @param {Match} match @param {Tower} tower @returns {Result<number>} the refund */
export function sellTower(match, tower) {
  const refund = sellValue(match.ctx.data, tower);
  const state = match.state;
  state.sunlight += refund;
  state.towers = state.towers.filter((t) => t !== tower);
  match.grid.setOccupied(tower.tx, tower.ty, false);
  match.ctx.events.emit('td:sell', { tower, refund });
  return ok(refund);
}

/** The player cycled target priority in the tower panel. No event: the panel re-renders from state.
 * @param {Match} match @param {Tower} tower @param {TargetMode} mode */
export function setTargetMode(match, tower, mode) {
  tower.mode = mode;
}

/**
 * One attack cycle per tower. fireRate 0 = passive (never fires). charged_beam locks its impact point when the
 * charge starts (fast pests can outrun it — intended); aura_pulse (Frostmint) hits everything targetable in range
 * once per cycle with quiet impacts (the shoot event carries the visual). No pests in range keeps the tower "ready"
 * (cooldown 0) so it fires the instant one arrives.
 * @param {Match} match @param {number} dt
 */
export function updateTowers(match, dt) {
  for (const t of match.state.towers) {
    const s = t.stats;
    if (s.fireRate <= 0) continue;
    // A charge in progress lands where it was locked when it began.
    if (t.charging) {
      t.charging.left -= dt;
      if (t.charging.left <= 0) {
        const c = t.charging;
        t.charging = null;
        impactAt(match, t, null, c.x, c.y);
      }
    }
    t.cooldown -= dt;
    if (t.cooldown > 0) continue;
    if (s.attack === 'aura_pulse') { fireAura(match, t); continue; }
    /** @type {Enemy[]} */
    const cands = [];
    for (const e of match.state.enemies) if (canTarget(t, e)) cands.push(e);
    if (!cands.length) { t.cooldown = 0; continue; }
    /** @type {(e: Enemy) => number} */
    const distTo = (e) => Math.hypot(e.pos.x - t.pos.x, e.pos.y - t.pos.y);
    const targets = pickTargets(t.mode, cands, distTo, s.shots);
    if (!targets.length) { t.cooldown = 0; continue; }
    const first = at(targets, 0);
    if (s.attack === 'charged_beam') {
      // Sunburst: the charge sits inside the fire cycle, so DPS is unchanged. One charge at a time.
      if (t.charging) { t.cooldown = 0; continue; }
      t.charging = { left: s.chargeSeconds || 0.5, x: first.pos.x, y: first.pos.y };
    } else {
      for (const e of targets) fireProjectile(match, t, e);
    }
    t.aim = Math.atan2(first.pos.y - t.pos.y, first.pos.x - t.pos.x);
    t.cooldown = 1 / s.fireRate;
    match.ctx.events.emit('td:shoot', { tower: t, target: first });
  }
}

/** Frostmint pulse: every pest it can target in range takes a quiet hit. Nothing in range = stay ready.
 * @param {Match} match @param {Tower} t */
function fireAura(match, t) {
  const s = t.stats;
  /** @type {Enemy[]} */
  const hit = [];
  for (const e of match.state.enemies) if (canTarget(t, e)) hit.push(e);
  if (!hit.length) { t.cooldown = 0; return; }
  for (const e of hit) impactAt(match, t, e, e.pos.x, e.pos.y, { quiet: true });
  const first = at(hit, 0);
  t.aim = Math.atan2(first.pos.y - t.pos.y, first.pos.x - t.pos.x);
  t.cooldown = 1 / s.fireRate;
  match.ctx.events.emit('td:shoot', { tower: t, target: first });
}