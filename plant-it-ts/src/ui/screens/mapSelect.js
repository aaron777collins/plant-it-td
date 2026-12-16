// Screen: course select for the infinite course list: a page of cards around the player's frontier with mini-map
// previews, stars, biome tags, bloom badges (every balance.courses.bloomCourseEvery) and locked states (a course
// unlocks when the previous one has a star — the same rule actions.startMatch enforces). Start runs
// actions.startMatch, then router.go('match', {course}). Loadout picking lives with the garden/match packages.
import '../../styles/screens/mapSelect.css';
import { el, Disposer } from '../dom.js';
import { courseUnlocked, frontier, hasProgress } from '../../app/state.js';
/** @import { Screen } from '../router.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { Course, TerrainKind } from '../../types/world.js' */

/** Courses per page (the prototype's page size). */
const PAGE = 12;
/** Mini-map preview: px per tile (courses are balance.courses.map.grid tiles). */
const PREVIEW_TILE = 7;
/** Mini-map preview colours (vendor/palette.json). Decoration only — the renderer draws the real tiles. */
const PREVIEW_COLORS = /** @type {Record<TerrainKind, string>} */ ({
  grass: '#4fae45', decor: '#93d86a', path: '#c49a6c', bridge: '#a8794e',
  water: '#5cc3e8', sand: '#e8d29a', stone: '#9a9a8a', rock: '#7d7d6e', bush: '#1f4d2b',
});
const PREVIEW_ENTRANCE = '#e8484a';
const PREVIEW_BED = '#2a1d12';

/**
 * Mini-map preview: one filled rect per terrain cell plus entrance (red) and bed (ink) markers.
 * @param {Course} course @returns {HTMLCanvasElement}
 */
function preview(course) {
  const c = el('canvas', {
    class: 'course-preview',
    width: course.width * PREVIEW_TILE,
    height: course.height * PREVIEW_TILE,
  });
  const g = c.getContext('2d');
  if (g) {
    course.terrain.forEach((row, y) => row.forEach((kind, x) => {
      g.fillStyle = PREVIEW_COLORS[kind];
      g.fillRect(x * PREVIEW_TILE, y * PREVIEW_TILE, PREVIEW_TILE, PREVIEW_TILE);
    }));
    g.fillStyle = PREVIEW_ENTRANCE;
    for (const e of course.entrances) g.fillRect(e.tx * PREVIEW_TILE, e.ty * PREVIEW_TILE, PREVIEW_TILE, PREVIEW_TILE);
    g.fillStyle = PREVIEW_BED;
    g.fillRect(course.bed.tx * PREVIEW_TILE, course.bed.ty * PREVIEW_TILE, PREVIEW_TILE, PREVIEW_TILE);
  }
  return c;
}

/**
 * @param {UiDeps} deps
 * @returns {Screen}
 */
export function mapSelectScreen(deps) {
  const bag = new Disposer();
  const listEl = el('div', { class: 'map-cards' });
  const pageEl = el('span', { class: 'map-page' });
  /** Start at the frontier's page; renderPage clamps if the frontier moved. */
  let page = Math.max(0, Math.floor((frontier(deps.store.get()) - 1) / PAGE));

  const prevBtn = el('button', {
    class: 'pk-round',
    type: 'button',
    onclick: () => { page -= 1; renderPage(); },
  }, '◀');
  const nextBtn = el('button', {
    class: 'pk-round',
    type: 'button',
    onclick: () => { page += 1; renderPage(); },
  }, '▶');

  /** One course card: number, generated name, biome tag, preview, stars, bloom badge, Start or a lock.
   * @param {number} n @param {import('../../app/state.js').AppState} s */
  const card = (n, s) => {
    const course = deps.courses(n);
    const rec = s.save.courses[`course_${n}`];
    const stars = rec?.stars ?? 0;
    const unlocked = courseUnlocked(s, n);
    const every = deps.data.raw.courses.bloomCourseEvery;
    const bloom = every > 0 && n % every === 0;
    const biome = deps.data.raw.courses.biomes.find(([id]) => id === course.theme)?.[1] ?? course.theme;
    const play = el('button', {
      class: 'pk-go map-play',
      type: 'button',
      onclick: (e) => {
        e.stopPropagation();   // the card itself also starts the course; don't fire both
        if (deps.actions.startMatch(n).ok) deps.router.go('match', { course: n });
      },
    }, el('img', { class: 'map-play-ico', alt: '', src: deps.sprites.dataUrl('icon_play') }), deps.t('match.start'));
    // The whole card starts the course (the inner .map-play button keeps its own handler for keyboard users).
    const start = unlocked
      ? { onclick: () => { if (deps.actions.startMatch(n).ok) deps.router.go('match', { course: n }); } }
      : {};
    return el('div', { class: `course-card${unlocked ? '' : ' locked'}`, ...start },
      el('div', { class: 'cc-head' }, el('b', {}, String(n)), el('span', { class: 'cc-name' }, course.name)),
      preview(course),
      el('div', { class: 'cc-tags' },
        el('span', { class: 'pk-chip' }, biome),
        bloom ? el('span', { class: 'pk-chip cc-bloom' }, deps.t('match.bloom')) : null),
      el('div', { class: 'cc-stars' }, [1, 2, 3].map((k) => el('img', {
        class: 'cc-star',
        alt: '',
        src: deps.sprites.dataUrl(stars >= k ? 'icon_star' : 'icon_star_empty'),
      }))),
      unlocked
        ? play
        : el('img', { class: 'cc-lock', alt: '', 'aria-hidden': 'true', src: deps.sprites.dataUrl('icon_lock') }));
  };

  /** Rebuild the visible page (on mount and whenever the course records change). */
  const renderPage = () => {
    const s = deps.store.get();
    const maxPage = Math.max(0, Math.floor((frontier(s) - 1) / PAGE));
    page = Math.min(Math.max(0, page), maxPage);
    const from = page * PAGE + 1;
    listEl.replaceChildren(...Array.from({ length: PAGE }, (_, i) => card(from + i, s)));
    pageEl.textContent = `${from}–${from + PAGE - 1}`;
    prevBtn.disabled = page === 0;
    nextBtn.disabled = page >= maxPage;
    // Numeric aria-labels (language-neutral): the first course number of the page being navigated to.
    prevBtn.setAttribute('aria-label', String(Math.max(1, from - PAGE)));
    nextBtn.setAttribute('aria-label', String(from + PAGE));
  };

  const back = el('button', {
    class: 'pk-round',
    type: 'button',
    'aria-label': deps.t('menu.back'),
    onclick: () => deps.router.go(hasProgress(deps.store.get()) ? 'garden' : 'title'),
  }, el('img', { class: 'pk-round-ico', alt: '', src: deps.sprites.dataUrl('icon_back') }));

  const root = el('div', { class: 'screen-mapselect' },
    el('header', { class: 'map-head' }, back, el('h1', {}, deps.t('match.selectLevel'))),
    el('main', { class: 'map-main' }, listEl),
    el('div', { class: 'map-pager' }, prevBtn, pageEl, nextBtn));

  // Course records are the only state that changes what this screen shows (stars -> unlocks/frontier); the store
  // keeps the same courses object identity across unrelated commits, so this fires only when it matters.
  bag.add(deps.store.select((s) => s.save.courses, renderPage));

  return {
    mount(r) { r.append(root); },
    destroy() { bag.dispose(); root.remove(); },
  };
}