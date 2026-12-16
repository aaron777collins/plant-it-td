// Shared deny feedback: actions emit 'ui:deny' with a reason (audio plays the deny sound centrally); the screens
// with a toast component turn the reason into a message here. Keys are the closest existing strings — the package
// report lists the reasons that have no suitable key (they stay silent beyond the deny sound).
/** @import { UiDeps } from './deps.js' */
/** @import { Component } from './dom.js' */
/** @import { GameEvents } from '../types/events.js' */

/**
 * Toast key for a deny reason, or null when strings.json has no suitable message.
 * @param {GameEvents['ui:deny']['reason']} reason
 * @returns {string | null}
 */
export function denyToastKey(reason) {
  switch (reason) {
    case 'sunlight': return 'hud.notEnoughSunlight';
    case 'tile': return 'hud.cantPlaceHere';
    // No dedicated loadout string: an unlocked tower that is not in the match loadout is the closest case.
    case 'loadout': return 'tower.locked';
    case 'locked': return 'tower.locked';
    case 'max': return 'tower.maxLevel';
    default: return null;   // seeds / water / invalid: no suitable key
  }
}

/**
 * Wire a toast stack to 'ui:deny' (subscribe once per screen; the returned function unsubscribes).
 * @param {Component & {show: (text: string, ms?: number) => void}} toastC
 * @param {UiDeps} deps
 * @returns {() => void}
 */
export function bindDenyToasts(toastC, deps) {
  return deps.events.on('ui:deny', ({ reason }) => {
    const key = denyToastKey(reason);
    if (key) toastC.show(deps.t(key));
  });
}