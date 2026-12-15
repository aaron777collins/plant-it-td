// Component: Round gold button (pk-round: pause, menu, speed 1x/2x/3x) and green pill (pk-go: Start / Send early +N).
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{kind: 'round' | 'go', icon?: string, label?: (s: AppState) => string, onPress: () => void}} RoundButtonProps */

/**
 * TODO(ui/roundButton)
 * @param {RoundButtonProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function roundButton(props, deps) {
  return todo('ui/components/roundButton');
}
