// Component: Garden tower upgrade track (Power / Reach / Special): track icon, level pips, live price; tap shows a detail card with the science line (strings.tracks).
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{towerId: string, researchId: string, onBuy: () => void}} TrackButtonProps */

/**
 * TODO(ui/trackButton)
 * @param {TrackButtonProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function trackButton(props, deps) {
  return todo('ui/components/trackButton');
}
