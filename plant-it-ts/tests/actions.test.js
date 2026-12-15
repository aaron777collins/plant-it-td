// Actions layer: the only writers. Tested with fixture GameData, an in-memory backend, a fixed clock and an
// event recorder — every action's commit, deny reason, emitted events and persistence are checked here.
import { describe, it, expect } from 'vitest';
import { createGameData } from '../src/data/gameData.js';
import { createEventBus } from '../src/core/events.js';
import { createStore } from '../src/core/store.js';
import { freshSave } from '../src/core/storage.js';
import { createActions } from '../src/actions/actions.js';
import { stepMatch } from '../src/sim/td/match.js';
import { SIM_DT } from '../src/core/loop.js';
import balance from '../vendor/balance.json';

const data = createGameData(/** @type {any} */ (balance));

/** @returns {import('../src/core/storage.js').StorageBackend & {map: Map<string, string>}} */
function memBackend() {
  /** @type {Map<string, string>} */
  const map = new Map();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

/**
 * Test rig: fresh save, fixed clock (advance() moves it), deny + currency event recorders.
 * @param {{save?: import('../src/types/save.js').SaveData, now?: number,
 *   welcome?: {water: number, seconds: number, cappedSeconds: number} | null}} [opts]
 */
function setup(opts = {}) {
  const backend = memBackend();
  const defaults = freshSave({ startPlots: data.raw.garden.startPlots, starterTowers: data.starterTowers, now: 0 });
  const events = createEventBus();
  /** @type {string[]} */
  const denied = [];
  /** @type {{key: string, amount: number}[]} */
  const currencies = [];
  events.on('ui:deny', (p) => denied.push(p.reason));
  events.on('currency', (p) => currencies.push({ key: p.key, amount: p.amount }));
  let t = opts.now ?? 1000;
  const store = createStore(/** @type {import('../src/app/state.js').AppState} */ ({
    save: opts.save ?? defaults, now: t, match: null, screen: 'title',
  }));
  const actions = createActions({ data, events, store, backend, now: () => t, defaults, welcome: opts.welcome ?? null });
  return { actions, store, events, backend, denied, currencies, advance: (/** @type {number} */ ms) => { t += ms; } };
}

/** A save with everything unlocked (for match tests) + rich wallet.
 * @param {Partial<import('../src/types/save.js').SaveData>} [over] */
function richSave(over) {
  const s = freshSave({ startPlots: data.raw.garden.startPlots, starterTowers: data.starterTowers, now: 0 });
  return {
    ...s,
    wallet: { seeds: 1e6, water: 1e6 },
    unlocked: { ...s.unlocked, towers: data.towers.map((t) => t.id) },
    loadout: data.towers.map((t) => t.id).slice(0, 4),
    ...over,
  };
}

/** Spread tower placement along the path (td.test lesson: entrance clusters let fliers/bosses through).
 * @param {ReturnType<typeof setup>} rig */
function spreadPlace(rig, max = 24) {
  const m = rig.actions.liveMatch();
  if (!m) throw new Error('no live match');
  m.state.sunlight = 1e6;                              // cheat: we are testing the wiring, not the balance
  const ids = m.state.loadout;
  let placed = 0, i = 0;
  for (const r of m.course.routes) {
    const step = Math.max(1, Math.floor(r.cells.length / 8));
    for (let k = 0; k < r.cells.length && placed < max; k += step) {
      const c = r.cells[k];
      if (!c) continue;
      /** @type {{tx: number, ty: number} | null} */
      let best = null, bestD = Infinity;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const tx = c.tx + dx, ty = c.ty + dy;
          if (!m.grid.buildable(tx, ty)) continue;
          const d = dx * dx + dy * dy;
          if (d < bestD) { bestD = d; best = { tx, ty }; }
        }
      }
      if (!best) continue;
      const id = /** @type {string} */ (ids[i++ % ids.length]);
      if (rig.actions.placeTower(id, best.tx, best.ty).ok) placed++;
    }
  }
  return placed;
}

/** Step until the match is over (or a hard 600 s cap); presses Start for wave 1 like a player would.
 * @param {ReturnType<typeof setup>} rig */
function runToEnd(rig) {
  const m = rig.actions.liveMatch();
  if (!m) throw new Error('no live match');
  for (let i = 0; i < 30 * 600 && m.state.phase !== 'over'; i++) {
    if (m.state.phase === 'build') rig.actions.nextWave();     // 'between' waves auto-start; 'build' needs the player
    stepMatch(m, SIM_DT);
  }
  return m;
}

/** Last element (test helper). @template T @param {T[]} a @returns {T | undefined} */
const last = (a) => a[a.length - 1];

