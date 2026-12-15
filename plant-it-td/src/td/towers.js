'use strict';
// Towers placed in a match. Stats are recomputed on place/upgrade from:
//   balance tower data × permanent level (progression.towerBaseStats) × in-match tier.
// Tier model (design doc): tier 1 = placed; tier 2 = tiers[0] (damageMult, rangeAdd); tier 3 = tiers[1] + tier3Perk.
// Tower: { uid, id, tx, ty, x, y, tier 1..3, stats, cooldown, mode, spent, kills }
PIT.td.towers = {
  _uid: 1,

  /** Effective stats for a tower id at a given tier (1..3). Pure; safe for UI previews. */
  statsFor(towerId, tier) {
    const s = PIT.progression.towerBaseStats(towerId);
    const T = s.tiers;
    s.damageMult = 1;
    for (let i = 0; i < tier - 1 && i < T.length; i++) {
      // tiers are cumulative multipliers on BASE (tier 3 damageMult 2.6 = 2.6× base, not 1.6×2.6)
      if (T[i].damageMult) s.damageMult = T[i].damageMult;
      if (T[i].rangeAdd) s.range += T[i].rangeAdd;
      if (T[i].fireRateMult) s.fireRate *= T[i].fireRateMult;
    }
    s.damage *= s.damageMult;
    s.perk = tier >= 3 ? s.tier3Perk || null : null;
    s.shots = 1;
    if (s.perk) {
      switch (s.perk.type) {
        case 'multishot': s.shots = s.perk.amount; break;
        case 'slow': s.effects = s.effects.map((fx) => (fx.type === 'slow' ? { ...fx, amount: s.perk.amount + (s.slowBonus || 0), duration: s.perk.duration ?? fx.duration } : fx)); break;
        case 'poison_max_stacks': s.poisonMaxStacks = s.perk.amount; break;
        case 'splash_radius': { const r = s.perk.amount + (s.splashBonus || 0); s.splashRadius = r; if (s.projectile) s.projectile = { ...s.projectile, splashRadius: r }; break; }   // + Special-track bonus
        case 'execute': case 'burn_patch': break;  // handled in projectiles.impact
        default: console.warn('[towers] unknown perk', s.perk.type);
      }
    }
    return s;
  },

  /** Sunlight cost to place (stage.sunlightMult does NOT scale costs; only income scales). */
  placeCost: (towerId) => PIT.B.tower(towerId).cost,
  upgradeCost(tower) { const t = PIT.B.tower(tower.id).tiers[tower.tier - 1]; return t ? t.cost : null; },
  sellValue: (tower) => Math.floor(tower.spent * PIT.B.economy.sellRefund),

  canPlace(m, towerId, tx, ty) {
    return m.loadout.includes(towerId) && m.grid.buildable(tx, ty) && m.sunlight >= this.placeCost(towerId);
  },
  place(m, towerId, tx, ty) {
    if (!this.canPlace(m, towerId, tx, ty)) return null;
    const cost = this.placeCost(towerId);
    m.sunlight -= cost;
    const t = { uid: this._uid++, id: towerId, tx, ty, x: tx + 0.5, y: ty + 0.5, tier: 1, stats: this.statsFor(towerId, 1),
      cooldown: 0, mode: 'first', spent: cost, kills: 0, aim: 0 };
    m.towers.push(t);
    m.grid.occupy(tx, ty, t);
    PIT.events.emit('td:place', { tower: t });
    return t;
  },
  upgrade(m, t) {
    const c = this.upgradeCost(t);
    if (c == null || m.sunlight < c) return false;
    m.sunlight -= c; t.spent += c; t.tier++;
    t.stats = this.statsFor(t.id, t.tier);
    PIT.events.emit('td:upgrade', { tower: t });
    return true;
  },
  sell(m, t) {
    m.sunlight += this.sellValue(t);
    m.towers = m.towers.filter((x) => x !== t);
    m.grid.free(t.tx, t.ty);
    PIT.events.emit('td:sell', { tower: t });
  },
  cycleMode(t) { const M = PIT.td.targeting.MODES; t.mode = M[(M.indexOf(t.mode) + 1) % M.length]; },

  update(m, dt) {
    const P = PIT.td.projectiles;
    for (const t of m.towers) {
      if (t.stats.fireRate <= 0) continue;
      // charged_beam: a charge in progress lands at the spot locked when it began (fast pests can outrun it)
      if (t.charging) {
        t.charging.left -= dt;
        if (t.charging.left <= 0) { const c = t.charging; t.charging = null; P.impact(m, t, null, c.x, c.y); }
      }
      t.cooldown -= dt;
      if (t.cooldown > 0) continue;
      const s = t.stats;
      if (s.attack === 'aura_pulse') {
        // Frostmint: every pest in range it can target, once per cycle
        const hit = PIT.td.targeting.inRadius(m, t.x, t.y, s.range, { air: s.targets.includes('air'), ground: s.targets.includes('ground') }).filter((e) => !e.untargetable);
        if (!hit.length) { t.cooldown = 0; continue; }
        for (const e of hit) P.impact(m, t, e, e.x, e.y, { quiet: true });
        t.aim = Math.atan2(hit[0].y - t.y, hit[0].x - t.x);
        t.cooldown = 1 / s.fireRate;
        PIT.events.emit('td:shoot', { tower: t, target: hit[0] });
        continue;
      }
      const targets = PIT.td.targeting.pick(m, t, s.shots);
      if (!targets.length) { t.cooldown = 0; continue; }   // ready to fire the instant something enters range
      if (s.attack === 'charged_beam') {
        // Sunburst: the charge sits inside the fire cycle, so DPS is unchanged
        if (t.charging) { t.cooldown = 0; continue; }
        t.charging = { left: s.chargeSeconds || 0.5, x: targets[0].x, y: targets[0].y };
      } else for (const e of targets) P.fire(m, t, e);
      t.aim = Math.atan2(targets[0].y - t.y, targets[0].x - t.x);
      t.cooldown = 1 / t.stats.fireRate;
      PIT.events.emit('td:shoot', { tower: t, target: targets[0] });
    }
  },
};
