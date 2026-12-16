// Typed adapter around the sound thread's procedural audio module (vendor/sfx.js -> globalThis.PIT.sfx).
// sfx.js is owned by the sound thread: never edit it here. This adapter is the ONLY code that touches PIT.sfx.
//
// sfx.js was written for the prototype and reads two globals; the adapter provides them:
//   PIT.state.settings  -> a live getter onto our store's save.settings (sfx, music, nearbySounds, gardenCritters)
//   PIT.events          -> NOT provided. We do not call sfx.bind(); bindAudio() below maps our typed events instead,
//                          mirroring the "Event -> sound map" table in /mnt/project-files/audio/README.md, including
//                          the lifecycle bind() used to own (music per screen, boss music, last-heart repeat, nearby stop).
// Audio lifecycle (suspend while the tab is hidden, resume on later taps/keys for iOS) lives in sfx.unlock().
// Integration checklist: /mnt/project-files/audio/README.md, section "TODO(audio) for the implementing AI".
import { content } from '../data/content.js';
/** @import { EventBus } from '../core/events.js' */
/** @import { Settings } from '../types/save.js' */

/**
 * @typedef {object} NearbyEmitter
 * @property {string} sound
 * @property {number} x          world px (64 px per tile)
 * @property {number} y
 * @property {number} radiusPx
 * @property {number} maxVolume
 * @property {boolean} positional
 * @property {boolean} active
 */

/**
 * @typedef {object} Audio
 * @property {() => void} unlock      call from the first user gesture
 * @property {(name: string, opts?: {pitch?: number, gain?: number, n?: number, tier?: number, kind?: string}) => void} play
 * @property {(track: 'garden' | 'battle' | 'boss' | null) => void} music
 * @property {(fadeSeconds?: number) => void} stopMusic
 * @property {(listener: {x: number, y: number} | null, emitters: NearbyEmitter[]) => void} nearby
 * @property {() => void} stopNearby
 */

/** Silent implementation for tests and when sfx.js is missing. @type {Audio} */
export const silentAudio = { unlock() {}, play() {}, music() {}, stopMusic() {}, nearby() {}, stopNearby() {} };

/**
 * @param {() => Settings} getSettings
 * @returns {Audio}
 */
export function createAudio(getSettings) {
  const sfx = content.sfx();
  if (!sfx) return silentAudio;
  /** @type {any} */
  const g = globalThis;
  g.PIT = g.PIT ?? {};
  Object.defineProperty(g.PIT, 'state', { configurable: true, get: () => ({ settings: getSettings() }) });
  return {
    unlock: () => sfx.unlock(),
    play: (name, opts) => sfx.play(name, opts),
    music: (track) => sfx.music.play(track),
    stopMusic: (fade = 0.3) => sfx.music.stop(fade),
    nearby: (listener, emitters) => sfx.nearby?.update(listener, emitters),
    stopNearby: () => sfx.nearby?.stopAll(),
  };
}

/** Music per screen (audio/README.md): title, garden, mapSelect = garden; match = battle; results = garden after 3 s. */
const SCREEN_MUSIC = /** @type {const} */ ({ title: 'garden', garden: 'garden', mapSelect: 'garden', settings: null, match: 'battle', results: 'garden' });
const RESULTS_MUSIC_DELAY_MS = 3000;
const LAST_HEART_REPEAT_MS = 4000;
// Snapjaw bite choreography (particles.json towerAttacks.snapjaw.timing): the trap snaps shut on the bite
// (td:impact) and eases back open `shut` s later — that reopen is the jaw_reopen one-shot (audio/README.md item 1).
const SNAPJAW_REOPEN_DELAY_MS = ((content.particles.towerAttacks?.snapjaw?.timing?.shut) ?? 0.3) * 1000;

/**
 * Wire game events to sounds and music. Returns an unbind function.
 * TODO(audio): compare against audio/README.md "Event -> sound map" whenever the sound thread updates it
 *   (impact_<kind> silent kinds, tier pitch curve, td:burrow burrow/unburrow, UI-only calls listed under TODO(audio)).
 * @param {EventBus} events @param {Audio} audio @param {(enemyId: string) => boolean} isBoss
 */
export function bindAudio(events, audio, isBoss) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let musicTimer;
  /** @type {ReturnType<typeof setInterval> | undefined} */
  let heartTimer;
  /** Pending Snapjaw reopen one-shots (cleared on unbind). @type {Set<ReturnType<typeof setTimeout>>} */
  const jawTimers = new Set();
  const stopHeart = () => { clearInterval(heartTimer); heartTimer = undefined; };
  const offs = [
    events.on('screen', ({ name }) => {
      audio.stopNearby();
      clearTimeout(musicTimer);
      const track = /** @type {Record<string, 'garden' | 'battle' | null>} */ (SCREEN_MUSIC)[name];
      if (track === undefined || track === null) return;
      if (name === 'results') musicTimer = setTimeout(() => audio.music(track), RESULTS_MUSIC_DELAY_MS);
      else audio.music(track);
    }),
    events.on('td:spawn', ({ enemy }) => { if (isBoss(enemy.id)) { audio.play('boss_arrive'); audio.music('boss'); } }),
    events.on('td:burrow', ({ down }) => audio.play(down ? 'burrow' : 'unburrow')),
    events.on('match:waveCleared', () => { audio.play('wave_clear'); audio.music('battle'); }),
    events.on('match:lastHeart', ({ on }) => {
      stopHeart();
      if (on) { audio.play('last_heart'); heartTimer = setInterval(() => audio.play('last_heart'), LAST_HEART_REPEAT_MS); }
    }),
    events.on('match:end', ({ won }) => { stopHeart(); audio.stopMusic(0.3); audio.play(won ? 'win' : 'lose'); }),
    events.on('td:place', () => audio.play('place')),
    events.on('td:sell', () => audio.play('sell')),
    events.on('td:upgrade', ({ tower }) => audio.play('upgrade', { tier: tower.tier })),
    events.on('td:shoot', ({ tower }) => audio.play(`shoot_${tower.id}`, { tier: tower.tier })),
    events.on('td:impact', ({ kind }) => {
      audio.play(`impact_${kind}`);
      if (kind === 'snapjaw') {
        const t = setTimeout(() => { jawTimers.delete(t); audio.play('jaw_reopen'); }, SNAPJAW_REOPEN_DELAY_MS);
        jawTimers.add(t);
      }
    }),
    events.on('td:hit', ({ armored }) => audio.play(armored ? 'hit_armor' : 'hit')),
    events.on('td:kill', ({ enemy }) => audio.play(`kill_${enemy.id}`)),
    events.on('td:leak', () => audio.play('leak')),
    events.on('match:wave', () => audio.play('wave_start')),
    events.on('ui:deny', () => audio.play('deny')),
  ];
  return () => {
    clearTimeout(musicTimer);
    stopHeart();
    for (const t of jawTimers) clearTimeout(t);
    jawTimers.clear();
    offs.forEach((off) => off());
  };
}
