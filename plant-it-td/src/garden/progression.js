'use strict';
// Unlocks, permanent tower levels, stage stars, loadout, and match rewards. Pure rules over PIT.state + PIT.B.
PIT.progression = {
  isUnlocked: (towerId) => PIT.state.unlocked.towers.includes(towerId),
  unlockTower(towerId) {
    if (this.isUnlocked(towerId)) return false;
    PIT.state.unlocked.towers.push(towerId);
    PIT.events.emit('unlock:tower', { towerId });
    PIT.ui.toast?.(PIT.util.t('toast.unlock', { name: PIT.B.tower(towerId).name }, `${PIT.B.tower(towerId).name} unlocked!`));
    return true;
  },

  // ---- milestone unlocks: course.unlocks = "plant:<id>" | "loadout_slot_5" | "rain_barrel_max_6"
  hasUnlock: (key) => PIT.state.unlocked.flags.includes(key),
  grantStageUnlock(stage) {
    const key = stage.unlocks;
    if (!key || this.hasUnlock(key)) return;
    PIT.state.unlocked.flags.push(key);
    // "plant:x" just records the flag; garden.packetUnlocked() reads plant.unlockReq (same meaning, stage cleared).
  },
  loadoutSlots() { return PIT.B.economy.loadoutSlots + (this.hasUnlock('loadout_slot_5') ? 1 : 0); },

  // ---- permanent tower levels (Water). Level starts at 1. research[i].costs[L-2] = price of level L (2..10).
  // Past 10: OVERGROWTH (balance.infinite.overgrowth), uncapped, needs `requiresPlants` mature plants of the species.
  level: (towerId) => PIT.state.levels[towerId] || 1,
  maturePlantsFor(towerId) {
    const plantId = PIT.B.plants.find((p) => p.unlocksTower === towerId)?.id;
    return plantId ? PIT.garden.count(plantId, true) : 0;
  },
  levelCap(towerId) {
    const G = PIT.B.garden, O = PIT.B.infinite?.overgrowth, mature = this.maturePlantsFor(towerId);
    const cap = Math.min(G.levelCapMax, G.levelCapBase + G.levelCapPerPlant * mature);
    return O && cap >= O.fromLevel - 1 && mature >= O.requiresPlants ? Infinity : cap;
  },
  levelCost(towerId) {
    const r = PIT.B.researchFor(towerId), L = this.level(towerId) + 1, O = PIT.B.infinite?.overgrowth;
    if (!r || L > this.levelCap(towerId)) return null;
    if (O && L >= O.fromLevel) return Math.round(O.costBase * Math.pow(O.costGrowth, L - (O.fromLevel - 1)));
    if (L > (r.maxLevel || 10)) return null;
    return r.costs[L - 2] ?? null;
  },
  levelCurrency(towerId) {
    const O = PIT.B.infinite?.overgrowth;
    return O && this.level(towerId) + 1 >= O.fromLevel ? O.currency : PIT.B.researchFor(towerId)?.currency || 'water';
  },
  buyLevel(towerId) {
    const c = this.levelCost(towerId);
    if (c == null || !PIT.storage.spend(this.levelCurrency(towerId), c)) return false;
    PIT.state.levels[towerId] = this.level(towerId) + 1;
    PIT.storage.save();
    return true;
  },
  /** Levels 1..10: +perLevel each (linear). Overgrowth levels multiply by damageMultPerLevel each. */
  damageMultFromLevel(towerId) {
    const r = PIT.B.researchFor(towerId), O = PIT.B.infinite?.overgrowth, L = this.level(towerId);
    const per = r?.perLevel ?? PIT.B.economy.permanentDamagePerLevel;
    const base = O ? Math.min(L, O.fromLevel - 1) : L;
    const over = O ? Math.max(0, L - (O.fromLevel - 1)) : 0;
    return (1 + per * (base - 1)) * Math.pow(O?.damageMultPerLevel ?? 1, over);
  },

  // ---- Reach + Special tracks (Water). Level 0..maxLevel; costs[L] = price of level L+1.
  trackLevel: (researchId) => PIT.state.tracks?.[researchId] || 0,
  trackCost(r) { const L = this.trackLevel(r.id); return L >= r.maxLevel ? null : r.costs[L] ?? null; },
  buyTrack(researchId) {
    const r = PIT.B.research.find((x) => x.id === researchId), c = r && this.trackCost(r);
    if (c == null || !PIT.storage.spend(r.currency || 'water', c)) return false;
    PIT.state.tracks = PIT.state.tracks || {};
    PIT.state.tracks[researchId] = this.trackLevel(researchId) + 1;
    PIT.storage.save();
    PIT.events.emit('research:track', { researchId, level: PIT.state.tracks[researchId] });
    return true;
  },
  /** Apply Reach/Special levels to a stats object (mutates). Unknown stats warn once. */
  applyTracks(towerId, t) {
    for (const r of PIT.B.tracksFor(towerId)) {
      const L = this.trackLevel(r.id), v = r.perLevel * L;
      if (!L) continue;
      switch (r.stat) {
        case 'rangeMult': t.range *= 1 + v; break;
        case 'armorPierce': t.armorPierce = (t.armorPierce || 0) + v; break;
        case 'slowAmount': t.effects = t.effects.map((fx) => (fx.type === 'slow' ? { ...fx, amount: Math.min(0.9, fx.amount + v) } : fx)); t.slowBonus = v; break;
        case 'cloudRadius': t.effects = t.effects.map((fx) => (fx.type === 'spore_cloud' ? { ...fx, radius: fx.radius + v, duration: fx.duration + 0.3 * L } : fx)); break;
        case 'chargeSeconds': t.chargeSeconds = Math.max(0.1, (t.chargeSeconds || 0) + v); break;
        case 'fireRate': t.fireRate *= 1 + v; break;
        case 'splashRadius': t.splashBonus = v; t.splashRadius = (t.splashRadius || 0) + v; if (t.projectile) t.projectile = { ...t.projectile, splashRadius: (t.projectile.splashRadius || 0) + v }; break;
        default: console.warn('[progression] unknown track stat', r.stat);
      }
    }
    return t;
  },

  /** Tower stats at match start = data × permanent level (Power) + Reach/Special tracks. In-match tiers: td/towers.js. */
  towerBaseStats(towerId) {
    const t = PIT.util.deepClone(PIT.B.tower(towerId));
    t.damage *= this.damageMultFromLevel(towerId);
    return this.applyTracks(towerId, t);
  },

  // ---- courses (generated, infinite). state.stages is keyed by course id ('course_12').
  courseUnlocked(n) { return n <= PIT.courses.frontier(); },

  /** Stars from economy.stars: { "1": "win", "2": 15, "3": 20 } = hearts left thresholds. */
  starsFor(won, heartsLeft) {
    if (!won) return 0;
    const S = PIT.B.economy.stars;
    if (heartsLeft >= S[3]) return 3;
    if (heartsLeft >= S[2]) return 2;
    return 1;
  },

  /** Seeds = (base + perWave × wavesCleared + perStar × stars) × stage.seedMult. Losses pay too (no stars).
   *  Check: stage 1, 3-star win = (20 + 30 + 15) × 1 = 65. Stage 1 loss on wave 5 = 20 + 12 = 32. Matches the doc. */
  seedReward({ stageId, wavesCleared, stars }) {
    const R = PIT.B.economy.seedReward, st = PIT.courses.get(stageId);
    return Math.round((R.base + R.perWave * wavesCleared + R.perStar * stars) * st.seedMult);
  },

  /** Apply a finished match to the save. Called once by td/match.js. */
  recordMatch({ stageId, won, wavesCleared, heartsLeft, kills }) {
    const stars = this.starsFor(won, heartsLeft);
    const seeds = this.seedReward({ stageId, wavesCleared, stars });
    const rec = (PIT.state.stages[stageId] ||= { stars: 0, bestWave: 0, clears: 0 });
    rec.stars = Math.max(rec.stars, stars);
    rec.bestWave = Math.max(rec.bestWave, wavesCleared);
    const firstClear = won && rec.clears === 0;
    let milestone = null;
    if (won) { rec.clears++; this.grantStageUnlock(PIT.courses.get(stageId)); }
    if (firstClear) milestone = this.grantMilestone(PIT.courses.num(stageId));
    const st = PIT.state.stats;
    st.matches++; if (won) st.wins++; st.kills += kills; st.seedsEarned += seeds;
    PIT.storage.add('seeds', seeds);
    PIT.storage.save();
    return { stars, seeds: seeds + (milestone?.bonusSeeds || 0), milestone };
  },

  // ---- Milestone rewards (design: balance.courses.milestoneRewards; Aaron: cosmetic + blueprint, no magic).
  isMilestone(n) {
    const R = PIT.B.courses?.milestoneRewards; if (!R) return false;
    const last = R.courses[R.courses.length - 1];
    return R.courses.includes(n) || (R.thenEvery > 0 && n > last && (n - last) % R.thenEvery === 0);
  },
  /** Index of milestone course n (0 = first milestone). */
  milestoneIndex(n) {
    const R = PIT.B.courses.milestoneRewards, last = R.courses[R.courses.length - 1];
    return R.courses.includes(n) ? R.courses.indexOf(n) : R.courses.length - 1 + (n - last) / R.thenEvery;
  },
  /** First clear of a milestone course: next cosmetic + next blueprint (else 3x that course's Seeds, per the rule). */
  grantMilestone(n) {
    if (!this.isMilestone(n)) return null;
    const R = PIT.B.courses.milestoneRewards, U = PIT.state.unlocked, i = this.milestoneIndex(n);
    U.cosmetics ||= []; U.blueprints ||= [];
    const cosmetic = R.cosmetics[i] ?? null, blueprint = R.blueprints[i]?.id ?? null;
    if (cosmetic && !U.cosmetics.includes(cosmetic)) U.cosmetics.push(cosmetic);
    if (blueprint && !U.blueprints.includes(blueprint)) U.blueprints.push(blueprint);
    // GUESS: "3x that course's Seeds" = 2 extra base rewards on top of the normal one. TODO(design): confirm.
    const bonusSeeds = blueprint ? 0 : Math.round(this.seedReward({ stageId: PIT.courses.id(n), wavesCleared: 10, stars: 3 }) * 2);
    const out = { course: n, cosmetic, blueprint, bonusSeeds };
    PIT.events.emit('milestone', out);
    // TODO(ui): reward popup (strings.json `milestone`), gift icon on milestone courses in course select.
    // TODO(cosmetics): cosmetics past the list (i >= cosmetics.length) — design: what then? Currently null.
    return out;
  },
};
