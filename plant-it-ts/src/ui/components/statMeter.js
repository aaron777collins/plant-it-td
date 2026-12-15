// Component: One stat row in the tower panel: icon, label, meter with current fill + striped next-tier gain, value + delta.
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{icon: string, label: string, value: number, next: number | null, max: number, format: (n: number) => string}} StatMeterProps */

/**
 * TODO(ui/statMeter)
 * @param {StatMeterProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function statMeter(props, deps) {
  return todo('ui/components/statMeter');
}
