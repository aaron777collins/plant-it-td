// @vitest-environment happy-dom
// Tests for the match widgets (package 05b): waveRibbon, seedPacketDock, towerPanel. Light DOM smoke tests on
// top of the real GameData + a real store; the widgets' liveness comes from store.select subscriptions.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createStore } from '../src/core/store.js';
import { createGameData } from '../src/data/gameData.js';
import { waveRibbon } from '../src/ui/components/waveRibbon.js';
import { seedPacketDock } from '../src/ui/components/seedPacketDock.js';
import { towerPanel } from '../src/ui/components/towerPanel.js';
import { silentAudio } from '../src/audio/audio.js';
import balance from '../vendor/balance.json';
/** @import { AppState } from '../src/app/state.js' */
/** @import { MatchHud } from '../src/app/state.js' */
/** @import { UiDeps } from '../src/ui/deps.js' */

const data = createGameData(/** @type {any} */ (balance));

/** @type {(key: string) => string} */
const tKey = (key) => key;
/** @type {(n: number) => string} */
const fmt = (n) => String(n);

/**
 * @param {Partial<AppState>} state
 * @param {Partial<UiDeps['actions']>} [actions]
 * @returns {UiDeps}
 */
function makeDeps(state, actions = {}) {
  return /** @type {UiDeps} */ (/** @type {unknown} */ ({
    store: createStore(state),
    sprites: { dataUrl: () => null },
    t: tKey,
    format: fmt,
    data,
    actions,
    audio: silentAudio,
  }));
}

/**
 * @param {Partial<MatchHud>} [match]
 * @returns {MatchHud}
 */
function matchHud(match) {
  return {
    courseN: 1, phase: 'build', sunlight: 0, hearts: 3, waveIndex: 0, waveTotal: 10, betweenT: 0,
    selected: null, placing: null, lastHeart: false, ...match,
  };
}

/** @param {ParentNode | null} scope @param {string} sel @returns {HTMLElement | null} */
const q = (scope, sel) => /** @type {HTMLElement | null} */ (scope?.querySelector(sel));
/** @param {ParentNode | null} scope @param {string} sel @returns {HTMLButtonElement | null} */
const qb = (scope, sel) => /** @type {HTMLButtonElement | null} */ (scope?.querySelector(sel));

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('waveRibbon', () => {
  it('shows the wave text, the between-wave countdown and the bar, and updates live', () => {
    const deps = makeDeps({ match: matchHud({ phase: 'between', waveIndex: 3, betweenT: 4 }) });
    const r = waveRibbon({}, deps);
    document.body.append(r.el);
    expect(q(r.el, '.pk-ribbon')?.textContent).toBe('hud.wave');
    expect(q(r.el, '.pk-phase')?.textContent).toBe('4s');
    // bar = (waveIndex + countdown fraction)/total = (3 + 0.5)/10 = 35%
    expect(q(r.el, '.pk-wavebar i')?.style.width).toBe('35%');
    deps.store.update((/** @type {any} */ s) => ({ ...s, match: { ...s.match, betweenT: 2 } }));
    expect(q(r.el, '.pk-phase')?.textContent).toBe('2s');
    r.destroy();
    expect(r.el.isConnected).toBe(false);
  });

  it('stays empty when no match is published, and warns on the boss wave', () => {
    const deps = makeDeps({});
    const r = waveRibbon({}, deps);
    document.body.append(r.el);
    expect(q(r.el, '.pk-ribbon')?.textContent).toBe('');
    expect(q(r.el, '.pk-phase')?.hidden).toBe(true);
    deps.store.update((/** @type {any} */ s) => ({
      ...s, match: matchHud({ phase: 'between', waveIndex: data.raw.courses.bossWave - 1, betweenT: 8 }),
    }));
    expect(q(r.el, '.pk-ribbon')?.classList.contains('boss')).toBe(true);
    expect(q(r.el, '.pk-ribbon-ico')?.hidden).toBe(false);
    r.destroy();
  });
});

