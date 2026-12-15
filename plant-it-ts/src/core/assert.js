// Small runtime guards. Use these instead of silent fallbacks: a bad id should fail loudly in dev.

/**
 * Marks unimplemented code. Every call is also listed in docs/TODO.md under its module.
 * @param {string} what  short description, e.g. 'sim/td/towers.update'
 * @returns {never}
 */
export function todo(what) {
  throw new Error(`TODO: ${what} is not implemented yet (see docs/TODO-CODE.md)`);
}

/**
 * @param {unknown} cond
 * @param {string} message
 * @returns {asserts cond}
 */
export function assert(cond, message) {
  if (!cond) throw new Error(`Assertion failed: ${message}`);
}

/**
 * Exhaustiveness check for switch statements over unions.
 * @param {never} value
 * @returns {never}
 */
export function unreachable(value) {
  throw new Error(`Unreachable: ${JSON.stringify(value)}`);
}