describe('garden actions', () => {
  it('plant commits, announces, and tick() matures + unlocks the tower on first mature', () => {
    // starter-only save with course_1 cleared: the spore_puffer packet is available, its tower still locked
    const base = freshSave({ startPlots: data.raw.garden.startPlots, starterTowers: data.starterTowers, now: 0 });
    const s0 = { ...base, wallet: { seeds: 1e6, water: 0 }, courses: { course_1: { stars: 1, best: 10 } } };
    const rig = setup({ save: s0 });
    const planted = rig.actions.plant(0, 'spore_puffer');
    expect(planted.ok).toBe(true);
    expect(rig.store.get().save.plots[0]?.plantId).toBe('spore_puffer');
    expect(rig.currencies).toContainEqual({ key: 'seeds', amount: -data.plant('spore_puffer').seedCost });
    rig.actions.tick();                                                          // nothing due yet: no-op
    rig.advance(data.plant('spore_puffer').growSeconds * 1000 + 1);
    /** @type {{plot: number, plantId: string}[]} */
    const matured = [];
    /** @type {string[]} */
    const unlocked = [];
    rig.events.on('garden:mature', (p) => matured.push(p));
    rig.events.on('unlock:tower', (p) => unlocked.push(p.towerId));
    rig.actions.tick();
    expect(matured).toEqual([{ plot: 0, plantId: 'spore_puffer' }]);
    expect(unlocked).toEqual(['spore_puffer']);
    expect(rig.store.get().save.unlocked.towers).toContain('spore_puffer');
    expect(rig.store.get().save.plots[0]?.mature).toBe(true);
  });
  it('denials emit ui:deny with the sim reason and change nothing', () => {
    const rig = setup({ save: richSave({ wallet: { seeds: 5, water: 0 } }) });
    expect(rig.actions.plant(0, 'spore_puffer').ok).toBe(false);               // locked (course_1 not cleared)
    expect(rig.actions.plant(0, 'thornling').ok).toBe(false);                 // seeds: 5 < 10
    expect(rig.actions.plant(9, 'thornling').ok).toBe(false);                 // invalid: no such plot
    const s1 = richSave();
    const rig2 = setup({ save: s1 });
    expect(rig2.actions.plant(0, 'thornling').ok).toBe(true);
    expect(rig2.actions.plant(0, 'thornling').ok).toBe(false);                // occupied
    expect(rig.denied).toEqual(['locked', 'seeds', 'invalid']);
    expect(rig2.denied).toEqual(['invalid']);
    expect(rig2.store.get().save.plots.filter((p) => p.plantId)).toHaveLength(1);
  });
  it('rush spends Water per remaining minute and matures immediately (growth tick runs after)', () => {
    const rig = setup({ save: richSave() });
    expect(rig.actions.plant(0, 'thornling').ok).toBe(true);
    rig.advance(300e3);                                                        // halfway through 600 s
    /** @type {{plot: number, water: number}[]} */
    const rushes = [];
    rig.events.on('garden:rush', (p) => rushes.push(p));
    expect(rig.actions.rush(0).ok).toBe(true);
    expect(rushes).toEqual([{ plot: 0, water: -5 }]);                         // 300 s left = 5 min x 1 water
    expect(rig.store.get().save.wallet.water).toBe(1e6 - 5);
    expect(rig.store.get().save.plots[0]?.mature).toBe(true);                 // tick() inside rush matured it
    expect(rig.actions.rush(0).ok).toBe(false);                               // already mature -> invalid
  });
  it('wallet actions commit + announce currency deltas: plot 60, barrel 80, compost 200', () => {
    const rig = setup({ save: richSave() });
    const G = data.raw.garden;
    expect(rig.actions.buyPlot().ok).toBe(true);
    expect(rig.store.get().save.plots).toHaveLength(G.startPlots + 1);
    expect(last(rig.currencies)).toEqual({ key: 'seeds', amount: -(G.plotCosts[0] ?? 0) });
    expect(rig.actions.upgradeBarrel().ok).toBe(true);
    expect(rig.store.get().save.barrelLevel).toBe(2);
    expect(last(rig.currencies)).toEqual({ key: 'water', amount: -(G.rainBarrel.costs[0] ?? 0) });
    expect(rig.actions.buyCompost().ok).toBe(true);
    expect(rig.store.get().save.compostLevel).toBe(1);
    expect(last(rig.currencies)).toEqual({ key: 'seeds', amount: -data.raw.infinite.compost.costBase });
    // barrel cap: level 4 until course_6 -> denied 'max' only past the cap, 'water' when poor
    const poor = setup({ save: richSave({ wallet: { seeds: 0, water: 1 } }) });
    expect(poor.actions.upgradeBarrel().ok).toBe(false);
    expect(poor.denied).toEqual(['water']);
  });
  it('buyTrack/build/setSkin/setLoadout validate through the sim and commit', () => {
    const rig = setup({ save: richSave() });
    expect(rig.actions.buyTrack('thornling_reach').ok).toBe(true);
    expect(rig.store.get().save.tracks.thornling_reach).toBe(1);
    expect(rig.actions.buyTrack('nope').ok).toBe(false);
    expect(rig.denied).toEqual(['invalid']);
    // build: locked until the blueprint is granted
    expect(rig.actions.build('beehive').ok).toBe(false);
    const granted = setup({ save: richSave({ unlocked: { ...richSave().unlocked, blueprints: ['beehive'] } }) });
    expect(granted.actions.build('beehive').ok).toBe(true);
    expect(granted.store.get().save.buildings).toContain('beehive');
    expect(last(granted.currencies)?.key).toBe('seeds');
    // skins: unknown tower invalid, unowned cosmetic locked, owned ok, null resets
    expect(rig.actions.setSkin('ghost', 'pot_skin:copper').ok).toBe(false);
    expect(rig.actions.setSkin('thornling', 'pot_skin:copper').ok).toBe(false);
    const skinned = setup({ save: richSave({ unlocked: { ...richSave().unlocked, cosmetics: ['pot_skin:copper'] } }) });
    expect(skinned.actions.setSkin('thornling', 'pot_skin:copper').ok).toBe(true);
    expect(skinned.store.get().save.skins.thornling).toBe('pot_skin:copper');
    expect(skinned.actions.setSkin('thornling', null).ok).toBe(true);
    expect(skinned.store.get().save.skins.thornling).toBeUndefined();
    // loadout: over slots / duplicates / locked all denied
    expect(rig.actions.setLoadout(['thornling', 'thornling', 'frostmint', 'sunburst_daisy']).ok).toBe(false);  // dup
    expect(rig.actions.setLoadout(data.towers.map((t) => t.id)).ok).toBe(false);                                 // > slots
    const lockedOut = setup({ save: richSave({ unlocked: { ...richSave().unlocked, towers: ['thornling'] } }) });
    expect(lockedOut.actions.setLoadout(['thornling', 'frostmint']).ok).toBe(false);
    expect(lockedOut.denied).toEqual(['locked']);
    expect(rig.actions.setLoadout(['frostmint', 'thornling', 'sunburst_daisy', 'spore_puffer']).ok).toBe(true);
    expect(rig.store.get().save.loadout).toHaveLength(4);
  });
});

