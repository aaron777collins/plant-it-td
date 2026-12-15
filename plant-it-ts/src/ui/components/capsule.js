// Component: Currency/lives capsule (pk-cap, .hearts variant). Tweens the number when it changes; pulses red at last heart.
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{icon: string, value: (s: AppState) => number, variant?: 'hearts' | 'sun' | 'seeds' | 'water'}} CapsuleProps */

/**
 * TODO(ui/capsule)
 * @param {CapsuleProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function capsule(props, deps) {
  return todo('ui/components/capsule');
}
