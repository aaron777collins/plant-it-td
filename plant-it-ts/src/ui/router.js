// Screen router. One screen at a time; switching destroys the old one completely (no leaked listeners).

/** @typedef {'title' | 'garden' | 'mapSelect' | 'match' | 'results' | 'settings'} ScreenName */

/**
 * @typedef {object} Screen
 * @property {(root: HTMLElement, params: Record<string, unknown>) => void} mount
 * @property {(alpha: number, frameDt: number) => void} [frame]  per animation frame (canvas screens)
 * @property {(dt: number) => void} [step]                        per fixed sim step (match)
 * @property {() => void} destroy
 */

/**
 * @typedef {object} Router
 * @property {(name: ScreenName, params?: Record<string, unknown>) => void} go
 * @property {() => Screen | null} current
 * @property {() => ScreenName | null} currentName
 */

/**
 * @param {HTMLElement} root
 * @param {Record<ScreenName, () => Screen>} factories  lazily create screens so each gets fresh state
 * @param {(name: ScreenName) => void} onChange          e.g. store.update + screen event + music
 * @returns {Router}
 */
export function createRouter(root, factories, onChange) {
  /** @type {Screen | null} */
  let screen = null;
  /** @type {ScreenName | null} */
  let name = null;
  return {
    go(next, params = {}) {
      screen?.destroy();
      root.replaceChildren();
      document.body.dataset.screen = next;
      screen = factories[next]();
      name = next;
      screen.mount(root, params);
      onChange(next);
    },
    current: () => screen,
    currentName: () => name,
  };
}

