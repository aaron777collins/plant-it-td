// Component: Modal dialog (premium panel, focus trap, Esc closes, never window.alert/confirm).
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{title: string, body: Node, buttons: Array<{label: string, primary?: boolean, onPress: () => void}>}} ModalProps */

/**
 * TODO(ui/modal)
 * @param {ModalProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function modal(props, deps) {
  return todo('ui/components/modal');
}
