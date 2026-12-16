// Component: round gold button (pk-round: pause, menu, speed 1x/2x/3x) and green pill (pk-go: Start / Send early).
// Press animation comes from the kit CSS (:active rules). No sound here on purpose: in this codebase audio is wired
// centrally by audio/bindAudio (event -> sound map), and the reference component (priceButton) plays nothing itself.
// A text-only round button is the speed variant (the mockup's pause/menu use icons, the speed button shows "2x").
import '../../styles/components/roundButton.css';
import { el, Disposer } from '../dom.js';
/** @import { Component } from '../dom.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{kind: 'round' | 'go', icon?: string, label?: (s: AppState) => string, onPress: () => void}} RoundButtonProps */

/**
 * @param {RoundButtonProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function roundButton(props, deps) {
  if (props.kind === 'go' && !props.label) throw new Error('roundButton: kind "go" needs a label');
  if (props.kind === 'round' && !props.icon && !props.label) throw new Error('roundButton: kind "round" needs an icon or a label');
  const bag = new Disposer();
  const labelEl = el('span', { class: 'pk-round-label' });
  const button = el('button', {
    class: props.kind === 'round' ? 'pk-round' : 'pk-go',
    type: 'button',
    onclick: () => props.onPress(),
  });
  if (props.kind === 'round' && props.icon) button.append(el('img', { class: 'pk-round-ico', alt: '', src: deps.sprites.dataUrl(props.icon) }));
  if (props.label) {
    if (props.kind === 'round') button.classList.add('speed');
    button.append(labelEl);
    bag.add(deps.store.select(props.label, (v) => { labelEl.textContent = v; }));
  }
  return { el: button, destroy() { bag.dispose(); button.remove(); } };
}