'use strict';
// Title screen. Art thread has a full mock at /mnt/project-files/assets/title-screen.html: port its look here
// (logo = sprite ui_logo, tagline from strings game.tagline). TODO(ui): animated background (swaying grass, bugs).
PIT.ui.screens.title = {
  enter() {
    const { el, t } = PIT.util;
    const hasSave = PIT.state.stats.matches > 0 || PIT.state.garden.plots.some((p) => p.plantId && !p.mature);
    PIT.ui.root().append(el('div', { class: 'title-wrap' },
      PIT.sprites.img('ui_logo', 'logo'),
      el('p', { class: 'tagline' }, t('game.tagline', null, 'Grow your garden. Guard your garden.')),
      el('div', { class: 'title-buttons' },
        el('button', { class: 'btn btn-primary btn-big', onclick: () => PIT.ui.show('garden') },
          hasSave ? t('menu.continue', null, 'Keep Growing') : t('menu.play', null, 'Play')),
        el('button', { class: 'btn', onclick: () => PIT.ui.show('settings', { back: 'title' }) }, t('menu.settings', null, 'Settings'))),
      el('p', { class: 'version' }, t('game.version', { version: PIT.VERSION }, 'v' + PIT.VERSION))));
  },
};
