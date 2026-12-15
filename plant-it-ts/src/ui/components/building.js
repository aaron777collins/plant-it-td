// Component: Garden yard building (pk-g-bld). Locked = .ghost (faded) with icon_blueprint badge and "Course N" tag. Ambient critters (bees, birds) only when settings.gardenCritters; their sounds via audio.nearby. Pointer moving onto a flying bee critter plays audio.play('bee') once (muted by sfx.js when gardenCritters is off).
// Visual target: /mnt/project-files/assets/match-ui-mockup.html and garden-ui-mockup.html (copy their structure and classes).
// Follow the priceButton.js pattern: build DOM once, subscribe to the store for live values, release all in destroy().
import { todo } from '../../core/assert.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{id: string}} BuildingProps */

/**
 * TODO(ui/building)
 * @param {BuildingProps} props @param {UiDeps} deps
 * @returns {Component}
 */
export function building(props, deps) {
  return todo('ui/components/building');
}
