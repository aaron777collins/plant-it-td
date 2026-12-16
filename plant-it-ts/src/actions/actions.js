// Actions: the ONLY way the UI changes game state. Each action validates through the sim (pure functions returning a
// Result), commits the new save to the store, emits events, and persists (debounced). UI code never mutates state
// itself. On failure it emits ui:deny with the reason (UI toasts it; audio plays the deny sound) and returns the
// Result. The live Match lives HERE (outside the store — the sim mutates it at 30 Hz); the match screen reads it via
// liveMatch() and publishes a MatchHud snapshot per frame. Match endings are recorded into the save by the
// 'match:end' subscription below (wallet, course record, milestone flags, bonus Seeds).
import { ok, fail } from '../sim/context.js';
import { exportCode, importCode, persist } from '../core/storage.js';
import { createRng, hashCourse } from '../core/rng.js';
import { createCourseCache } from '../sim/gen/course.js';
import { createMatch, startNextWave, quitMatch, stepMatch as simStepMatch } from '../sim/td/match.js';
import { placeTower as simPlace, upgradeTower as simUpgrade, sellTower as simSell, setTargetMode as simMode } from '../sim/td/towers.js';
import { plant as simPlant, rush as simRush, buyPlot as simBuyPlot, upgradeBarrel as simBarrel, buyCompost as simCompost, tickGrowth } from '../sim/garden/garden.js';
import { build as simBuild } from '../sim/garden/buildings.js';
import { buyTrack as simBuyTrack, loadoutSlots, recordMatch } from '../sim/garden/progression.js';
/** @import { Result } from '../sim/context.js' */
/** @import { TargetMode, MatchResult } from '../types/world.js' */
/** @import { SaveData, Settings } from '../types/save.js' */
/** @import { ResearchDef } from '../types/balance.js' */

/**
 * @typedef {object} Actions
 * @property {(plot: number, plantId: string) => Result<void>} plant
 * @property {(plot: number) => Result<void>} rush
 * @property {() => Result<void>} buyPlot
 * @property {() => Result<void>} upgradeBarrel
 * @property {() => Result<void>} buyCompost
 * @property {(researchId: string) => Result<void>} buyTrack
 * @property {(buildingId: string) => Result<void>} build
 * @property {(towerId: string, skinId: string | null) => Result<void>} setSkin
 * @property {(towerIds: string[]) => Result<void>} setLoadout
 * @property {(courseN: number) => Result<void>} startMatch
 * @property {(towerId: string, tx: number, ty: number) => Result<void>} placeTower
 * @property {(uid: number) => Result<void>} upgradeTower
 * @property {(uid: number) => Result<void>} sellTower
 * @property {(uid: number, mode: TargetMode) => Result<void>} setTargetMode
 * @property {() => Result<void>} nextWave
 * @property {() => Result<void>} quitMatch
 * @property {(dt: number) => void} stepMatch  advance the live match one fixed step (the match screen's step hook;
 *   a no-op when no match is running)
 * @property {(hud: import('../app/state.js').MatchHud | null) => void} updateMatchHud  publish (or clear) the
 *   MatchHud snapshot the DOM widgets read; the match screen calls it once per frame
 * @property {(patch: Partial<Settings>) => Result<void>} updateSettings
 * @property {() => string} exportSave
 * @property {(code: string) => Result<void>} importSave
 * @property {() => import('../sim/td/match.js').Match | null} liveMatch  the running match, null when none
 * @property {() => MatchResult | null} lastResult  the finished (recorded) match, for the results screen
 * @property {() => {water: number, seconds: number, cappedSeconds: number} | null} welcome  offline gains from boot, if any
 * @property {() => void} tick  maturity growth tick (boot calls it on an interval; also runs after rush)
 * @property {() => void} visitGarden  clears withered (the garden screen calls it on mount)
 * @property {() => void} flush  persist immediately (boot calls it on visibilitychange/pagehide)
 */

/**
 * @param {import('../app/boot.js').Services} services
 * @returns {Actions}
 */
