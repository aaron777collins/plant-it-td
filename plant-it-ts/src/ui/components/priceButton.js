// Reference component: a button with a price that stays correct live. Copy this pattern for every priced control
// (tower upgrade, seed packets, plots, barrel, compost, tracks, Finish now). Fixes the prototype bug where the button
// only noticed you could afford it after the panel was rebuilt.
import { el, Disposer } from '../dom.js';
import { have } from '../../app/state.js';
/** @import { Store } from '../../core/store.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { Component } from '../dom.js' */
/** @import { SpriteCache } from '../../render/spriteCache.js' */

/**
 * @typedef {object} PriceButtonProps
 * @property {string} label
 * @property {'seeds' | 'water' | 'sunlight'} currency
 * @property {(s: AppState) => number | null} cost  null = maxed / unavailable (hides the price, disables)
 * @property {() => void} onBuy
 * @property {string} [className]
 */

/**
 * @param {PriceButtonProps} props
 * @param {{store: Store<AppState>, sprites: SpriteCache, format: (n: number) => string}} deps
 * @returns {Component}
 */
export function priceButton(props, deps) {
  const bag = new Disposer();
  const amount = el('span', { class: 'pk-price-amount' });
  const price = el('span', { class: 'pk-price' }, el('img', { class: 'pk-price-ico', alt: '', src: deps.sprites.dataUrl(`icon_${props.currency === 'seeds' ? 'seed' : props.currency}`) }), amount);
  const button = el('button', { class: `pk-btn ${props.className ?? ''}`, type: 'button', onclick: () => props.onBuy() }, el('span', { class: 'pk-btn-label' }, props.label), price);
  bag.add(deps.store.select(
    (s) => { const c = props.cost(s); return c == null ? 'max' : `${c}|${have(s, props.currency) >= c}`; },
    () => {
      const s = deps.store.get(), c = props.cost(s);
      button.disabled = c == null;
      price.hidden = c == null;
      if (c != null) amount.textContent = deps.format(c);
      button.classList.toggle('is-poor', c != null && have(s, props.currency) < c);
    },
  ));
  return { el: button, destroy() { bag.dispose(); button.remove(); } };
}
