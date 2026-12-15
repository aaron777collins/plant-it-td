// Component: Segmented control (pk-seg): one active option, keyboard accessible (arrow keys), plays toggle sound.
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{options: Array<{id: string, label: string}>, value: () => string, onChange: (id: string) => void}} SegmentedProps */

/**
 * TODO(ui/segmented)
 * @param {SegmentedProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function segmented(props, deps) {
  return todo('ui/components/segmented');
}
