// Player-facing text from strings.json (art thread). Every visible string goes through t(); no literals in UI code.
/** @import { StringTable } from '../types/content.js' */

/**
 * @typedef {(key: string, params?: Record<string, string | number>) => string} Translate
 *   Missing keys return the key itself wrapped in ⟦⟧ in dev so they are easy to spot, and are logged once.
 */

/**
 * @param {StringTable} table
 * @param {{dev?: boolean}} [opts]
 * @returns {Translate}
 */
export function createStrings(table, { dev = false } = {}) {
  /** @type {Set<string>} */
  const warned = new Set();
  return (key, params) => {
    const raw = key.split('.').reduce((/** @type {any} */ node, part) => (node == null ? undefined : node[part]), table);
    if (typeof raw !== 'string') {
      if (!warned.has(key)) { warned.add(key); console.warn(`[strings] missing "${key}"`); }
      return dev ? `⟦${key}⟧` : key;
    }
    return params ? raw.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m)) : raw;
  };
}
