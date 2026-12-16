// Screen: results: win/lose banner, stars (the sim's starsFor rule — hearts left at the end), Seeds count-up
// (requestAnimationFrame; jumps straight to the final value under reduced motion), the course you advanced to when
// won, and Next / Replay / Garden. The result itself was recorded by actions' match:end subscription; this screen
// only shows it (Seeds were already paid into the wallet).
import '../../styles/screens/results.css';
import { el, Disposer } from '../dom.js';
import { easeOutCubic } from '../components/capsule.js';
/** @import { Screen } from '../router.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { MatchResult } from '../../types/world.js' */

/** Seeds count-up length in ms (rendering constant; lives next to its use). */
const COUNT_UP_MS = 900;
/** Star pop-in stagger in ms: the CSS animation delay and the 'star' chime timers share this value. */
const STAR_STAGGER_MS = 180;

/**
 * @param {UiDeps} deps
 * @returns {Screen}
 */
export function resultsScreen(deps) {
  const bag = new Disposer();
  /** @type {MatchResult | null} */
  const result = deps.actions.lastResult();
  const gardenBtn = el('button', {
    class: 'pk-btn results-btn',
    type: 'button',
    onclick: () => deps.router.go('garden'),
  }, deps.t('match.toGarden'));

  // No recorded result means the router was used wrong (results only follows a recorded match); keep the player
  // moving instead of crashing on missing data.
  if (!result) {
    const root = el('div', { class: 'screen-results' },
      el('div', { class: 'pk-panel results-panel' }, gardenBtn));
    return {
      mount(r) { r.append(root); },
      destroy() { bag.dispose(); root.remove(); },
    };
  }

  const stars = [1, 2, 3].map((k) => el('img', {
    class: 'results-star',
    alt: '',
    src: deps.sprites.dataUrl(result.stars >= k ? 'icon_star' : 'icon_star_empty'),
    style: { animationDelay: `${(k - 1) * STAR_STAGGER_MS}ms` },
  }));

  // Star chimes (audio/README.md item 1): each EARNED star pops in on the CSS stagger and chimes as
  // it pops (empty stars pop silently). Timers die with the screen.
  /** @type {Array<ReturnType<typeof setTimeout>>} */
  const starTimers = [];
  for (let k = 1; k <= result.stars; k++) {
    starTimers.push(setTimeout(() => deps.audio.play('star', { n: k }), (k - 1) * STAR_STAGGER_MS));
  }

  // Seeds count-up: rAF + ease-out; reduced motion (the player's setting or the OS preference) jumps to the end.
  // Animated runs carry the count-up audio (audio/README.md item 1): a 'tick' per seed the counter steps over (n =
  // step index, sfx raises the pitch with it) and a 'coin' when the total lands. The reduced-motion jump has no
  // count-up, so it stays silent.
  const seedsNum = el('span', {});
  /** @param {number} n */
  const paint = (n) => { seedsNum.textContent = deps.t('match.reward', { seeds: String(Math.round(n)) }); };
  const reduced = deps.store.get().save.settings.reducedMotion
    || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  /** @type {number} */
  let raf = 0;
  if (reduced || result.seeds <= 0) {
    paint(result.seeds);
  } else {
    const start = performance.now();
    /** Last painted integer: the counter "steps" once per seed it crosses. */
    let lastShown = -1;
    /** Tick index -> rising pitch (sfx caps the rise at n = 20 and rate-limits bursts). */
    let ticks = 0;
    /** @param {number} now */
    const step = (now) => {
      const p = Math.min(1, (now - start) / COUNT_UP_MS);
      const v = result.seeds * easeOutCubic(p);
      const shown = Math.round(v);
      if (shown !== lastShown) {
        lastShown = shown;
        deps.audio.play('tick', { n: ticks++ });
      }
      paint(v);
      if (p < 1) raf = requestAnimationFrame(step);
      else deps.audio.play('coin');   // the count landed
    };
    raf = requestAnimationFrame(step);
  }

  // Course advanced info: on a win the next course is unlocked (a win always pays a star); show where it leads.
  const nextCourse = result.won ? deps.courses(result.courseN + 1) : null;
  const nextBtn = nextCourse ? el('button', {
    class: 'pk-go results-next',
    type: 'button',
    onclick: () => {
      const n = result.courseN + 1;
      if (deps.actions.startMatch(n).ok) deps.router.go('match', { course: n });
    },
  },
  el('img', { class: 'results-next-ico', alt: '', src: deps.sprites.dataUrl('icon_play') }),
  el('span', { class: 'results-next-label' },
    deps.t('match.nextLevel'),
    el('small', {}, `${result.courseN + 1} · ${nextCourse.name}`))) : null;

  const replayBtn = el('button', {
    class: 'pk-btn results-btn',
    type: 'button',
    onclick: () => {
      if (deps.actions.startMatch(result.courseN).ok) deps.router.go('match', { course: result.courseN });
    },
  }, deps.t('match.retry'));

  const root = el('div', { class: 'screen-results' },
    el('div', { class: 'pk-panel results-panel' },
      el('h1', { class: `results-banner${result.won ? '' : ' lose'}` },
        result.won ? deps.t('match.victory') : deps.t('match.defeat')),
      el('p', { class: 'results-sub' }, result.won ? deps.t('match.victorySub') : deps.t('match.defeatSub')),
      el('div', {
        class: 'results-stars',
        role: 'img',
        'aria-label': deps.t('match.starsEarned', { stars: String(result.stars) }),
      }, ...stars),
      result.stars === 3 ? el('p', { class: 'results-perfect' }, deps.t('match.perfect')) : null,
      el('p', { class: 'results-reward' },
        el('img', { class: 'results-reward-ico', alt: '', src: deps.sprites.dataUrl('icon_seed') }),
        seedsNum),
      nextBtn,
      el('div', { class: 'results-btns' }, replayBtn, gardenBtn)));

  return {
    mount(r) { r.append(root); },
    destroy() { cancelAnimationFrame(raf); for (const t of starTimers) clearTimeout(t); bag.dispose(); root.remove(); },
  };
}