// Typed pub/sub bus. Sim emits facts; audio, particles, UI and the store listen.
// Rules:
//  - Event names and payloads are declared in src/types/events.js. Add new ones there first.
//  - Handlers must not throw into the emitter: errors are caught and reported so one bad listener can't break a match.
//  - Create one bus per game (createEventBus) and pass it in. No module-level singleton, so tests stay isolated.
/** @import { GameEvents, EventName } from '../types/events.js' */

/**
 * @typedef {object} EventBus
 * @property {<K extends EventName>(name: K, handler: (payload: GameEvents[K]) => void) => () => void} on
 *   Subscribe; returns an unsubscribe function. Always call it when the listener's owner is torn down.
 * @property {<K extends EventName>(name: K, payload: GameEvents[K]) => void} emit
 * @property {() => void} clear
 */

/**
 * @param {(err: unknown, name: string) => void} [onError]
 * @returns {EventBus}
 */
export function createEventBus(onError = (err, name) => console.error(`[events] ${name} handler failed`, err)) {
  /** @type {Map<string, Set<(payload: any) => void>>} */
  const handlers = new Map();
  return {
    on(name, handler) {
      let set = handlers.get(name);
      if (!set) handlers.set(name, (set = new Set()));
      set.add(handler);
      return () => { set.delete(handler); };
    },
    emit(name, payload) {
      const set = handlers.get(name);
      if (!set) return;
      for (const h of [...set]) {
        try { h(payload); } catch (err) { onError(err, name); }
      }
    },
    clear() { handlers.clear(); },
  };
}