describe('match actions', () => {
  it('startMatch locks uncleared courses; course 1 is always open', () => {
    const rig = setup({ save: richSave() });
    expect(rig.actions.startMatch(2).ok).toBe(false);           // course_1 has no stars yet
    expect(rig.actions.startMatch(0).ok).toBe(false);           // invalid
    expect(rig.denied).toEqual(['locked', 'invalid']);
    expect(rig.actions.startMatch(1).ok).toBe(true);
    const m = rig.actions.liveMatch();
    expect(m?.state.courseN).toBe(1);
    expect(m?.state.phase).toBe('build');
    expect(m?.state.loadout).toEqual(rig.store.get().save.loadout);
    expect(rig.actions.nextWave().ok).toBe(true);               // Start from the build phase
    expect(m?.state.waveIndex).toBe(0);
    expect(rig.actions.nextWave().ok).toBe(false);              // already spawning -> invalid
  });
  it('a finished match records into the save, pays Seeds, and persists on flush', () => {
    const rig = setup({ save: richSave() });
    expect(rig.actions.startMatch(1).ok).toBe(true);
    expect(spreadPlace(rig)).toBeGreaterThan(4);                // spread towers: enough to win course 1
    runToEnd(rig);
    expect(rig.actions.liveMatch()?.state.phase).toBe('over');
    const result = rig.actions.lastResult();
    expect(result?.won).toBe(true);
    expect(result?.stars).toBeGreaterThanOrEqual(1);
    expect(result?.bonusSeeds).toBe(0);                         // course 1 pays no milestone bonus
    const s = rig.store.get().save;
    expect(s.wallet.seeds).toBe(1e6 + (result?.seeds ?? 0));
    expect(s.courses.course_1?.stars).toBe(result?.stars);
    expect(s.unlocked.flags).toContain('plant:spore_puffer');   // courses.milestones['1']
    rig.actions.flush();
    const disk = JSON.parse(rig.backend.map.get('plant-it-td.save') ?? '{}');
    expect(disk.courses.course_1.stars).toBe(result?.stars);
    expect(disk.wallet.seeds).toBe(s.wallet.seeds);
  });
  it('quit counts as a loss, still pays Seeds, and cannot repeat', () => {
    const rig = setup({ save: richSave() });
    expect(rig.actions.startMatch(1).ok).toBe(true);
    expect(rig.actions.quitMatch().ok).toBe(true);
    const result = rig.actions.lastResult();
    expect(result?.won).toBe(false);
    expect(result?.stars).toBe(0);
    expect(rig.store.get().save.wallet.seeds).toBe(1e6 + (result?.seeds ?? 0));
    expect(rig.store.get().save.courses.course_1).toEqual({ stars: 0, best: 0 });
    expect(rig.actions.quitMatch().ok).toBe(false);             // already over -> invalid
    expect(last(rig.denied)).toBe('invalid');
  });
  it('tower actions validate through the sim on the live match', () => {
    const rig = setup({ save: richSave() });
    expect(rig.actions.placeTower('thornling', 3, 3).ok).toBe(false);   // no live match
    expect(rig.denied).toEqual(['invalid']);
    expect(rig.actions.startMatch(1).ok).toBe(true);
    const m = rig.actions.liveMatch();
    if (!m) throw new Error('no live match');
    expect(rig.actions.placeTower('thornling', -5, -5).ok).toBe(false);
    expect(last(rig.denied)).toBe('tile');
    expect(rig.actions.upgradeTower(999).ok).toBe(false);               // unknown uid
    expect(rig.actions.sellTower(999).ok).toBe(false);
    expect(rig.actions.setTargetMode(999, 'strong').ok).toBe(false);
    /** @type {{tx: number, ty: number} | null} */
    let spot = null;
    for (let y = 0; y < m.grid.height && !spot; y++) {
      for (let x = 0; x < m.grid.width; x++) if (m.grid.buildable(x, y)) { spot = { tx: x, ty: y }; break; }
    }
    expect(spot).not.toBeNull();
    if (!spot) throw new Error('no buildable tile');
    expect(rig.actions.placeTower('thornling', spot.tx, spot.ty).ok).toBe(true);
    const tower = m.state.towers[0];
    expect(tower).toBeDefined();
    if (!tower) throw new Error('tower not placed');
    expect(rig.actions.placeTower('thornling', spot.tx, spot.ty).ok).toBe(false);   // occupied -> tile
    expect(rig.actions.upgradeTower(tower.uid).ok).toBe(true);
    expect(tower.tier).toBe(2);
    expect(rig.actions.setTargetMode(tower.uid, 'strong').ok).toBe(true);
    expect(tower.mode).toBe('strong');
    expect(rig.actions.sellTower(tower.uid).ok).toBe(true);
    expect(m.state.towers).toHaveLength(0);
    expect(m.grid.buildable(spot.tx, spot.ty)).toBe(true);              // tile freed
  });
});

