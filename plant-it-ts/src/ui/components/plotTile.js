// Component: Garden bed (garden-ui-mockup): plot_<towerId>_<stage> sprite at 150 px on soil, pk-g-tag pill under it (name + conic progress ring + time left, or green "Ready" tag), weeds when locked with pk-g-buy "Clear · N" (priceButton). Tap opens the pk-g-pop popover (progress bar + blue "Finish now" with watering can + Water cost).
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{index: number, onTap: (index: number) => void}} PlotTileProps */

/**
 * TODO(ui/plotTile)
 * @param {PlotTileProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function plotTile(props, deps) {
  return todo('ui/components/plotTile');
}
