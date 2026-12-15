'use strict';
// Course select + loadout. Courses are generated and infinite (src/gen/course.js), so this shows a PAGE of
// courses around the player's frontier (highest unlocked course), with paging to earlier ones.
//   • card: number, generated name, theme, stars, best wave, what it unlocks, a mini-map preview.
//   • only courses ≤ frontier can be started.
// TODO(ui): a scrolling "garden path" world map instead of a grid; jump-to-course input; milestone badges.
PIT.ui.screens.mapselect = {
  PAGE: 12,
  enter({ page } = {}) {
    const { el, t } = PIT.util;
    const front = PIT.courses.frontier();
    this.page = page ?? Math.floor((front - 1) / this.PAGE);
    this.loadoutEl = el('div', { class: 'loadout' });
    this.list = el('div', { class: 'stages' });
    this.pager = el('div', { class: 'title-buttons' });
    PIT.ui.root().append(
      el('header', { class: 'topbar' }, PIT.ui.iconButton('icon_back', '', () => PIT.ui.show('garden'), 'btn-icon'),
        el('h1', {}, t('match.selectLevel', null, 'Pick a patch to defend')),
        el('span', { class: 'muted' }, `Furthest: course ${front}`)),
      el('main', { class: 'mapselect-layout' }, el('div', {}, this.list, this.pager), this.loadoutEl));
    this.drawPage();
    this.drawLoadout();
  },

  /** Tiny canvas preview of a course layout (1 px per tile × 6). */
  preview(course) {
    const c = document.createElement('canvas'); const s = 6;
    c.width = PIT.MAP_COLS * s; c.height = PIT.MAP_ROWS * s; c.className = 'course-preview';
    const g = c.getContext('2d');
    const col = { '.': '#4fae45', '*': '#93d86a', ',': '#e8d29a', ':': '#b8b8a8', '~': '#5cc3e8', x: '#9a9a8a', b: '#1f4d2b', '#': '#c49a6c', S: '#5e3a1f', E: '#e8484a' };
    // TODO(entrances): mark entrances/gate and add "2 entrances" / "fork" / milestone gift tags (course.entrances,
    //   course.routes, PIT.progression.isMilestone(n)).
    course.rows.forEach((r, y) => [...r].forEach((ch, x) => { g.fillStyle = col[ch] || '#4fae45'; g.fillRect(x * s, y * s, s, s); }));
    return c;
  },

  drawPage() {
    const { el, t } = PIT.util;
    const front = PIT.courses.frontier(), from = this.page * this.PAGE + 1;
    const cards = [];
    for (let n = from; n < from + this.PAGE; n++) {
      const c = PIT.courses.get(n), rec = PIT.state.stages[c.id], open = PIT.progression.courseUnlocked(n);
      const stars = el('span', { class: 'stars' }, [1, 2, 3].map((k) => PIT.sprites.img((rec?.stars || 0) >= k ? 'icon_star' : 'icon_star_empty', 'icon')));
      cards.push(el('div', { class: 'stage-card panel' + (open ? '' : ' dim') + (n === front ? ' frontier' : '') },
        el('b', {}, `${n}. ${c.name}`), this.preview(c), stars,
        c.unlocks ? el('div', { class: 'muted' }, `Unlocks: ${c.unlocks.replace('plant:', '').replace(/_/g, ' ')}`) : null,
        c.bloom ? el('div', { class: 'ok' }, `Bloom course: ×${PIT.B.courses.bloomSeedMult} Seeds`) : null,
        open ? el('button', { class: 'btn btn-primary', onclick: () => this.go(n) }, t('match.start', null, 'Start defense')) : PIT.sprites.img('icon_lock', 'icon')));
    }
    this.list.replaceChildren(...cards);
    this.pager.replaceChildren(
      el('button', { class: 'btn', disabled: this.page === 0 ? '' : null, onclick: () => { this.page--; this.drawPage(); } }, '◀ Earlier'),
      el('button', { class: 'btn', onclick: () => { this.page = Math.floor((front - 1) / this.PAGE); this.drawPage(); } }, 'Furthest'),
      el('button', { class: 'btn', disabled: from + this.PAGE > front + this.PAGE ? '' : null, onclick: () => { this.page++; this.drawPage(); } }, 'Later ▶'));
  },

  drawLoadout() {
    const { el } = PIT.util;
    const P = PIT.progression, slots = P.loadoutSlots();
    const lo = PIT.state.loadout.filter((id) => P.isUnlocked(id));
    this.loadoutEl.replaceChildren(el('h3', {}, `Loadout (${lo.length}/${slots})`), ...PIT.B.towers.map((tw) => {
      const on = lo.includes(tw.id), unlocked = P.isUnlocked(tw.id);
      return el('button', { class: 'tower-chip' + (on ? ' on' : '') + (unlocked ? '' : ' dim'), disabled: unlocked ? null : '',
        onclick: () => {
          if (on) PIT.state.loadout = lo.filter((x) => x !== tw.id);
          else if (lo.length < slots) PIT.state.loadout = [...lo, tw.id];
          else PIT.ui.toast(`Loadout is full (${slots})`);
          PIT.storage.save(); this.drawLoadout();
        } }, PIT.sprites.img('tower_' + tw.id, 'icon-lg'), el('span', {}, tw.name));
    }));
  },

  go(n) {
    if (!PIT.state.loadout.length) { PIT.ui.toast('Pick at least one tower'); return; }
    PIT.td.match.start(n);
    PIT.ui.show('match');
  },
};
