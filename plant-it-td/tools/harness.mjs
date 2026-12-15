// Loads the game's non-DOM modules into Node so tests and balance sims can run the real simulation code.
// Usage: import { loadGame } from './harness.mjs'; const PIT = loadGame();
// Only files in SIM_FILES are loaded (no renderer/ui/audio). Keep simulation code DOM-free so this keeps working.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIM_FILES = (s) => !/\/(render|ui|audio)\//.test(s) && !s.endsWith('main.js') && !s.endsWith('input.js');

export function loadGame({ now = Date.now() } = {}) {
  const store = new Map();
  const sandbox = {
    console, Math, JSON, Date, setTimeout, clearTimeout,
    location: { search: '' },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    escape, unescape, encodeURIComponent, decodeURIComponent,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'build.manifest.json'), 'utf8'));
  vm.runInContext(`window.PIT = {}; PIT.BALANCE_JSON = ${fs.readFileSync(path.join(ROOT, 'assets/balance.json'), 'utf8')};
    PIT.STRINGS = {}; PIT.ASSETS = { svg: {}, img: {} };`, sandbox);
  for (const f of manifest.scripts.filter(SIM_FILES)) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
  const PIT = sandbox.PIT;
  PIT.ui.toast = () => {};
  PIT.state = PIT.storage.fresh();
  return PIT;
}

/** Run a match to completion headlessly. `brain(m, PIT)` is called every sim step to place/upgrade towers. */
export function runMatch(PIT, stageId, brain, { maxSeconds = 1800, callEarly = true, loadout } = {}) {
  // Loadout is capped at PIT.progression.loadoutSlots() by match.start, exactly like the real game.
  // Bots should pass the towers they intend to use (brain.loadout), otherwise the first N towers are taken.
  const m = PIT.td.match.start(stageId, { loadout: loadout || brain?.loadout || PIT.B.towers.map((t) => t.id) });
  PIT.td.waves.callEarly(m);   // start wave 1
  const dt = PIT.loop.DT;
  while (m.phase !== 'over' && m.t < maxSeconds) {
    brain?.(m, PIT);
    PIT.td.match.update(dt);
    if (callEarly && m.phase === 'between') PIT.td.waves.callEarly(m);   // optional: skip the countdown
  }
  return m;
}