export function createActions(services) {
  const { data, events, store, backend, now, defaults, welcome } = services;
  const courses = createCourseCache(data);
  /** @type {import('../sim/td/match.js').Match | null} */
  let live = null;
  /** @type {MatchResult | null} */
  let lastResult = null;
  /** Starts per course, so replays differ but stay deterministic per course+attempt. */
  const attempts = new Map();
  let saveTimer = 0;

  const flush = () => {
    clearTimeout(saveTimer);
    if (persist(backend, store.get().save, now())) events.emit('save', {});
  };
  const persistSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 2000); };
  /** @param {Exclude<Result<any>, {ok: true}>['reason']} reason @returns {Result<void>} */
  const deny = (reason) => { events.emit('ui:deny', { reason }); return fail(reason); };
  /** Wallet deltas between two saves (only the currencies that changed).
   * @param {SaveData} a @param {SaveData} b @returns {[('seeds' | 'water'), number][]} */
  const delta = (a, b) => {
    /** @type {[('seeds' | 'water'), number][]} */
    const d = [];
    for (const k of /** @type {const} */ (['seeds', 'water'])) {
      const diff = b.wallet[k] - a.wallet[k];
      if (diff !== 0) d.push([k, diff]);
    }
    return d;
  };
  /** Commit a new save, announce currency changes, schedule the persist.
   * @param {SaveData} next @param {[('seeds' | 'water'), number][]} deltas */
  const commit = (next, deltas) => {
    store.update((s) => ({ ...s, save: next }));
    for (const [key, amount] of deltas) events.emit('currency', { key, amount, total: next.wallet[key] });
    persistSoon();
  };
  /** @param {string} id @returns {ResearchDef | undefined} */
  const findResearch = (id) => data.towers.flatMap((t) => data.researchFor(t.id)).find((r) => r.id === id);
  /** Run the sim action, commit on success, deny on failure. Callers expose Result<void> to the UI.
   * @param {Result<SaveData>} r @param {SaveData} before @param {() => void} [after] @returns {Result<void>} */
  const apply = (r, before, after) => {
    if (!r.ok) return deny(r.reason);
    commit(r.value, delta(before, r.value));
    if (after) after();
    return ok(undefined);
  };

  /** Flip due plots to mature; announce them and unlock the tower on a species' FIRST mature plant. */
  const growthTick = () => {
    const before = store.get().save;
    const { save: next, matured } = tickGrowth(before, now());
    if (!matured.length) return;
    /** @type {string[]} */
    const unlock = [];
    for (const i of matured) {
      const plantId = next.plots[i]?.plantId;
      if (!plantId) continue;
      events.emit('garden:mature', { plot: i, plantId });
      const towerId = data.plant(plantId).unlocksTower;
      if (!next.unlocked.towers.includes(towerId) && !unlock.includes(towerId)) unlock.push(towerId);
    }
    if (unlock.length) next.unlocked = { ...next.unlocked, towers: [...next.unlocked.towers, ...unlock] };
    commit(next, []);
    for (const towerId of unlock) events.emit('unlock:tower', { towerId });
  };

  // The sim emits match:end when a match finishes; record it into the save here: Seeds + course record +
  // milestone flags + bonus Seeds (recordMatch pays them; MatchResult.seeds INCLUDES the bonus per its typedef).
  events.on('match:end', () => {
    const result = live?.state.result;
    if (!result) return;
    const rec = recordMatch(data, store.get().save, {
      courseN: result.courseN, won: result.won, stars: result.stars, seeds: result.seeds, wavesCleared: result.wavesCleared,
    });
    result.bonusSeeds = rec.bonusSeeds;
    result.milestone = rec.milestone;
    result.seeds += rec.bonusSeeds;
    lastResult = result;
    commit(rec.save, [['seeds', result.seeds]]);
    if (rec.milestone) {
      events.emit('milestone', {
        course: rec.milestone.course, cosmetic: rec.milestone.cosmetic, blueprint: rec.milestone.blueprint, bonusSeeds: rec.bonusSeeds,
      });
    }
  });

  /** @type {Actions} */
  const actions = {
    plant(plot, plantId) {
      const before = store.get().save;
      return apply(simPlant(data, before, plot, plantId, now()), before, () => events.emit('garden:planted', { plot, plantId }));
    },
    rush(plot) {
      const before = store.get().save;
      return apply(simRush(data, before, plot, now()), before, () => {
        events.emit('garden:rush', { plot, water: delta(before, store.get().save).find(([k]) => k === 'water')?.[1] ?? 0 });
        growthTick();                                   // rush matures effectively immediately (garden.js contract)
      });
    },
    buyPlot() {
      const before = store.get().save;
      return apply(simBuyPlot(data, before), before);
    },
    upgradeBarrel() {
      const before = store.get().save;
      return apply(simBarrel(data, before), before);
    },
    buyCompost() {
      const before = store.get().save;
      return apply(simCompost(data, before), before);
    },
    buyTrack(researchId) {
      const r = findResearch(researchId);
      if (!r) return deny('invalid');
      const before = store.get().save;
      return apply(simBuyTrack(data, before, r), before);
    },
    build(buildingId) {
      const before = store.get().save;
      return apply(simBuild(data, before, buildingId), before, () => events.emit('garden:build', { id: buildingId }));
    },
    setSkin(towerId, skinId) {
      const before = store.get().save;
      if (!data.towers.some((t) => t.id === towerId)) return deny('invalid');
      if (skinId != null && !before.unlocked.cosmetics.includes(skinId)) return deny('locked');
      const skins = { ...before.skins };
      if (skinId == null) delete skins[towerId]; else skins[towerId] = skinId;
      commit({ ...before, skins }, []);
      return ok(undefined);
    },
    setLoadout(ids) {
      const before = store.get().save;
      if (ids.length > loadoutSlots(data, before)) return deny('loadout');
      if (new Set(ids).size !== ids.length) return deny('invalid');
      if (!ids.every((id) => before.unlocked.towers.includes(id))) return deny('locked');
      commit({ ...before, loadout: [...ids] }, []);
      return ok(undefined);
    },

    // --- match (the live Match lives in this closure; the sim owns all of its rules) ---
    startMatch(courseN) {
      const save = store.get().save;
      if (!Number.isInteger(courseN) || courseN < 1) return deny('invalid');
      // Course n unlocks when course n-1 has a star (IMPLEMENTATION_GUIDE); course 1 is always open.
      const prevOk = courseN === 1 || (save.courses[`course_${courseN - 1}`]?.stars ?? 0) > 0;
      if (!prevOk) return deny('locked');
      const attempt = (attempts.get(courseN) ?? 0) + 1;
      attempts.set(courseN, attempt);
      lastResult = null;
      live = createMatch({ data, events, rng: createRng(hashCourse(courseN) + (attempt - 1) * 7919) }, courses(courseN), save);
      return ok(undefined);
    },
    placeTower(towerId, tx, ty) {
      if (!live) return deny('invalid');
      const r = simPlace(live, towerId, tx, ty);
      if (!r.ok) return deny(r.reason);
      return ok(undefined);
    },
    upgradeTower(uid) {
      if (!live) return deny('invalid');
      const tower = live.state.towers.find((t) => t.uid === uid);
      if (!tower) return deny('invalid');
      const r = simUpgrade(live, tower);
      if (!r.ok) return deny(r.reason);
      return ok(undefined);
    },
    sellTower(uid) {
      if (!live) return deny('invalid');
      const tower = live.state.towers.find((t) => t.uid === uid);
      if (!tower) return deny('invalid');
      const r = simSell(live, tower);
      if (!r.ok) return deny(r.reason);
      return ok(undefined);
    },
    setTargetMode(uid, mode) {
      if (!live) return deny('invalid');
      const tower = live.state.towers.find((t) => t.uid === uid);
      if (!tower) return deny('invalid');
      simMode(live, tower, mode);
      return ok(undefined);
    },
    nextWave() {
      if (!live) return deny('invalid');
      if (!startNextWave(live)) return deny('invalid');
      return ok(undefined);
    },
    quitMatch() {
      if (!live || live.state.phase === 'over') return deny('invalid');
      quitMatch(live);                                   // sim finishes it -> match:end -> recorded above
      return ok(undefined);
    },
    stepMatch(dt) {
      if (live) simStepMatch(live, dt);
    },
    updateMatchHud(hud) {
      store.update((s) => (s.match === hud ? s : { ...s, match: hud }));
    },

    // --- settings and the save itself ---
    updateSettings(patch) {
      const before = store.get().save;
      commit({ ...before, settings: { ...before.settings, ...patch } }, []);
      return ok(undefined);
    },
    exportSave() {
      return exportCode(store.get().save);
    },
    importSave(code) {
      /** @type {SaveData} */
      let next;
      try {
        next = importCode(code, defaults);
      } catch {
        return deny('invalid');
      }
      live = null;                                       // an imported save cannot own the running match
      lastResult = null;
      commit(next, []);
      flush();                                           // a full-save swap persists at once
      return ok(undefined);
    },

    // --- extras the screens/boot need (not state changes of their own) ---
    liveMatch: () => live,
    lastResult: () => lastResult,
    welcome: () => welcome,
    tick: growthTick,
    visitGarden() {
      const before = store.get().save;
      if (!before.plots.some((p) => p.withered)) return;
      commit({ ...before, plots: before.plots.map((p) => (p.withered ? { ...p, withered: false } : p)) }, []);
    },
    flush,
  };
  return actions;
}