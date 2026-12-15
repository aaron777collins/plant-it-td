'use strict';
// Tiny pub/sub bus. Systems emit, UI/audio/particles listen. Keeps sim code free of DOM/audio calls.
//
// Canonical events (add new ones here so the list stays discoverable):
//   'save'                       ()                          state was persisted
//   'currency'                   ({key, amount, total})      any wallet change (seeds, water)
//   'garden:planted'             ({plot, plantId})
//   'garden:mature'              ({plot, plantId})
//   'garden:rush'                ({plot, plantId, water})    watering can used
//   'unlock:tower'               ({towerId})
//   'match:start'                ({stageId})
//   'match:wave'                 ({index, total})
//   'match:end'                  ({stageId, won, stars, seeds, wavesCleared})
//   'td:place' / 'td:sell' / 'td:upgrade'   ({tower})
//   'td:shoot'                   ({tower, target})
//   'td:hit'                     ({enemy, damage, x, y})
//   'td:kill'                    ({enemy, reward})
//   'td:leak'                    ({enemy, hearts})
//   'td:spawn'                   ({enemy})                   every pest that enters (sound: Mole sting)
//   'td:burrow'                  ({enemy, down})             Mole goes under (down=true) / pops up
//   'td:impact'                  ({x, y, splash, kind})      projectile lands (kind = tower id)
//   'match:waveCleared'          ({index, bonus})
//   'td:cloud'                   ({x, y, r, duration, kind}) Spore Puffer cloud placed (visual follows the sim)
//   'match:heartRestored'        ({hearts, amount})      perfect wave (no leaks) healed a heart
//   'match:lastHeart'            ({on})                  hearts reached 1 (on) / left 1 or match over (off): heartbeat loop
//   'ui:deny'                    ({reason})                  'sunlight' | 'tile' | 'loadout' … action refused
//   'fx'                         ({preset, x, y, layer})     ask the particle system for a one-off effect
//   'screen'                     ({name})
PIT.events = (() => {
  const map = new Map();
  return {
    on(name, fn) { if (!map.has(name)) map.set(name, new Set()); map.get(name).add(fn); return () => map.get(name).delete(fn); },
    off(name, fn) { map.get(name)?.delete(fn); },
    emit(name, payload) {
      const set = map.get(name);
      if (set) for (const fn of [...set]) { try { fn(payload); } catch (e) { console.error(`[events:${name}]`, e); } }
    },
  };
})();
