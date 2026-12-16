// Component: segmented control (pk-seg), e.g. targeting modes first/last/strong/close or speed 1x/2x/3x.
// The selected option gets .on (kit CSS); the selected value is a store selector so the control stays live.
// Keyboard: roving tabindex + arrow keys move the selection (radiogroup pattern). No sound here: audio is wired
// centrally by audio/bindAudio (see roundButton.js). The kit grid is fixed at 4 columns, so the column count is
// set from the option count (targeting = 4, speed = 3).
import '../../styles/components/segmented.css';
import { el, Disposer } from '../dom.js';
/** @import { Component } from '../dom.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{options: Array<{id: string, label: string}>, value: (s: AppState) => string, onChange: (id: string) => void}} SegmentedProps */

/**
 * @param {SegmentedProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function segmented(props, deps) {
  const bag = new Disposer();
  const buttons = props.options.map((o) => el('button', {
    type: 'button',
    role: 'radio',
    'aria-checked': 'false',
    tabindex: '-1',
    onclick: () => props.onChange(o.id),
  }, o.label));
  const root = el('div', {
    class: 'pk-seg',
    role: 'radiogroup',
    style: { gridTemplateColumns: `repeat(${props.options.length}, 1fr)` },
  }, ...buttons);

  /** @type {string} */
  let selected = props.value(deps.store.get());
  bag.add(deps.store.select(props.value, (v) => {
    selected = v;
    props.options.forEach((o, i) => {
      const on = o.id === v;
      const b = buttons[i];
      if (!b) return;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }));

  /** @param {KeyboardEvent} e */
  const onKey = (e) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (dir === 0) return;
    e.preventDefault();
    const i = props.options.findIndex((o) => o.id === selected);
    if (i === -1) return;
    const ni = (i + dir + props.options.length) % props.options.length;
    const next = props.options[ni];
    if (!next) return;
    props.onChange(next.id);
    buttons[ni]?.focus();
  };
  root.addEventListener('keydown', onKey);
  bag.add(() => root.removeEventListener('keydown', onKey));

  return { el: root, destroy() { bag.dispose(); root.remove(); } };
}