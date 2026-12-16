// Friendly "Something went wrong" card for when boot() throws (main.js's catch). The player sees a title, the raw
// error message, a button to copy their save out of localStorage (a broken boot must not cost them their garden)
// and Reload; main.js keeps console.error(err) for us. Text: existing strings.json keys where they fit
// (settings.exportSave, match.retry); plain-English fallbacks where the art thread has no key yet (the errors.*
// keys below, reported so the art thread can add them). No store subscriptions: the card is static and the game
// is not running.
import { el } from '../ui/dom.js';
/** @import { Translate } from '../data/strings.js' */
/** @import { Component } from '../ui/dom.js' */

/**
 * @typedef {object} ErrorCardProps
 * @property {unknown} error                      the caught error; its message goes in the <pre>
 * @property {Translate} [t]                     looks keys up in strings.json; missing keys fall back to plain English
 * @property {() => string | null} [readSave]   the save text to copy; throwing = unreadable, null = no save yet
 * @property {() => void} [onReload]             defaults to location.reload()
 */

/**
 * Builds the card. Nothing here may throw: it runs inside the boot failure handler.
 * @param {ErrorCardProps} props
 * @returns {Component}
 */
export function errorCard(props) {
  // t() returns the key (or ⟦key⟧ in dev) for missing entries; players must never see that.
  /** @param {string} key @param {string} fallback @returns {string} */
  const text = (key, fallback) => {
    if (!props.t) return fallback;
    const v = props.t(key);
    return v === key || v.startsWith('⟦') ? fallback : v;
  };

  /** @type {string | null} */
  let saveText = null;
  let saveUnreadable = false;
  try {
    saveText = props.readSave?.() ?? null;
  } catch {
    saveUnreadable = true;
  }

  const note = el('p', { class: 'boot-error-note', 'aria-live': 'polite' });
  /** @param {string} key @param {string} fallback @param {boolean} warn @returns {void} */
  const say = (key, fallback, warn) => {
    note.textContent = text(key, fallback);
    note.classList.toggle('is-warn', warn);
  };
  if (saveUnreadable) say('errors.saveUnreadable', 'Your save could not be read.', true);

  /** @type {HTMLElement | null} */
  let copyButton = null;
  if (!saveUnreadable && saveText != null) {
    const save = saveText;
    copyButton = el(
      'button',
      {
        class: 'btn boot-error-copy',
        type: 'button',
        onclick: () => {
          copyToClipboard(save).then(
            () => say('errors.copied', 'Copied!', false),
            () => say('errors.copyFailed', 'Could not copy the save code.', true),
          );
        },
      },
      text('settings.exportSave', 'Copy save code'),
    );
  }

  const reloadButton = el(
    'button',
    {
      class: 'btn btn-primary boot-error-reload',
      type: 'button',
      onclick: () => (props.onReload ?? (() => location.reload()))(),
    },
    text('match.retry', 'Try again'),
  );

  const card = el(
    'div',
    { class: 'boot-error', role: 'alert' },
    el('h2', { class: 'boot-error-title' }, text('errors.title', 'Something went wrong')),
    el('pre', { class: 'boot-error-msg' }, props.error instanceof Error ? props.error.message : String(props.error)),
    el('div', { class: 'boot-error-actions' }, copyButton, reloadButton),
    note,
  );
  return { el: card, destroy() { card.remove(); } };
}

/**
 * Clipboard write with the legacy route as fallback: navigator.clipboard when the browser offers it (secure
 * contexts), otherwise a transient <textarea> + execCommand. Either route can still fail (permission, deprecated
 * API); the rejection is left for the caller to handle.
 * @param {string} value
 * @returns {Promise<void>}
 */
async function copyToClipboard(value) {
  const clip = navigator.clipboard;
  if (clip?.writeText) {
    try {
      await clip.writeText(value);
      return;
    } catch {
      /* refused (permission, insecure context): fall through to the legacy route */
    }
  }
  legacyCopy(value);
}

/**
 * @param {string} value
 * @throws {Error} when the browser refuses the copy
 */
function legacyCopy(value) {
  const ta = el('textarea', { class: 'boot-error-clip', 'aria-hidden': 'true' });
  ta.value = value;
  document.body.append(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('execCommand("copy") returned false');
}