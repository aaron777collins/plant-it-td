// Offline earnings: Water accrued while the game was closed, capped (Aaron: 24 h = garden.offlineCapSeconds).

/**
 * @param {{savedAt: number, now: number, waterPerSecond: number, capSeconds: number}} p
 * @returns {{seconds: number, water: number, capped: boolean}}
 *   seconds actually credited; `capped` lets the welcome-back card say "capped at 24 h".
 */
export function offlineEarnings({ savedAt, now, waterPerSecond, capSeconds }) {
  const away = Math.max(0, (now - savedAt) / 1000);
  const seconds = Math.min(away, capSeconds);
  return { seconds, water: Math.floor(seconds * waterPerSecond), capped: away > capSeconds };
}
// TODO(garden/offline): plants that matured while away count only from their maturity time (the prototype's
//   selftest "offline" case: away cap + 12 h, plot matured 60 h earlier, expect 24 x hourly rate).
