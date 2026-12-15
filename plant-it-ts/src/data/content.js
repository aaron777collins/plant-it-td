// The single place that touches build-time globals and vendored JSON. Everything else receives these values.
// sprites.js and sfx.js are classic scripts inlined by tools/build.mjs before the bundle.
import balanceJson from '../../vendor/balance.json';
import stringsJson from '../../vendor/strings.json';
import particlesJson from '../../vendor/particles.json';
import biomesJson from '../../vendor/biomes.json';
/** @import { Balance } from '../types/balance.js' */
/** @import { BiomeData, ParticleData, SpriteTable, StringTable } from '../types/content.js' */

/** @type {any} */
const g = globalThis;

export const content = {
  balance: /** @type {Balance} */ (/** @type {unknown} */ (balanceJson)),
  strings: /** @type {StringTable} */ (stringsJson),
  particles: /** @type {ParticleData} */ (/** @type {unknown} */ (particlesJson)),
  biomes: /** @type {BiomeData} */ (/** @type {unknown} */ (biomesJson)),
  /** @returns {SpriteTable} */
  sprites: () => g.SPRITES ?? {},
  /** @returns {Record<string, Record<string, string>>} */
  potSkins: () => g.POT_SKINS ?? {},
  /** The sound thread's PIT.sfx module (typed in src/audio/audio.js). */
  sfx: () => g.PIT?.sfx ?? null,
};
