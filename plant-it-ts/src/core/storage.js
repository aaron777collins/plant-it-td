// Save system: one versioned JSON blob in browser storage, plus export/import as a text code or file so players can
// move a save between browsers (Aaron). Pure functions + an injected backend, so it is fully testable in Node.
//
// Rules:
//  - Bump SAVE_VERSION for every shape change and add a step to MIGRATIONS (oldVersion -> next). Never edit a past step.
//  - load() never throws: a corrupt save is kept under `${key}.corrupt` and a fresh save is returned.
//  - Defaults for new fields come from freshSave(); fillDefaults() deep-merges so older saves gain new keys.
/** @import { SaveData } from '../types/save.js' */

export const SAVE_KEY = 'plant-it-td.save';
export const SAVE_VERSION = 1;

/**
 * @typedef {object} StorageBackend  localStorage in the browser, a Map in tests.
 * @property {(key: string) => string | null} getItem
 * @property {(key: string, value: string) => void} setItem
 * @property {(key: string) => void} removeItem
 */

/**
 * A brand new save. Starting plots/loadout come from balance via the caller (garden owns those rules).
 * @param {{startPlots: number, starterTowers: string[], now: number}} init
 * @returns {SaveData}
 */
export function freshSave({ startPlots, starterTowers, now }) {
  return {
    version: SAVE_VERSION,
    savedAt: now,
    wallet: { seeds: 0, water: 0 },
    plots: Array.from({ length: startPlots }, () => ({ plantId: null, plantedAt: 0, growSeconds: 0, mature: false, withered: false })),
    barrelLevel: 1,
    compostLevel: 0,
    levels: {},
    tracks: {},
    overgrowth: {},
    courses: {},
    loadout: [...starterTowers],
    unlocked: { towers: [...starterTowers], cosmetics: [], blueprints: [], flags: [] },
    buildings: [],
    skins: {},
    settings: { music: 0.4, sfx: 0.8, ambient: 0.7, ambientMute: [], nearbySounds: true, gardenCritters: true, speedDefault: 1, reducedMotion: false, screenShake: true },
    flags: { tutorialDone: false, seenTips: [] },
  };
}

/**
 * Ordered migrations. MIGRATIONS[v] upgrades a version-v save to v+1.
 * @type {Record<number, (s: any) => any>}
 */
const MIGRATIONS = {
  // 1: (s) => ({ ...s, version: 2, newField: default }),
};

/**
 * @param {any} raw     parsed JSON of any version
 * @param {SaveData} defaults  freshSave() for missing keys
 * @returns {SaveData}
 */
export function migrate(raw, defaults) {
  if (!raw || typeof raw !== 'object') throw new Error('save is not an object');
  let s = raw;
  let v = typeof s.version === 'number' ? s.version : 1;
  if (v > SAVE_VERSION) throw new Error(`save version ${v} is newer than this game (${SAVE_VERSION})`);
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new Error(`no migration from save version ${v}`);
    s = step(s);
    v++;
  }
  return fillDefaults(s, defaults);
}

/**
 * Deep-fills missing keys from defaults (objects only; arrays and values are taken from the save as is).
 * @template T
 * @param {any} value
 * @param {T} defaults
 * @returns {T}
 */
export function fillDefaults(value, defaults) {
  if (!isPlainObject(defaults)) return value === undefined ? defaults : value;
  if (!isPlainObject(value)) return defaults;
  /** @type {Record<string, unknown>} */
  const out = { ...value };
  for (const [k, d] of Object.entries(/** @type {Record<string, unknown>} */ (defaults))) out[k] = fillDefaults(value[k], d);
  return /** @type {T} */ (out);
}

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isPlainObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * @param {StorageBackend} backend
 * @param {SaveData} defaults
 * @returns {{save: SaveData, recovered: boolean}}  recovered = a corrupt save was set aside
 */
export function load(backend, defaults) {
  const txt = backend.getItem(SAVE_KEY);
  if (!txt) return { save: defaults, recovered: false };
  try {
    return { save: migrate(JSON.parse(txt), defaults), recovered: false };
  } catch (err) {
    console.warn('[storage] corrupt save, starting fresh', err);
    try { backend.setItem(SAVE_KEY + '.corrupt', txt); } catch { /* storage full: nothing more we can do */ }
    return { save: defaults, recovered: true };
  }
}

/**
 * @param {StorageBackend} backend
 * @param {SaveData} save
 * @param {number} now
 * @returns {boolean} false if the browser refused (private mode, quota)
 */
export function persist(backend, save, now) {
  try {
    backend.setItem(SAVE_KEY, JSON.stringify({ ...save, savedAt: now }));
    return true;
  } catch (err) {
    console.warn('[storage] save failed', err);
    return false;
  }
}

/** Export as a copy-paste code (UTF-8 safe base64). @param {SaveData} save */
export function exportCode(save) {
  const bytes = new TextEncoder().encode(JSON.stringify(save));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/**
 * Accepts a code from exportCode() or the raw JSON of an exported file. Throws a readable Error on bad input.
 * @param {string} text
 * @param {SaveData} defaults
 * @returns {SaveData}
 */
export function importCode(text, defaults) {
  const t = text.trim();
  let json;
  try {
    json = t.startsWith('{') ? t : new TextDecoder().decode(Uint8Array.from(atob(t), (c) => c.charCodeAt(0)));
    return migrate(JSON.parse(json), defaults);
  } catch (err) {
    throw new Error('That save code could not be read. Check that it was copied completely.', { cause: err });
  }
}
