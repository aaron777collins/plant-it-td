// Damage and status effects. The one place armor, poison stacks, slows, armor break and stuns are computed.
// Rules (balance.json notes + DATA_SCHEMA):
//   damage taken = max(hit - effectiveArmor, economy.minDamageFraction * hit)
//   poison ignores armor; armor_break lowers armor temporarily; strongest slow wins (refreshes its duration);
//   stun: bosses and stun_immune pests ignore it.
import { traitOf } from '../../data/gameData.js';
import { killEnemy } from './enemies.js';
/** @import { Match } from './match.js' */
/** @import { Enemy, StatusEffect } from '../../types/world.js' */
/** @import { EffectDef, EnemyDef } from '../../types/balance.js' */

/**
 * Effective armor after armor_break.
 * @param {EnemyDef} def @param {Enemy} e @returns {number}
 */
export function armorOf(def, e) {
  const br = e.status.find((s) => s.type === 'armor_break' && s.timeLeft > 0);
  return Math.max(0, def.armor - (br?.amount ?? 0));
}

/**
 * Apply damage after armor (minimum economy.minDamageFraction of the hit). Emits td:hit, and td:kill on death.
 * @param {Match} match @param {Enemy} enemy @param {number} amount
 * @param {{armorPierce?: number, ignoresArmor?: boolean, sourceUid?: number}} [opts]
 * @returns {number} damage actually dealt
 */
export function damage(match, enemy, amount, opts = {}) {
  if (!enemy.alive || amount <= 0) return 0;
  const def = match.ctx.data.enemy(enemy.id);
  const minF = match.ctx.data.raw.economy.minDamageFraction;
  const armor = opts.ignoresArmor ? 0 : Math.max(0, armorOf(def, enemy) - (opts.armorPierce ?? 0));
  const dmg = Math.max(amount - armor, minF * amount);
  enemy.hp -= dmg;
  enemy.lastHitT = match.state.time;
  match.ctx.events.emit('td:hit', { enemy, damage: dmg, pos: enemy.pos, armored: armor > 0 });
  if (enemy.hp <= 0) killEnemy(match, enemy, opts.sourceUid);
  return dmg;
}

/** Replace (or add) the single status of `type`. @param {StatusEffect[]} list @param {StatusEffect} next */
function set(list, next) {
  const i = list.findIndex((s) => s.type === next.type);
  if (i >= 0) list[i] = next; else list.push(next);
}

/**
 * Apply one on-hit effect. Strongest slow/armor_break wins; poison stacks up to effect.maxStacks (callers resolve
 * the tower's poison_max_stacks perk into the effect first); stun keeps the longest duration. spore_cloud is a zone
 * effect created by projectiles.js at the impact point, so it is a no-op here.
 * @param {Match} match @param {Enemy} enemy @param {EffectDef} effect @param {number} [sourceUid] poison kill credit
 */
export function applyEffect(match, enemy, effect, sourceUid) {
  if (!enemy.alive) return;
  const def = match.ctx.data.enemy(enemy.id);
  const amount = effect.amount ?? 0;
  const duration = effect.duration ?? 0;
  switch (effect.type) {
    case 'slow': {
      if (traitOf(def, 'slow_immune')) return;
      const cur = enemy.status.find((s) => s.type === 'slow');
      if (!cur || cur.timeLeft <= 0 || amount >= cur.amount) set(enemy.status, { type: 'slow', amount, timeLeft: duration });
      break;
    }
    case 'poison': {
      const max = Math.max(1, effect.maxStacks ?? 1);
      const stacks = enemy.status.filter((s) => s.type === 'poison');
      if (stacks.length >= max) {
        // Replace the stack closest to expiring (prototype: sort by time left, drop the first).
        const oldest = stacks.reduce((a, b) => (a.timeLeft <= b.timeLeft ? a : b));
        const i = enemy.status.indexOf(oldest);
        if (i >= 0) enemy.status.splice(i, 1);
      }
      enemy.status.push({ type: 'poison', amount, timeLeft: duration, towerUid: sourceUid });
      break;
    }
    case 'armor_break': {
      const cur = enemy.status.find((s) => s.type === 'armor_break');
      if (!cur || cur.timeLeft <= 0 || amount >= cur.amount) set(enemy.status, { type: 'armor_break', amount, timeLeft: duration });
      break;
    }
    case 'stun': {
      if (traitOf(def, 'stun_immune') || def.isBoss) return;
      const cur = enemy.status.find((s) => s.type === 'stun');
      set(enemy.status, { type: 'stun', amount: 0, timeLeft: Math.max(cur?.timeLeft ?? 0, duration) });
      break;
    }
    case 'spore_cloud':
      break;
    default:
      console.warn('[effects] unknown effect type', effect.type);
  }
}

/**
 * Tick one enemy's statuses: poison deals damage (armor-ignoring, capped at the stack's remaining time), then every
 * status expires. Called per living enemy by updateStatus each step (before enemies move, like the prototype).
 * @param {Match} match @param {Enemy} e @param {number} dt
 */
export function tickStatus(match, e, dt) {
  for (const s of e.status) {
    if (s.type === 'poison') damage(match, e, s.amount * Math.min(dt, s.timeLeft), { ignoresArmor: true, sourceUid: s.towerUid });
    s.timeLeft -= dt;
  }
  if (e.status.some((s) => s.timeLeft <= 0)) e.status = e.status.filter((s) => s.timeLeft > 0);
}

/** Tick every living enemy's statuses. @param {Match} match @param {number} dt */
export function updateStatus(match, dt) {
  for (const e of match.state.enemies) if (e.alive) tickStatus(match, e, dt);
}

/** Movement multiplier from slows and stuns. @param {Enemy} e @returns {number} */
export function speedMult(e) {
  const stun = e.status.find((s) => s.type === 'stun');
  if (stun && stun.timeLeft > 0) return 0;
  const slow = e.status.find((s) => s.type === 'slow');
  return slow && slow.timeLeft > 0 ? 1 - slow.amount : 1;
}