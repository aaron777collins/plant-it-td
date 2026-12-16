// Component: bottom dock of tower seed-packet cards (match): pk-dock > pk-card with --c1/--c2 tower colours
// (data-tower, see tokens.css), pk-tw sprite, pk-key hotkey digit, pk-cost Sunlight price (the place cost is
// Sunlight — TowerDef.cost; the mockup's pill shows icon_sunlight + cost). States are live from the store:
// .poor when Sunlight is short, .sel while the tower is the one being placed (MatchHud.placing), .locked for
// towers the save has not unlocked yet (disabled; lock pill shows the course the plant unlocks at, full message
// in the title). Tap calls onPick(towerId) — the screen owns placing/placement (priceButton-style live rules;
// the dock never mutates state itself). Must never cover the field: the match camera excludes the dock strip.
import '../../styles/components/seedPacketDock.css';
import { el, Disposer } from '../dom.js';
import { have } from '../../app/state.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { GameData } from '../../data/gameData.js' */

/** @typedef {{towers: string[], onPick: (towerId: string) => void}} SeedPacketDockProps */

/** @typedef {{locked: boolean, poor: boolean, sel: boolean}} CardState */

/**
 * Course number the tower's plant unlocks on ("Unlocks at course N"), null when the data has no course req.
 * @param {GameData} data @param {string} towerId @returns {number | null}
 */
function unlockCourse(data, towerId) {
  const plant = data.plants.find((p) => p.unlocksTower === towerId);
  const m = plant?.unlockReq?.match(/^course_(\d+)$/);
  return m ? Number(m[1]) : null;
}

/**
 * @param {SeedPacketDockProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function seedPacketDock(props, deps) {
  const bag = new Disposer();
  /** @type {Array<{id: string, cost: number, root: HTMLButtonElement, pill: HTMLElement, locked: boolean}>} */
  const cards = props.towers.map((towerId, i) => {
    const def = deps.data.tower(towerId);   // unknown ids throw here (fail loudly, like every GameData lookup)
    const locked = !deps.store.get().save.unlocked.towers.includes(towerId);
    const pill = el('span', { class: 'pk-cost' });
    const root = el('button', {
      class: 'pk-card',
      type: 'button',
      'data-tower': towerId,
      disabled: locked,
      'aria-label': deps.t(`towers.${towerId}.name`),
      onclick: () => props.onPick(towerId),
    },
    el('span', { class: 'pk-tw' }, el('img', { alt: '', src: deps.sprites.dataUrl(`tower_${towerId}`) ?? undefined })),
    i < 9 ? el('span', { class: 'pk-key', 'aria-hidden': 'true' }, String(i + 1)) : null,
    pill);
    return { id: towerId, cost: def.cost, root, pill, locked };
  });
  const root = el('div', { class: 'pk-dock' }, ...cards.map((c) => c.root));

  /** Repaint one card's cost pill: Sunlight price, or the lock pill when the tower is not unlocked yet.
   * @param {(typeof cards)[number]} c */
  const paintPill = (c) => {
    if (c.locked) {
      const n = unlockCourse(deps.data, c.id);
      c.pill.replaceChildren(
        el('img', { alt: '', src: deps.sprites.dataUrl('icon_lock') ?? undefined }),
        ...(n != null ? [String(n)] : []),
      );
      c.root.setAttribute('title', deps.t('tower.locked'));
    } else {
      c.pill.replaceChildren(
        el('img', { alt: '', src: deps.sprites.dataUrl('icon_sunlight') ?? undefined }),
        String(deps.format(c.cost)),
      );
      c.root.removeAttribute('title');
    }
  };
  for (const c of cards) paintPill(c);

  /**
   * @param {AppState} s
   * @returns {CardState[]}
   */
  const view = (s) => cards.map((c) => ({
    locked: !s.save.unlocked.towers.includes(c.id),
    poor: !c.locked && have(s, 'sunlight') < c.cost,
    sel: s.match?.placing === c.id,
  }));

  bag.add(deps.store.select(view, (states) => {
    cards.forEach((c, i) => {
      const v = states[i];
      if (!v) return;
      if (v.locked !== c.locked) {          // unlock flips the pill (price <-> lock) and re-enables the card
        c.locked = v.locked;
        paintPill(c);
        c.root.disabled = v.locked;
      }
      c.root.classList.toggle('locked', v.locked);
      c.root.classList.toggle('poor', v.poor);
      c.root.classList.toggle('sel', v.sel);
    });
  }, {
    equals: (a, b) => a.length === b.length && a.every((v, i) => {
      const w = b[i];
      return !!w && v.locked === w.locked && v.poor === w.poor && v.sel === w.sel;
    }),
  }));

  return { el: root, destroy() { bag.dispose(); root.remove(); } };
}