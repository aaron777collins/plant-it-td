'use strict';
// THE IDLE GARDEN — long-term meta progression (Aaron: "the idle game is long, each match is shorter and earns seeds").
// Rules come from the design doc "Garden idle mechanics":
//   • Seeds (from matches) buy seed packets and plots.
//   • A plant grows in REAL time (also while the tab is closed). Growth is wall-clock (plantedAt + growSeconds),
//     so offline growth needs no catch-up code.
//   • The FIRST mature plant of a species unlocks that tower. Plants are perennial: never harvested, never die.
//   • Every mature plant makes Water forever (waterPerSecond). The Rain Barrel adds a base Water rate.
//   • Tower level cap = levelCapBase + levelCapPerPlant × mature plants of that species (max levelCapMax).
//   • A repeat plant of a species costs repeatPlantCostMult× seeds and grows repeatPlantGrowMult× longer.
//   • Watering can: pay wateringCanWaterPerMinute Water per minute left to finish a plant now.
//   • Visual stages: empty → tilled → seedling → sprout → budding → ready → mature (withered if neglected past
//     the offline cap; withered is cosmetic + pauses water until the player visits; see offline.js).
PIT.garden = {
  plots: () => PIT.state.garden.plots,
  plot: (i) => PIT.state.garden.plots[i],
  emptyPlot: () => ({ plantId: null, plantedAt: 0, growSeconds: 0, mature: false, tilled: true }),

  /** How many plants (any stage, or only mature) of a species the player has. */
  count(plantId, matureOnly = false) {
    return this.plots().filter((p) => p.plantId === plantId && (!matureOnly || p.mature)).length;
  },

  /** Packet price/grow time for the NEXT plant of this species (repeat plants cost more). */
  packet(plantId) {
    const P = PIT.B.plant(plantId), G = PIT.B.garden, n = this.count(plantId);
    return {
      seedCost: Math.round(P.seedCost * Math.pow(G.repeatPlantCostMult, n)),
      growSeconds: P.growSeconds * Math.pow(G.repeatPlantGrowMult, n) * this.buildingMult('growTimeMult'),   // Beehive
    };
  },
  /** Packet available in the shop? (plant.unlockReq = stage id that must be cleared). */
  packetUnlocked(plantId) {
    const req = PIT.B.plant(plantId).unlockReq;
    return !req || (PIT.state.stages[req]?.stars || 0) > 0;
  },

  progress(plot, now = Date.now()) {
    if (!plot.plantId) return 0;
    if (plot.mature) return 1;
    return PIT.util.clamp((now - plot.plantedAt) / 1000 / plot.growSeconds, 0, 1);
  },
  /** Sprite stage name matching garden.plotStages in balance.json and the art thread's plot_ sprites. */
  stageName(plot) {
    if (!plot.plantId) return plot.tilled ? 'tilled' : 'empty';
    if (plot.withered) return 'withered';
    if (plot.mature) return 'mature';
    const p = this.progress(plot);
    return p < 1 / 3 ? 'seedling' : p < 2 / 3 ? 'sprout' : p < 1 ? 'budding' : 'ready';
  },
  secondsLeft(plot) { return plot.plantId && !plot.mature ? Math.max(0, plot.growSeconds * (1 - this.progress(plot))) : 0; },

  canPlant(i, plantId) {
    const plot = this.plot(i);
    return !!plot && !plot.plantId && this.packetUnlocked(plantId) && PIT.storage.canAfford('seeds', this.packet(plantId).seedCost);
  },
  plant(i, plantId) {
    if (!this.canPlant(i, plantId)) return false;
    const pk = this.packet(plantId);
    PIT.storage.spend('seeds', pk.seedCost);
    Object.assign(this.plot(i), { plantId, plantedAt: Date.now(), growSeconds: pk.growSeconds, mature: false, withered: false });
    PIT.events.emit('garden:planted', { plot: i, plantId });
    PIT.storage.save();
    return true;
  },

  /** Watering can cost to finish a plot now. */
  rushCost(i) { return Math.ceil(this.secondsLeft(this.plot(i)) / 60) * PIT.B.garden.wateringCanWaterPerMinute; },
  rush(i) {
    const plot = this.plot(i), c = this.rushCost(i);
    if (!plot?.plantId || plot.mature || !PIT.storage.spend('water', c)) return false;
    plot.plantedAt = Date.now() - plot.growSeconds * 1000;
    this.updateMaturity();
    PIT.storage.save();
    return true;
  },

  nextPlotCost() {
    const n = this.plots().length, G = PIT.B.garden;
    if (n >= G.maxPlots + this.buildingSum('extraPlots')) return null;   // Cold Frame / Greenhouse add plots
    // TODO(blueprints): extra plots past maxPlots need a price; GUESS last plotCost. Confirm with design.
    if (n >= G.maxPlots) return G.plotCosts[G.plotCosts.length - 1] ?? null;
    return G.plotCosts[n - G.startPlots] ?? null;
  },
  buyPlot() {
    const c = this.nextPlotCost(), cur = PIT.B.garden.plotCurrency;
    if (c == null || !PIT.storage.spend(cur, c)) return false;
    this.plots().push(this.emptyPlot());
    PIT.storage.save();
    return true;
  },

  // ---- Rain Barrel (state.garden.rainBarrel = level, starts at 1) ----
  barrelLevel: () => PIT.state.garden.rainBarrel || 1,
  /** Design + Aaron: max level maxLevelBeforeUnlock (4) until course unlockFullAt (course_6) is cleared, then maxLevel. */
  barrelFullUnlocked() {
    const RB = PIT.B.garden.rainBarrel, id = RB.unlockFullAt;
    return !id || (PIT.state.stages[id]?.stars || 0) > 0 || PIT.progression.hasUnlock('rain_barrel_max_6');
  },
  barrelMaxLevel() {
    const RB = PIT.B.garden.rainBarrel;
    return this.barrelFullUnlocked() ? RB.maxLevel : Math.min(RB.maxLevelBeforeUnlock ?? 4, RB.maxLevel);
  },
  barrelNextCost() { const L = this.barrelLevel(); return L >= this.barrelMaxLevel() ? null : PIT.B.garden.rainBarrel.costs[L - 1]; },
  upgradeBarrel() {
    const c = this.barrelNextCost();
    if (c == null || !PIT.storage.spend(PIT.B.garden.rainBarrel.currency, c)) return false;
    PIT.state.garden.rainBarrel = this.barrelLevel() + 1;
    PIT.storage.save();
    return true;
  },

  // ---- Compost (balance.infinite.compost): endless Seeds sink, +waterRateMultPerLevel Water rate per level.
  compostLevel: () => PIT.state.garden.compost || 0,
  compostMult() { const C = PIT.B.infinite?.compost; return 1 + (C ? C.waterRateMultPerLevel * this.compostLevel() : 0); },
  compostNextCost() { const C = PIT.B.infinite?.compost; return C ? Math.round(C.costBase * Math.pow(C.costGrowth, this.compostLevel()) * this.buildingMult('compostCostMult')) : null; },   // Worm Bin
  buyCompost() {
    const C = PIT.B.infinite?.compost, c = this.compostNextCost();
    if (c == null || !PIT.storage.spend(C.currency, c)) return false;
    PIT.state.garden.compost = this.compostLevel() + 1;
    PIT.storage.save();
    return true;
  },

  barrelRate() { const RB = PIT.B.garden.rainBarrel; return (RB.baseWaterPerHour + RB.perLevel * (this.barrelLevel() - 1)) / 3600; },

  /** Water per second: (Rain Barrel + mature, non-withered plants) × compost. */
  waterRate() {
    let r = this.barrelRate();
    for (const plot of this.plots()) if (plot.plantId && plot.mature && !plot.withered) r += PIT.B.plant(plot.plantId).waterPerSecond;
    return r * this.compostMult() * this.buildingMult('waterRateMult');   // Drip Irrigation
  },

  // ---- Blueprint buildings (milestone rewards, balance.courses.milestoneRewards.blueprints). Built with Seeds.
  // state.unlocked.blueprints = ids granted; state.garden.buildings = ids built.
  // TODO(ui): garden scene shows built buildings (sprites building_<id>) and a "Build" card per unlocked blueprint
  //           with cost + science line (strings.json `buildings`). See docs/TODO.md Phase 3 "Blueprint buildings".
  blueprints: () => PIT.B.courses?.milestoneRewards?.blueprints || [],
  built: () => PIT.state.garden.buildings || [],
  buildingSum(effect) { return this.blueprints().filter((b) => b.effect === effect && this.built().includes(b.id)).reduce((s, b) => s + b.amount, 0); },
  buildingMult(effect) { return this.blueprints().filter((b) => b.effect === effect && this.built().includes(b.id)).reduce((s, b) => s * b.amount, 1); },
  canBuild(id) { return (PIT.state.unlocked.blueprints || []).includes(id) && !this.built().includes(id); },
  build(id) {
    const b = this.blueprints().find((x) => x.id === id);
    if (!b || !this.canBuild(id) || !PIT.storage.spend('seeds', b.buildCostSeeds)) return false;
    (PIT.state.garden.buildings ||= []).push(id);
    PIT.storage.save();
    PIT.events.emit('garden:build', { id });
    return true;
  },

  /** Flip plots to mature when their time is up; first mature plant of a species unlocks its tower. */
  updateMaturity(now = Date.now()) {
    this.plots().forEach((plot, i) => {
      if (plot.plantId && !plot.mature && now >= plot.plantedAt + plot.growSeconds * 1000) {
        plot.mature = true;
        PIT.events.emit('garden:mature', { plot: i, plantId: plot.plantId });
        const towerId = PIT.B.plant(plot.plantId).unlocksTower;
        if (towerId) PIT.progression.unlockTower(towerId);
      }
    });
  },

  /** Visiting the garden screen revives withered plants (design: withered pauses water until a visit). */
  visit() { for (const p of this.plots()) p.withered = false; },

  /** Runs ALWAYS (garden screen or match): registered on PIT.loop in main.js. The garden never stops. */
  update(dt) {
    this.updateMaturity();
    PIT.state.wallet.water += this.waterRate() * dt;   // silent add; UI polls the wallet every frame
  },
};
