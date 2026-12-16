// MatchHud publishing: the match screen reads the live Match (outside the store) and publishes the few fields the
// DOM widgets need once per frame (actions.updateMatchHud). The tower panel's numbers are re-derived here from the
// Match + GameData — the sim owns the rules (towers.statsFor, economy.upgradeCost/sellValue) but the UI layer may
// not import it, so the three displayed fields are mirrored below (tier multipliers on the permanent base stats).
/** @import { Match } from '../../../sim/td/match.js' */
/** @import { MatchState, TowerStats } from '../../../types/world.js' */
/** @import { MatchHud, SelectedTowerHud } from '../../../app/state.js' */
/** @import { GameData } from '../../../data/gameData.js' */

/**
 * Progress through the running wave (0..1), or undefined when no wave runs: spawned pests over the wave's total
 * (WaveGroupRuntime.spawned/count); a fully spawned wave counts as done (the clearing phase finishes it).
 * @param {MatchState} st
 * @returns {number | undefined}
 */
export function waveProgress(st) {
  const wave = st.wave;
  if (!wave) return undefined;
  if (wave.spawnedAll) return 1;
  let total = 0;
  let spawned = 0;
  for (const g of wave.groups) { total += g.count; spawned += g.spawned; }
  return total > 0 ? spawned / total : 0;
}

/**
 * The permanent base stats x the tier multipliers, for the three fields the panel shows (mirrors
 * sim/td/towers.statsFor: damageMult last-wins on the base, rangeAdd cumulative, fireRateMult multiplicative;
 * tier-3 perks never touch damage/fireRate/range).
 * @param {TowerStats} base @param {import('../../../types/balance.js').TierDef[]} tiers @param {number} tier
 * @returns {{damage: number, fireRate: number, range: number}}
 */
function statsAt(base, tiers, tier) {
  const s = { damage: base.damage, fireRate: base.fireRate, range: base.range };
  let damageMult = 1;
  for (let i = 0; i < tier - 1 && i < tiers.length; i++) {
    const tr = tiers[i];
    if (!tr) break;
    if (tr.damageMult) damageMult = tr.damageMult;
    if (tr.rangeAdd) s.range += tr.rangeAdd;
    if (tr.fireRateMult) s.fireRate *= tr.fireRateMult;
  }
  s.damage *= damageMult;
  return s;
}

/**
 * The selected tower's panel data, or null when nothing (or no longer something) is selected. upgradeCost mirrors
 * economy.upgradeCost (tiers[tier-1].cost), sellValue mirrors economy.sellValue (spent x sellRefund, floored).
 * @param {Match} live @param {GameData} data @param {number | null} uid
 * @returns {SelectedTowerHud | null}
 */
export function selectedTowerHud(live, data, uid) {
  const tower = uid == null ? undefined : live.state.towers.find((t) => t.uid === uid);
  if (!tower) return null;
  const def = data.tower(tower.id);
  const stats = { damage: tower.stats.damage, fireRate: tower.stats.fireRate, range: tower.stats.range };
  const upgradeCost = def.tiers[tower.tier - 1]?.cost ?? null;
  const baseStats = live.towerStats[tower.id];
  const next = upgradeCost == null || !baseStats ? null : statsAt(baseStats, def.tiers, tower.tier + 1);
  return {
    uid: tower.uid,
    id: tower.id,
    tier: tower.tier,
    mode: tower.mode,
    kills: tower.kills,
    upgradeCost,
    sellValue: Math.floor(tower.spent * data.raw.economy.sellRefund),
    stats,
    next,
  };
}

/**
 * One MatchHud snapshot of the live match + the screen's UI state.
 * @param {Match} live @param {GameData} data
 * @param {{selectedUid: number | null, placing: string | null, speed: 1 | 2 | 3, paused: boolean}} ui
 * @returns {MatchHud}
 */
export function buildMatchHud(live, data, ui) {
  const st = live.state;
  return {
    courseN: st.courseN,
    phase: st.phase,
    sunlight: st.sunlight,
    hearts: st.hearts,
    waveIndex: st.waveIndex,
    waveTotal: live.course.waves.length,
    betweenT: st.betweenT,
    waveProgress: waveProgress(st),
    selected: selectedTowerHud(live, data, ui.selectedUid),
    placing: ui.placing,
    lastHeart: st.lastHeart,
    speed: ui.speed,
    paused: ui.paused,
  };
}