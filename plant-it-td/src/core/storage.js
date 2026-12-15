'use strict';
// Save system. ONE JSON blob in localStorage under SAVE_KEY. Autosaves every 10 s, on tab hide, and after key events.
// Matches in progress are NOT saved (they are short; quitting a match forfeits it). Only meta progress is.
//
// SaveState shape (keep docs/DATA_SCHEMA.md in sync):
// {
//   v: 1,                         save version (PIT.SAVE_VERSION)
//   createdAt, lastSeen: ms epoch lastSeen drives offline progress
//   wallet: { seeds, water },
//   garden: { plots: [ { plantId|null, plantedAt ms, growSeconds (snapshot incl. repeat mult), mature, withered, tilled } ],
//             rainBarrel: level (1..6), compost: level (0..∞) },
//   unlocked: { towers: ['thornling', …], flags: ['plant:spore_puffer', 'loadout_slot_5', …] },
//   levels:  { [towerId]: permanent level 1..10, then Overgrowth 11..∞ },
//   loadout: [towerId, …]   last loadout used (max PIT.progression.loadoutSlots()),
//   stages:  { [stageId]: { stars 0..3, bestWave, clears } },
//   stats:   { matches, wins, kills, seedsEarned, harvests },
//   settings:{ sfx 0..1, music 0..1, speedDefault 1|2|3, reducedMotion bool },
// }
PIT.SAVE_KEY = 'plant-it-td.save';

PIT.storage = {
  /** Starting plots. Plants flagged startsMature (Thornling) begin already grown in plot 0.. */
  startPlots(B) {
    const plots = Array.from({ length: B.garden.startPlots }, () => ({ plantId: null, plantedAt: 0, growSeconds: 0, mature: false, tilled: true }));
    B.plants.filter((p) => p.startsMature).forEach((p, i) => {
      if (plots[i]) Object.assign(plots[i], { plantId: p.id, plantedAt: 0, growSeconds: p.growSeconds, mature: true });
    });
    return plots;
  },

  fresh() {
    const B = PIT.B;
    return {
      v: PIT.SAVE_VERSION,
      createdAt: Date.now(),
      lastSeen: Date.now(),
      // GUESS: 30 starting seeds = exactly one Frostmint packet, so the first garden action is obvious.
      wallet: { seeds: 30, water: 0 },
      garden: { plots: this.startPlots(B), rainBarrel: 1, compost: 0, buildings: [] },
      unlocked: { towers: B.towers.filter((t) => t.unlockedBy == null).map((t) => t.id), flags: [], cosmetics: [], blueprints: [] },
      levels: {},
      loadout: B.towers.filter((t) => t.unlockedBy == null).map((t) => t.id),
      stages: {},
      stats: { matches: 0, wins: 0, kills: 0, seedsEarned: 0, harvests: 0 },
      tracks: {},   // research Reach/Special levels by research id (Power stays in levels)
      skins: {},    // towerId -> pot skin id (milestone cosmetics). TODO(cosmetics): skin picker UI + sprite recolour
      settings: { sfx: 0.7, music: 0.4 /* Aaron: music ON by default, all devices incl. mobile */, speedDefault: 1, reducedMotion: false },
    };
  },

  load() {
    try {
      const txt = localStorage.getItem(PIT.SAVE_KEY);
      if (!txt) return this.fresh();
      return this.migrate(JSON.parse(txt));
    } catch (e) {
      console.warn('[storage] corrupt save, starting fresh', e);
      // Keep the broken save around so a player can recover it by hand.
      try { localStorage.setItem(PIT.SAVE_KEY + '.corrupt', localStorage.getItem(PIT.SAVE_KEY)); } catch (_) {}
      return this.fresh();
    }
  },

  /** Upgrade old saves step by step. Add `if (s.v === N) { …; s.v = N+1; }` blocks; never delete old ones. */
  migrate(s) {
    const base = this.fresh();
    // Fill any missing top-level/second-level keys from a fresh save (tolerates partial or older saves).
    for (const k in base) {
      if (s[k] === undefined) s[k] = base[k];
      else if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) s[k] = Object.assign({}, base[k], s[k]);
    }
    // if (s.v === 1) { /* migrate to 2 */ s.v = 2; }
    s.v = PIT.SAVE_VERSION;
    return s;
  },

  save(state = PIT.state) {
    state.lastSeen = Date.now();
    try { localStorage.setItem(PIT.SAVE_KEY, JSON.stringify(state)); PIT.events.emit('save'); }
    catch (e) { console.warn('[storage] save failed (private mode / quota?)', e); }
  },

  /** Export/import as base64 text so players can move saves between browsers (Settings screen). */
  exportText: (state = PIT.state) => btoa(unescape(encodeURIComponent(JSON.stringify(state)))),
  importText(txt) { const s = JSON.parse(decodeURIComponent(escape(atob(txt.trim())))); return this.migrate(s); },

  reset() { localStorage.removeItem(PIT.SAVE_KEY); PIT.state = this.fresh(); this.save(); },

  /** Wallet helper: ALWAYS change currency through this so the 'currency' event fires. */
  add(key, amount) {
    const w = PIT.state.wallet;
    w[key] = Math.max(0, (w[key] || 0) + amount);
    PIT.events.emit('currency', { key, amount, total: w[key] });
  },
  canAfford: (key, amount) => (PIT.state.wallet[key] || 0) >= amount,
  spend(key, amount) { if (!this.canAfford(key, amount)) return false; this.add(key, -amount); return true; },
};