describe('settings and the save itself', () => {
  it('updateSettings merges into the save and persists on flush', () => {
    const rig = setup({ save: richSave() });
    expect(rig.actions.updateSettings({ music: 0.5, reducedMotion: true }).ok).toBe(true);
    expect(rig.store.get().save.settings.music).toBe(0.5);
    expect(rig.store.get().save.settings.reducedMotion).toBe(true);
    expect(rig.store.get().save.settings.sfx).toBe(richSave().settings.sfx);   // untouched keys survive
    rig.actions.flush();
    const disk = JSON.parse(rig.backend.map.get('plant-it-td.save') ?? '{}');
    expect(disk.settings.music).toBe(0.5);
    expect(disk.savedAt).toBeGreaterThan(0);
  });
  it('export/import round-trips; a bad code denies; import clears the live match', () => {
    const rig = setup({ save: richSave({ wallet: { seeds: 123, water: 456 } }) });
    const code = rig.actions.exportSave();
    expect(code.length).toBeGreaterThan(10);
    const rig2 = setup();
    rig2.actions.startMatch(1);
    expect(rig2.actions.liveMatch()).not.toBeNull();
    expect(rig2.actions.importSave(code).ok).toBe(true);
    expect(rig2.actions.liveMatch()).toBeNull();                     // an imported save cannot own a running match
    expect(rig2.store.get().save.wallet).toEqual({ seeds: 123, water: 456 });
    expect(rig2.actions.importSave('not a save!!').ok).toBe(false);
    expect(last(rig2.denied)).toBe('invalid');
  });
  it('welcome passes through; visitGarden clears withered only when needed', () => {
    const welcome = { water: 432, seconds: 129600, cappedSeconds: 86400 };
    const rig = setup({ welcome });
    expect(rig.actions.welcome()).toBe(welcome);
    expect(setup().actions.welcome()).toBeNull();
    const base = richSave();
    const withered = {
      ...base,
      plots: base.plots.map((p, i) => (i === 0 ? { ...p, plantId: 'thornling', withered: true } : p)),
    };
    const rig2 = setup({ save: withered });
    rig2.actions.visitGarden();
    expect(rig2.store.get().save.plots[0]?.withered).toBe(false);
    const before = rig2.store.get().save;
    rig2.actions.visitGarden();
    expect(rig2.store.get().save).toBe(before);                      // nothing withered: no commit at all
  });
});