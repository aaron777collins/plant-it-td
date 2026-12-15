// Minimal reactive store. The UI never computes derived state once at build time; it subscribes to a selector
// and re-renders that one piece when the selected value changes. This is what makes priced buttons light up the
// moment the player can afford them (a real bug in the prototype).
//
// Rules:
//  - State is replaced, never mutated in place: update(fn) receives the old state and returns the new one.
//    (The match sim mutates its own MatchState for speed; the match screen publishes a snapshot of the few
//     fields the UI needs once per frame via store.update.)
//  - Selectors must be cheap and pure. Comparison is Object.is unless an `equals` is given.
//  - Every subscribe returns an unsubscribe. Components call it in their destroy().

/**
 * @template S
 * @typedef {object} Store
 * @property {() => S} get
 * @property {(fn: (s: S) => S) => void} update
 * @property {<T>(selector: (s: S) => T, listener: (value: T, prev: T) => void, opts?: {equals?: (a: T, b: T) => boolean, immediate?: boolean}) => () => void} select
 */

/**
 * @template S
 * @param {S} initial
 * @returns {Store<S>}
 */
export function createStore(initial) {
  let state = initial;
  /** @type {Set<(s: S) => void>} */
  const subs = new Set();
  return {
    get: () => state,
    update(fn) {
      const next = fn(state);
      if (Object.is(next, state)) return;
      state = next;
      for (const s of [...subs]) s(state);
    },
    select(selector, listener, opts = {}) {
      const equals = opts.equals ?? Object.is;
      let prev = selector(state);
      if (opts.immediate !== false) listener(prev, prev);
      /** @param {S} s */
      const sub = (s) => {
        const v = selector(s);
        if (!equals(v, prev)) { const p = prev; prev = v; listener(v, p); }
      };
      subs.add(sub);
      return () => { subs.delete(sub); };
    },
  };
}
