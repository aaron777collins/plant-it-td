// Component: Transient message stack (bottom centre); used for deny reasons and unlocks.
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {Record<string, never>} ToastProps */

/**
 * TODO(ui/toast)
 * @param {ToastProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function toast(props, deps) {
  return todo('ui/components/toast');
}
