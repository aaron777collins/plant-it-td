'use strict';
// Projectiles. Homing shots follow their target; `arc` shots (Pinecone Mortar) fly to the target's position at
// fire time and explode there (can miss fast pests: intended). Melee towers (projectile null) hit instantly.
// Projectile: { x, y, tx, ty, target, speed, stats (tower stats snapshot), src (tower), arc, t, flight, alive }
PIT.td.projectiles = {
  fire(m, tower, target) {
    const s = tower.stats;
    if (!s.projectile) { this.impact(m, tower, target, target.x, target.y); return; }
    const arc = !!s.projectile.arc;
    const p = { x: tower.x, y: tower.y, tx: target.x, ty: target.y, target: arc ? null : target, speed: s.projectile.speed,
      stats: s, src: tower, arc, t: 0, alive: true, kind: tower.id };
    p.flight = PIT.util.dist(p.x, p.y, p.tx, p.ty) / p.speed;
    p.sx = p.x; p.sy = p.y;
    m.projectiles.push(p);
  },

  /** Apply damage, splash and effects at (x,y). `target` may be null for arc shots. */
  impact(m, tower, target, x, y, { quiet = false } = {}) {
    const s = tower.stats, FX = PIT.td.effects;
    const splash = s.projectile?.splashRadius || s.splashRadius || 0;
    const victims = splash > 0
      ? PIT.td.targeting.inRadius(m, x, y, splash, { air: s.targets.includes('air'), ground: s.targets.includes('ground') })
      : target && target.alive ? [target] : [];
    for (const e of victims) {
      // Perk: execute (Snapjaw tier 3). Eats non-boss pests under amount×maxHP.
      if (s.perk?.type === 'execute' && !(e.isBoss && s.perk.bossImmune) && e.hp / e.maxHp < s.perk.amount) { PIT.td.enemies.kill(m, e, tower); continue; }
      FX.damage(m, e, s.damage, { src: tower, armorPierce: s.armorPierce || 0 });
      for (const fx of s.effects) if (fx.type !== 'spore_cloud') FX.apply(m, e, fx, tower);
    }
    // Perk: burn_patch (Mortar tier 3) = "seed shrapnel": pellets keep hitting the zone (match.js m.patches). Not fire.
    if (s.perk?.type === 'burn_patch') m.patches.push({ x, y, r: splash || 1, dps: s.perk.amount, t: s.perk.duration ?? 2, src: tower });
    // Effect spore_cloud: a short-lived poison zone where the shot lands (radius/duration grow with the Special track).
    const cloud = s.effects.find((fx) => fx.type === 'spore_cloud');
    const poison = s.effects.find((fx) => fx.type === 'poison');
    if (cloud && poison) {
      m.clouds.push({ x, y, r: cloud.radius, t: cloud.duration, tickEvery: cloud.tickEvery || 1, acc: 0, stacks: cloud.appliesPoisonStacks || 1, poison, src: tower });
      PIT.events.emit('td:cloud', { x, y, r: cloud.radius, duration: cloud.duration, kind: tower.id });
    }
    if (!quiet) PIT.events.emit('td:impact', { x, y, splash, kind: tower.id });   // aura pulses: the shoot event carries the visual
  },

  update(m, dt) {
    for (const p of m.projectiles) {
      if (!p.alive) continue;
      if (p.arc) {
        p.t += dt;
        const k = Math.min(1, p.t / p.flight);
        p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k;
        p.z = Math.sin(k * Math.PI) * 1.5;           // height for rendering the lob
        if (k >= 1) { p.alive = false; this.impact(m, p.src, null, p.tx, p.ty); }
        continue;
      }
      if (p.target && p.target.alive) { p.tx = p.target.x; p.ty = p.target.y; }
      const d = PIT.util.dist(p.x, p.y, p.tx, p.ty), step = p.speed * dt;
      if (d <= step) {
        p.alive = false;
        // Target died mid-flight: splash shots still explode, single-target shots fizzle.
        if (p.target?.alive || p.stats.projectile.splashRadius > 0) this.impact(m, p.src, p.target, p.tx, p.ty);
      } else { p.x += ((p.tx - p.x) / d) * step; p.y += ((p.ty - p.y) / d) * step; }
    }
    if (m.projectiles.length > 128) m.projectiles = m.projectiles.filter((p) => p.alive);
  },
};