describe('seedPacketDock', () => {
  /** @param {Partial<AppState>} [state] @returns {Partial<AppState>} */
  const dockState = (state = {}) => /** @type {Partial<AppState>} */ ({
    save: { wallet: { seeds: 0, water: 0 }, unlocked: { towers: ['thornling'], cosmetics: [], blueprints: [], flags: [] } },
    match: matchHud({ sunlight: 0, placing: 'thornling' }),
    ...state,
  });

  it('renders one packet per tower with hotkeys, prices, and live poor/sel/locked states', () => {
    const onPick = vi.fn();
    const deps = makeDeps(dockState());
    const d = seedPacketDock({ towers: ['thornling', 'frostmint'], onPick }, deps);
    document.body.append(d.el);
    const cards = d.el.querySelectorAll('.pk-card');
    expect(cards).toHaveLength(2);
    expect(cards[0]?.classList.contains('sel')).toBe(true);        // MatchHud.placing
    expect(cards[0]?.classList.contains('poor')).toBe(true);       // 0 sunlight < 60
    expect(cards[0]?.querySelector('.pk-key')?.textContent).toBe('1');
    expect(cards[0]?.querySelector('.pk-cost')?.textContent).toBe('60');
    // frostmint is not unlocked yet: locked, disabled, no price, lock message in the title
    expect(cards[1]?.classList.contains('locked')).toBe(true);
    expect(qb(d.el, '.pk-card:nth-child(2)')?.disabled).toBe(true);
    expect(cards[1]?.getAttribute('title')).toBe('tower.locked');
    qb(d.el, '.pk-card')?.click();
    expect(onPick).toHaveBeenCalledWith('thornling');
    d.destroy();
  });

  it('unlocks and lights up live from the store', () => {
    const deps = makeDeps(dockState());
    const d = seedPacketDock({ towers: ['frostmint'], onPick: () => {} }, deps);
    document.body.append(d.el);
    const card = qb(d.el, '.pk-card');
    expect(card?.disabled).toBe(true);
    deps.store.update((/** @type {any} */ s) => ({
      ...s,
      save: { ...s.save, unlocked: { ...s.save.unlocked, towers: [...s.save.unlocked.towers, 'frostmint'] } },
      match: { ...s.match, sunlight: 200 },
    }));
    expect(card?.disabled).toBe(false);
    expect(card?.classList.contains('locked')).toBe(false);
    expect(card?.classList.contains('poor')).toBe(false);
    expect(card?.querySelector('.pk-cost')?.textContent).toBe('90');
    d.destroy();
  });
});

describe('towerPanel', () => {
  /**
   * @param {object | null} [selected]  undefined = the default tier-1 thornling selection, null = nothing selected
   * @returns {Partial<AppState>}
   */
  const panelState = (selected) => /** @type {Partial<AppState>} */ ({
    save: { wallet: { seeds: 0, water: 0 } },
    match: matchHud({ sunlight: 500, selected: selected === undefined ? /** @type {any} */ ({
      uid: 1, id: 'thornling', tier: 1, mode: 'first', kills: 5, upgradeCost: 48, sellValue: 42,
      stats: { damage: 9, fireRate: 1, range: 3 }, next: { damage: 12.6, fireRate: 1, range: 3.5 },
    }) : selected }),
  });

  it('stays hidden until a tower is selected, then shows name, pips, stats and prices', () => {
    const deps = makeDeps(panelState(null));
    const p = towerPanel({ onClose: () => {} }, deps);
    document.body.append(p.el);
    expect(p.el.hidden).toBe(true);
    deps.store.update((/** @type {any} */ s) => ({
      ...s,
      match: { ...s.match, selected: {
        uid: 1, id: 'thornling', tier: 2, mode: 'first', kills: 5, upgradeCost: 84, sellValue: 92,
        stats: { damage: 12.6, fireRate: 1, range: 3.5 }, next: null,
      } },
    }));
    expect(p.el.hidden).toBe(false);
    expect(q(p.el, '.pk-title')?.textContent).toBe('towers.thornling.name');
    expect(p.el.querySelectorAll('.pk-tiers b.on')).toHaveLength(2);
    expect(p.el.querySelectorAll('.pk-stat')).toHaveLength(3);
    expect(q(p.el, '.pk-price-amount')?.textContent).toBe('84');
    expect(q(p.el, '.pk-kills')?.textContent).toBe('5');
    expect(q(p.el, '.pk-sell')?.textContent).toContain('tower.sell');
    p.destroy();
  });

  it('upgrades, sells and retargets through deps.actions with the selected uid', () => {
    const actions = { upgradeTower: vi.fn(), sellTower: vi.fn(), setTargetMode: vi.fn() };
    const deps = makeDeps(panelState(), actions);
    const p = towerPanel({ onClose: () => {} }, deps);
    document.body.append(p.el);
    qb(p.el, '.pk-up')?.click();
    expect(actions.upgradeTower).toHaveBeenCalledWith(1);
    qb(p.el, '.pk-sell')?.click();
    expect(actions.sellTower).toHaveBeenCalledWith(1);
    const segButtons = p.el.querySelectorAll('.pk-seg button');
    (/** @type {HTMLButtonElement} */ (segButtons[1]))?.click();
    expect(actions.setTargetMode).toHaveBeenCalledWith(1, 'last');
    p.destroy();
  });

  it('honours the onUpgrade override and the fully-grown state', () => {
    const actions = { upgradeTower: vi.fn() };
    const deps = makeDeps(panelState(), actions);
    const onUpgrade = vi.fn();
    const p = towerPanel({ onUpgrade, onClose: () => {} }, deps);
    document.body.append(p.el);
    qb(p.el, '.pk-up')?.click();
    expect(onUpgrade).toHaveBeenCalledTimes(1);
    expect(actions.upgradeTower).not.toHaveBeenCalled();
    // fully grown: no price, disabled, "Fully grown" label
    deps.store.update((/** @type {any} */ s) => ({
      ...s,
      match: { ...s.match, selected: { ...s.match.selected, tier: 3, upgradeCost: null, next: null } },
    }));
    const up = qb(p.el, '.pk-up');
    expect(up?.disabled).toBe(true);
    expect(q(up, '.pk-price')?.hidden).toBe(true);
    expect(q(up, '.pk-upname')?.textContent).toBe('tower.maxLevel');
    p.destroy();
  });
});