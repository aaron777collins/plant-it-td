// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { errorCard } from '../src/app/errorCard.js';
import { createStrings } from '../src/data/strings.js';
import { content } from '../src/data/content.js';

const t = createStrings(content.strings);

/** @param {HTMLElement} root @param {string} selector @returns {HTMLElement} */
const find = (root, selector) => {
  const node = root.querySelector(selector);
  expect(node, `missing ${selector}`).not.toBeNull();
  return /** @type {HTMLElement} */ (node);
};

// happy-dom ships a Clipboard that resolves; shadow it per test (undefined = "no clipboard API") and restore.
/** @param {unknown} value */
const setClipboard = (value) => Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(document, 'execCommand');
});

describe('errorCard', () => {
  it('shows the title and the error message, and destroy() removes the card', () => {
    const card = errorCard({ error: new Error('boom'), t });
    document.body.append(card.el);
    expect(find(card.el, '.boot-error-title').textContent).toBe('Something went wrong');
    expect(find(card.el, '.boot-error-msg').textContent).toBe('boom');
    card.destroy();
    expect(card.el.isConnected).toBe(false);
  });

  it('stringifies a non-Error throw', () => {
    const card = errorCard({ error: 'plain oops' });
    expect(find(card.el, '.boot-error-msg').textContent).toBe('plain oops');
  });

  it('uses existing strings.json keys where they exist', () => {
    const card = errorCard({ error: new Error('x'), t, readSave: () => '{"version":1}' });
    expect(find(card.el, '.boot-error-copy').textContent).toBe('Copy save code'); // settings.exportSave
    expect(find(card.el, '.boot-error-reload').textContent).toBe('Try again'); // match.retry
  });

  it('copies the save via the clipboard API and confirms', async () => {
    const writeText = vi.fn(async () => {});
    setClipboard({ writeText });
    const card = errorCard({ error: new Error('x'), readSave: () => '{"version":1}' });
    document.body.append(card.el);
    find(card.el, '.boot-error-copy').click();
    await vi.waitFor(() => expect(find(card.el, '.boot-error-note').textContent).toBe('Copied!'));
    expect(writeText).toHaveBeenCalledWith('{"version":1}');
  });

  it('falls back to textarea + execCommand when the clipboard API is missing', async () => {
    setClipboard(undefined);
    const exec = vi.fn(() => true);
    document.execCommand = exec;
    const card = errorCard({ error: new Error('x'), readSave: () => 'save-json' });
    document.body.append(card.el);
    find(card.el, '.boot-error-copy').click();
    await vi.waitFor(() => expect(find(card.el, '.boot-error-note').textContent).toBe('Copied!'));
    expect(exec).toHaveBeenCalledWith('copy');
  });

  it('falls back to execCommand when clipboard.writeText refuses', async () => {
    setClipboard({ writeText: vi.fn(async () => { throw new Error('not allowed'); }) });
    const exec = vi.fn(() => true);
    document.execCommand = exec;
    const card = errorCard({ error: new Error('x'), readSave: () => 'save-json' });
    document.body.append(card.el);
    find(card.el, '.boot-error-copy').click();
    await vi.waitFor(() => expect(find(card.el, '.boot-error-note').textContent).toBe('Copied!'));
    expect(exec).toHaveBeenCalledWith('copy');
  });

  it('reports when both copy routes fail', async () => {
    setClipboard(undefined);
    document.execCommand = vi.fn(() => false);
    const card = errorCard({ error: new Error('x'), readSave: () => 'save-json' });
    document.body.append(card.el);
    find(card.el, '.boot-error-copy').click();
    await vi.waitFor(() =>
      expect(find(card.el, '.boot-error-note').textContent).toBe('Could not copy the save code.'),
    );
  });

  it('hides the copy button and explains when the save cannot be read', () => {
    const card = errorCard({ error: new Error('x'), readSave: () => { throw new Error('blocked'); } });
    document.body.append(card.el);
    expect(card.el.querySelector('.boot-error-copy')).toBeNull();
    const note = find(card.el, '.boot-error-note');
    expect(note.textContent).toBe('Your save could not be read.');
    expect(note.classList.contains('is-warn')).toBe(true);
  });

  it('omits the copy button when there is no save yet', () => {
    const card = errorCard({ error: new Error('x'), readSave: () => null });
    document.body.append(card.el);
    expect(card.el.querySelector('.boot-error-copy')).toBeNull();
    expect(find(card.el, '.boot-error-note').textContent).toBe('');
  });

  it('the reload button runs the reload handler', () => {
    const onReload = vi.fn();
    const card = errorCard({ error: new Error('x'), onReload });
    document.body.append(card.el);
    find(card.el, '.boot-error-reload').click();
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});