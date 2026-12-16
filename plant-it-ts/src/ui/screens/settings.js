// Screen: settings — the audio/motion/accessibility half (GEN-57 part 1): volume sliders (music, sfx, ambient)
// and toggles (nearby sounds, garden critters, reduced motion, screen shake), all bound to save.settings through
// actions.updateSettings so audio/fx react live. Back goes to the garden when there is one, else the title.
// nearbySounds/gardenCritters already exist in the Settings type + freshSave defaults (true) and in strings.json;
// save export/import, reset and the default-speed control are later packages.
import '../../styles/screens/settings.css';
import { el, Disposer } from '../dom.js';
import { hasProgress } from '../../app/state.js';
/** @import { Screen } from '../router.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { Settings } from '../../types/save.js' */

/**
 * @param {UiDeps} deps
 * @returns {Screen}
 */
export function settingsScreen(deps) {
  const bag = new Disposer();

  /** Volume slider row: live value from the store, writes through actions.updateSettings.
   * @param {string} labelKey @param {(s: AppState) => number} get @param {(v: number) => Partial<Settings>} patch */
  const sliderRow = (labelKey, get, patch) => {
    const input = el('input', {
      class: 'set-range',
      type: 'range',
      min: '0',
      max: '1',
      step: '0.05',
      'aria-label': deps.t(labelKey),
      oninput: () => deps.actions.updateSettings(patch(Number(input.value))),
    });
    bag.add(deps.store.select(get, (v) => { input.value = String(v); }));
    return el('div', { class: 'set-row' }, el('span', { class: 'set-label' }, deps.t(labelKey)), input);
  };

  /** Toggle row (switch button, radiogroup-free on purpose): live state from the store.
   * @param {string} labelKey @param {string | null} hintKey @param {(s: AppState) => boolean} get
   * @param {(v: boolean) => Partial<Settings>} patch */
  const toggleRow = (labelKey, hintKey, get, patch) => {
    const btn = el('button', {
      class: 'pk-switch',
      type: 'button',
      role: 'switch',
      'aria-checked': 'false',
      'aria-label': deps.t(labelKey),
      onclick: () => {
        deps.audio.play('toggle');   // every settings toggle chimes (audio/README.md item 1)
        deps.actions.updateSettings(patch(!get(deps.store.get())));
      },
    });
    bag.add(deps.store.select(get, (v) => {
      btn.classList.toggle('on', v);
      btn.setAttribute('aria-checked', String(v));
    }));
    const label = el('span', { class: 'set-label' },
      deps.t(labelKey),
      hintKey ? el('small', { class: 'set-hint' }, deps.t(hintKey)) : null);
    return el('div', { class: 'set-row' }, label, btn);
  };

  const back = el('button', {
    class: 'pk-round',
    type: 'button',
    'aria-label': deps.t('menu.back'),
    onclick: () => deps.router.go(hasProgress(deps.store.get()) ? 'garden' : 'title'),
  }, el('img', { class: 'pk-round-ico', alt: '', src: deps.sprites.dataUrl('icon_back') }));

  const root = el('div', { class: 'screen-settings' },
    el('header', { class: 'set-head' }, back, el('h1', {}, deps.t('settings.title'))),
    el('main', { class: 'pk-panel set-panel' },
      sliderRow('settings.music', (s) => s.save.settings.music, (v) => ({ music: v })),
      sliderRow('settings.sfx', (s) => s.save.settings.sfx, (v) => ({ sfx: v })),
      sliderRow('settings.ambient', (s) => s.save.settings.ambient, (v) => ({ ambient: v })),
      toggleRow('settings.nearbySounds', 'settings.nearbySoundsHint', (s) => s.save.settings.nearbySounds, (v) => ({ nearbySounds: v })),
      toggleRow('settings.gardenCritters', 'settings.gardenCrittersHint', (s) => s.save.settings.gardenCritters, (v) => ({ gardenCritters: v })),
      toggleRow('settings.reduceMotion', null, (s) => s.save.settings.reducedMotion, (v) => ({ reducedMotion: v })),
      toggleRow('settings.screenShake', null, (s) => s.save.settings.screenShake, (v) => ({ screenShake: v }))));

  return {
    mount(r) { r.append(root); },
    destroy() { bag.dispose(); root.remove(); },
  };
}