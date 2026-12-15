// Component: Bottom dock of seed-packet cards (pk-dock > pk-card with --c1/--c2 tower colours, pk-tw sprite, pk-key hotkey, pk-cost). States .poor (live, from the store), .sel, .locked. Must never cover the field (camera view excludes it).
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{towers: string[], onPick: (towerId: string) => void}} SeedPacketDockProps */

/**
 * TODO(ui/seedPacketDock)
 * @param {SeedPacketDockProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function seedPacketDock(props, deps) {
  return todo('ui/components/seedPacketDock');
}
