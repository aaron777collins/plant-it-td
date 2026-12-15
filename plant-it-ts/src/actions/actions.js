// Actions: the ONLY way the UI changes game state. Each action validates through the sim (pure functions returning a
// Result), commits the new save to the store, emits events, and persists. UI code never mutates state itself.
// On failure it emits ui:deny with the reason (UI toasts it; audio plays the deny sound) and returns the Result.
import { todo } from '../core/assert.js';
/** @import { Result } from '../sim/context.js' */
/** @import { TargetMode } from '../types/world.js' */

/**
 * @typedef {object} Actions
 * @property {(plot: number, plantId: string) => Result<any>} plant
 * @property {(plot: number) => Result<any>} rush
 * @property {() => Result<any>} buyPlot
 * @property {() => Result<any>} upgradeBarrel
 * @property {() => Result<any>} buyCompost
 * @property {(researchId: string) => Result<any>} buyTrack
 * @property {(buildingId: string) => Result<any>} build
 * @property {(towerId: string, skinId: string) => Result<any>} setSkin
 * @property {(towerIds: string[]) => Result<any>} setLoadout
 * @property {(courseN: number) => Result<any>} startMatch
 * @property {(towerId: string, tx: number, ty: number) => Result<any>} placeTower
 * @property {(uid: number) => Result<any>} upgradeTower
 * @property {(uid: number) => Result<any>} sellTower
 * @property {(uid: number, mode: TargetMode) => Result<any>} setTargetMode
 * @property {() => Result<any>} nextWave
 * @property {() => Result<any>} quitMatch
 * @property {(patch: Partial<import('../types/save.js').Settings>) => Result<any>} updateSettings
 * @property {() => string} exportSave
 * @property {(code: string) => Result<any>} importSave
 */

/**
 * TODO(actions): implement each action as: read store -> call the pure sim function -> on ok commit + emit + persist
 *   (debounced) -> return the Result. Unit test every action with a fixture GameData and an in-memory backend.
 * @param {import('../app/boot.js').Services} services
 * @returns {Actions}
 */
export function createActions(services) {
  return todo('actions/createActions');
}
