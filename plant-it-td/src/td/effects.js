'use strict';
// Damage + status effects on enemies. All in-match damage goes through PIT.td.effects.damage().
// Design rules (balance.json notes):
//   damage taken = max(hit − armor, minDamageFraction × hit); poison ignores armor; armor_break lowers armor temporarily.
// Status store on each enemy: e.st = { slow:{amount,t}, poison:[{dps,t}], armorBreak:{amount,t}, stun:{t} }
PIT.td.effects = {
  armorOf(e) { return Math.max(0, e.def.armor - (e.st.armorBreak?.t > 0 ? e.st.armorBreak.amount : 0)); },

  /** Returns damage actually dealt. `src` = tower (for kill credit) or null. */
  damage(m, e, hit, { ignoresArmor = false, src = null, armorPierce = 0 } = {}) {
    if (!e.alive || hit <= 0) return 0;
    const minF = PIT.B.economy.minDamageFraction;
    // armorPierce: Thornling Special track ("Hardened Thorns") ignores that much armor
    const dmg = ignoresArmor ? hit : Math.max(hit - Math.max(0, this.armorOf(e) - armorPierce), minF * hit);
    e.hp -= dmg;
    e.lastHitT = m.t;
    PIT.events.emit('td:hit', { enemy: e, damage: dmg, x: e.x, y: e.y });
    if (e.hp <= 0) PIT.td.enemies.kill(m, e, src);
    return dmg;
  },

  /** Apply one effect object from tower data: {type, amount, duration, maxStacks?, ignoresArmor?}. */
  apply(m, e, fx, src) {
    if (!e.alive) return;
    const st = e.st;
    switch (fx.type) {
      case 'slow':
        if (e.def.trait('slow_immune') || e.def.isBoss && e.def.trait('slow_immune')) return;
        // Strongest slow wins; refresh duration.
        if (!st.slow || st.slow.t <= 0 || fx.amount >= st.slow.amount) st.slow = { amount: fx.amount, t: fx.duration };
        break;
      case 'poison': {
        st.poison = st.poison || [];
        const max = src?.stats?.poisonMaxStacks ?? fx.maxStacks ?? 1;
        if (st.poison.length >= max) st.poison.sort((a, b) => a.t - b.t).shift();   // replace the oldest stack
        st.poison.push({ dps: fx.amount, t: fx.duration, src });
        break;
      }
      case 'armor_break':
        if (!st.armorBreak || st.armorBreak.t <= 0 || fx.amount >= st.armorBreak.amount) st.armorBreak = { amount: fx.amount, t: fx.duration };
        break;
      case 'spore_cloud': break;   // zone effect, created in projectiles.impact (needs the impact point)
      case 'stun':
        if (e.def.trait('stun_immune') || e.def.isBoss) return;
        st.stun = { t: Math.max(st.stun?.t || 0, fx.duration) };
        break;
      default:
        console.warn('[effects] unknown effect type', fx.type);
    }
  },

  /** Tick statuses. Called by enemies.update for each living enemy. */
  tick(m, e, dt) {
    const st = e.st;
    if (st.slow) st.slow.t -= dt;
    if (st.armorBreak) st.armorBreak.t -= dt;
    if (st.stun) st.stun.t -= dt;
    if (st.poison?.length) {
      for (const p of st.poison) { this.damage(m, e, p.dps * Math.min(dt, p.t), { ignoresArmor: true, src: p.src }); p.t -= dt; }
      st.poison = st.poison.filter((p) => p.t > 0);
    }
  },

  /** Movement multiplier from slows/stuns. */
  speedMult(e) {
    if (e.st.stun?.t > 0) return 0;
    return e.st.slow?.t > 0 ? 1 - e.st.slow.amount : 1;
  },
};
