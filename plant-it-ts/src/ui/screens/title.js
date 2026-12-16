// Screen: title (visual standard: assets/title-screen.png). Logo + tagline, "Defend!" -> course select,
// "My Garden" once the save has progress, "Settings". No sprout animation here (that is the loading screen) and no
// music code (bindAudio handles music centrally on the 'screen' event). First-tap audio unlock lives with the
// loading screen / audio wiring, not here.
import '../../styles/screens/title.css';
import { el, Disposer } from '../dom.js';
import { hasProgress } from '../../app/state.js';
/** @import { Screen } from '../router.js' */
/** @import { UiDeps } from '../deps.js' */

/**
 * @param {UiDeps} deps
 * @returns {Screen}
 */
export function titleScreen(deps) {
  const bag = new Disposer();
  /** Kit button with a sprite icon + label (audio is wired centrally; no sound here, per roundButton.js).
   * @param {string} cls @param {string} icon @param {string} label @param {() => void} onPress */
  const button = (cls, icon, label, onPress) => el('button', {
    class: cls,
    type: 'button',
    onclick: onPress,
  }, el('img', { class: 'title-ico', alt: '', src: deps.sprites.dataUrl(icon) }), el('span', {}, label));

  const gardenBtn = button('pk-btn title-btn', 'icon_garden', deps.t('menu.garden'), () => deps.router.go('garden'));
  // A fresh save has nothing to go back to: the Garden button appears once the player has progress.
  bag.add(deps.store.select(hasProgress, (v) => { gardenBtn.hidden = !v; }));

  const root = el('div', { class: 'screen-title' },
    el('img', { class: 'title-logo', alt: deps.t('game.title'), src: deps.sprites.dataUrl('ui_logo') }),
    el('p', { class: 'title-tagline' }, deps.t('game.tagline')),
    el('div', { class: 'title-btns' },
      button('pk-go title-play', 'icon_play', deps.t('menu.play'), () => deps.router.go('mapSelect')),
      gardenBtn,
      button('pk-btn title-btn', 'icon_settings', deps.t('menu.settings'), () => deps.router.go('settings'))),
    el('p', { class: 'title-foot' }, `${deps.t('game.version', { version: __VERSION__ })} · ${deps.t('game.credits')}`));

  return {
    mount(r) { r.append(root); },
    destroy() { bag.dispose(); root.remove(); },
  };
}