'use strict';
// Results after a match: win/lose, stars, Seeds earned, and buttons (retry, next stage, garden).
// Seeds were already added by progression.recordMatch(); this screen only shows them.
// TODO(ui): count-up animation for seeds (PIT.sfx.play('tick',{n})), star pop-in (play('star',{n})), "new packet unlocked"
//   callout when stage.unlocks is plant:x, and the milestone reward popup when res.milestone is set (cosmetic + blueprint).
PIT.ui.screens.results = {
  enter(res) {
    const { el, t } = PIT.util;
    const n = PIT.courses.num(res.stageId);
    PIT.td.match.leave();
    PIT.ui.root().append(el('div', { class: 'results panel' },
      el('h1', {}, res.won ? t('match.victory', null, 'Garden saved!') : t('match.defeat', null, 'The pests got through...')),
      el('p', {}, res.won ? t('match.victorySub', null, '') : t('match.defeatSub', null, '')),
      el('div', { class: 'stars big' }, [1, 2, 3].map((n) => PIT.sprites.img(res.stars >= n ? 'icon_star' : 'icon_star_empty', 'icon-xl'))),
      res.stars === 3 ? el('p', { class: 'ok' }, t('match.perfect', null, 'Perfect!')) : null,
      el('p', { class: 'reward' }, PIT.sprites.img('icon_seed', 'icon-lg'), t('match.reward', { seeds: res.seeds }, `+${res.seeds} Seeds`)),
      el('p', { class: 'muted' }, `Waves cleared: ${res.wavesCleared} · Pests squashed: ${res.kills}`),
      el('div', { class: 'title-buttons' },
        el('button', { class: 'btn btn-primary', onclick: () => PIT.ui.show('garden') }, t('match.toGarden', null, 'Back to Garden')),
        el('button', { class: 'btn', onclick: () => { PIT.td.match.start(res.stageId); PIT.ui.show('match'); } }, t('match.retry', null, 'Try again')),
        res.won ? el('button', { class: 'btn', onclick: () => { PIT.td.match.start(n + 1); PIT.ui.show('match'); } }, t('match.nextLevel', null, 'Next patch')) : null)));
  },
};
