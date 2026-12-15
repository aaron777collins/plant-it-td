'use strict';
// Offline progress, computed once on boot from state.lastSeen.
// Design: "Water and growth both continue offline at 100% rate, capped at offlineCapSeconds (24 h, Aaron) since the last visit."
//   gain = rate × min(now − lastSeen, offlineCapSeconds)
// Subtleties handled here:
//   • a plant that matured partway through the absence earns only from its maturity moment;
//   • mature plants still standing when the cap ran out are marked withered (cosmetic; cleared by garden.visit()).
PIT.offline = {
  /** Applies gains to the state and returns a summary for the "Welcome back" panel. */
  apply(now = Date.now()) {
    const s = PIT.state, G = PIT.B.garden;
    const away = Math.max(0, (now - (s.lastSeen || now)) / 1000);
    const windowEnd = (s.lastSeen || now) + Math.min(away, G.offlineCapSeconds) * 1000;
    let water = PIT.garden.barrelRate() * ((windowEnd - (s.lastSeen || now)) / 1000);
    const matured = [];
    for (const plot of s.garden.plots) {
      if (!plot.plantId) continue;
      const matureAt = plot.plantedAt + plot.growSeconds * 1000;
      const start = Math.max(s.lastSeen || now, matureAt);
      if (start < windowEnd) water += ((windowEnd - start) / 1000) * PIT.B.plant(plot.plantId).waterPerSecond;
      if (!plot.mature && matureAt <= now) matured.push(plot.plantId);
      if (away > G.offlineCapSeconds && matureAt <= now) plot.withered = true;
    }
    water *= PIT.garden.compostMult();
    if (water > 0) PIT.storage.add('water', water);
    PIT.garden.updateMaturity(now);
    return { seconds: away, cappedSeconds: Math.min(away, G.offlineCapSeconds), water, matured };
  },
};
