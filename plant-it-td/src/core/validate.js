'use strict';
// Data validation. Runs at boot (console warnings, never throws in production) and in tools/selftest.mjs (fails CI).
// Add a rule whenever you add a field the code depends on.
PIT.validate = function (B) {
  const errs = [];
  const need = (cond, msg) => { if (!cond) errs.push(msg); };
  const ids = (arr) => new Set((arr || []).map((x) => x.id));
  const towers = ids(B.towers), enemies = ids(B.enemies), plants = ids(B.plants);

  need(Array.isArray(B.towers) && B.towers.length, 'balance.towers is empty');
  need(Array.isArray(B.enemies) && B.enemies.length, 'balance.enemies is empty');

  for (const t of B.towers || []) {
    for (const k of ['id', 'name', 'cost', 'range', 'fireRate', 'damage']) need(t[k] !== undefined, `tower ${t.id}: missing ${k}`);
    need(t.unlockedBy == null || plants.has(t.unlockedBy), `tower ${t.id}: unlockedBy "${t.unlockedBy}" is not a plant`);
  }
  for (const e of B.enemies || []) for (const k of ['id', 'name', 'hp', 'speed', 'reward']) need(e[k] !== undefined, `enemy ${e.id}: missing ${k}`);
  for (const p of B.plants || []) {
    need(p.growSeconds > 0, `plant ${p.id}: growSeconds must be > 0`);
    need(p.unlocksTower == null || towers.has(p.unlocksTower), `plant ${p.id}: unlocksTower "${p.unlocksTower}" unknown`);
  }
  const C = B.courses || {};
  for (const p of C.pestPool || []) need(enemies.has(p.enemy), `courses.pestPool: unknown enemy "${p.enemy}"`);
  for (const id of C.introWaves?.pool || []) need(enemies.has(id), `courses.introWaves: unknown enemy "${id}"`);
  need(enemies.has(C.boss), `courses.boss "${C.boss}" unknown`);
  need((C.pestPool || []).some((p) => p.fromCourse <= 1), 'no pest available on course 1');
  for (const p of B.plants || []) need(p.unlockReq == null || /^course_\d+$/.test(p.unlockReq), `plant ${p.id}: unlockReq "${p.unlockReq}" should be course_<n>`);
  // Generated courses: sample a few and make sure their waves only use known enemies.
  if (PIT.courses) for (const n of [1, 2, 5, 10, 25]) {
    try { PIT.courses.get(n).waves.forEach((w) => w.spawns.forEach((sp) => need(enemies.has(sp.enemy), `course ${n}: unknown enemy ${sp.enemy}`))); }
    catch (e) { errs.push(`course ${n}: ${e.message}`); }
  }
  need(B.towers?.some((t) => t.unlockedBy == null), 'no starter tower (a tower with unlockedBy: null)');
  return errs;
};
