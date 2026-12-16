// Component: modal dialog (premium panel, never window.alert/confirm). The caller appends `el` (the overlay) to
// the DOM; focus moves to the primary button on open (next animation frame, i.e. once the element is mounted),
// Escape or a backdrop click closes, and focus returns to whatever was focused before. Tab is trapped inside the
// dialog while it is open. The kit's pk-panel gives the premium card look; theme.css supplies the overlay tint and
// the pit-pop opening animation.
import '../../styles/components/modal.css';
import { el, Disposer } from '../dom.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{title: string, body: Node, buttons: Array<{label: string, primary?: boolean, onPress?: () => void}>}} ModalProps */

/**
 * @param {ModalProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function modal(props, deps) {
  const bag = new Disposer();
  /** Focus target to restore when the dialog closes. */
  const opener = document.activeElement;
  let closed = false;

  const buttons = props.buttons.map((b) => el('button', {
    class: `pk-btn${b.primary ? ' primary' : ''}`,
    type: 'button',
    onclick: () => { b.onPress?.(); close(); },
  }, b.label));
  const box = el('div', { class: 'pk-panel pk-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': props.title },
    el('h2', { class: 'pk-modal-title' }, props.title),
    props.body,
    el('div', { class: 'pk-modal-btns' }, ...buttons));
  const overlay = el('div', { class: 'modal-overlay pk-modal-overlay' }, box);

  function close() {
    if (closed) return;
    closed = true;
    bag.dispose();   // drops the document keydown listener; the overlay click listener goes with the overlay
    overlay.remove();
    if (opener instanceof HTMLElement && document.contains(opener)) opener.focus();
  }

  /** @param {MouseEvent} e */
  const onBackdrop = (e) => { if (e.target === overlay) close(); };
  /** @param {KeyboardEvent} e */
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab' || buttons.length === 0) return;
    // Focus trap: wrap Tab/Shift+Tab between the first and last button.
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  };
  overlay.addEventListener('click', onBackdrop);
  document.addEventListener('keydown', onKey);
  bag.add(() => overlay.removeEventListener('click', onBackdrop));
  bag.add(() => document.removeEventListener('keydown', onKey));

  // Focus the primary (or first) button once the overlay is mounted.
  requestAnimationFrame(() => {
    if (closed || !overlay.isConnected) return;
    const target = buttons.find((b) => b.classList.contains('primary')) ?? buttons[0];
    target?.focus();
  });

  return { el: overlay, destroy() { close(); } };
}