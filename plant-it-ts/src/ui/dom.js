// Tiny typed DOM helpers and the component contract. No framework: components are plain objects that own one root
// element and every subscription they make, and release them all in destroy().
//
// Component rules:
//  - A component is created by a function `xxx(props, deps) -> Component`. It builds its DOM once.
//  - Dynamic values come from store.select(...) subscriptions, never from re-building the whole component.
//  - destroy() removes listeners/subscriptions (collect them with a Disposer) and the root element.
//  - Visible text only through t(); colours only through CSS tokens (styles/tokens.css).

/**
 * @typedef {object} Component
 * @property {HTMLElement} el
 * @property {() => void} destroy
 */

/**
 * @typedef {Record<string, string | number | boolean | null | undefined | EventListener | Partial<CSSStyleDeclaration>>} Props
 *   `class`, `style` (object), `on<event>` handlers, `data-*`/aria attributes; null/false/undefined are skipped.
 */

/** @typedef {Node | string | number | null | undefined | false} Child */

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {Props} [props]
 * @param {...(Child | Child[])} children
 * @returns {HTMLElementTagNameMap[K]}
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), /** @type {EventListener} */ (v));
    else if (k === 'class') node.className = String(v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c != null && c !== false) node.append(typeof c === 'number' ? String(c) : c);
  return node;
}

/** Collects cleanup functions; call dispose() once. */
export class Disposer {
  /** @type {Array<() => void>} */
  #fns = [];
  /** @param {() => void} fn */
  add(fn) { this.#fns.push(fn); return fn; }
  dispose() { for (const fn of this.#fns.splice(0).reverse()) fn(); }
}
