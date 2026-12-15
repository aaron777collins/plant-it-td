// Component: Selected-tower panel (pk-panel): pk-head in tower colours with pk-medal portrait, pk-title, pk-role, pk-tiers leaf pips; pk-body stat meters (pk-stat: i = current, em = next-tier gain, pk-val + small delta); pk-up upgrade button (priceButton pattern: live affordability); pk-lbl Target + pk-seg segmented control; pk-foot pk-kills + pk-sell "Dig up +N". Bottom sheet on phones.
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{onUpgrade: () => void, onSell: () => void, onMode: (mode: import('../../types/world.js').TargetMode) => void, onClose: () => void}} TowerPanelProps */

/**
 * TODO(ui/towerPanel)
 * @param {TowerPanelProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function towerPanel(props, deps) {
  return todo('ui/components/towerPanel');
}
