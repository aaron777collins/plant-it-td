# How each plant attacks (visuals + behaviour)

Behaviour (damage, rate, range, effects, projectile speed) comes from `design/balance.json`. The **look** comes from the
art thread's `assets/particles.json`, inlined as `PIT.PARTICLES`:

- `effects`: every particle effect (px at a 64 px tile, seconds, degrees with 0 = right and 90 = down).
- `towerAttacks`: how each plant attacks, plus a plain-English `how` line.

`src/fx/particles.js` interprets both in the same way as the art thread's working demo `/mnt/project-files/assets/attack-demo.html`.
`src/render/renderer.js` draws the sprite parts: projectiles, telegraph, bite frame, status overlays and hit flash.
The code `PRESETS` in particles.js are only fallbacks for names that particles.json doesn't define.

**No particles are baked into sprites** (Aaron's rule). **No magic, only real biology** (Aaron's theme rule): frost is
cold breath, sun is focused sunlight, the Mortar perk is seed shrapnel, never fire.

| Plant | How it attacks | On fire | Projectile (look) | On hit | Status on pest | Tower animation | Tier 3 |
|---|---|---|---|---|---|---|---|
| **Thornling** | Fast single target, hits air. Head squashes and spits a thorn. | `thorn_muzzle` cone along aim | `proj_thorn` 20 px, rotated to heading, `thorn_trail` | `thorn_hit` streaks | none | `recoil` squash | 2 thorns per shot |
| **Sunburst Daisy** | Splash, hits air, **no projectile**. The flower head tilts toward the target for 0.4 s while heat shimmer rises from the spot, then a scorched hotspot flashes where the target stood (focused sunlight, not magic). Fast pests can outrun it. | telegraph `sun_charge`: heat shimmer at the target spot | none (sim `charged_beam`, 0.5 s charge) | `fx_hotspot` sprite (0.3 s, sized to the splash) + `sun_burst` smoke wisps | none | `puff` | bigger splash |
| **Frostmint** | Aura pulse, hits air. Once per cycle a cold ring goes out to its range edge, and every pest inside takes damage and is slowed. | `frost_pulse` ring (radius = range) + flakes | none | none | tint + `fx_frozen` sprite over the body while slowed | `recoil` | 50% slow |
| **Snapjaw** | Melee, ground only. Lunges, swaps to `tower_snapjaw_bite` for about 0.12 s, then one big bite that cracks armor. | none | none (instant) | `chomp` leaves + "CHOMP!" text | armor break (crack overlay: TODO) | `lunge` + bite frame | eats weak non-boss pests (execute) |
| **Pinecone Mortar** | Long-range artillery, ground only. Marks the landing spot, lobs a spinning pinecone, splash on landing. | `mortar_puff` | `proj_pinecone` 22 px, 90 px arc, 540°/s spin, ground shadow, `fx_target` marker at the landing spot | `pinecone_blast`: `fx_explosion` dust cloud + `seed` shrapnel particles + 3 px shake | none | `lob` dip | seed shrapnel zone: soil disc + `seed_shrapnel` pellets for 2 s |
| **Spore Puffer** | Damage over time, ground only. Cap squashes and puffs a spore that drifts to the target and becomes a 3 s cloud. | `spore_puff` | `proj_spore` 26 px | `spore_cloud` (3 s timed emitter) | tint + `fx_poisoned` bubbles above the pest | `puff` | 5 poison stacks |

Ambient (always on): Frostmint `frost_ambient`, Spore Puffer `spore_ambient`.
Build: `build`. Upgrade: `upgrade` (new leaves pop out). Any hit: `pest_hit` + 0.06 s white flash.
Kill: `pest_death`, which uses the `fx_splat` sprite, bits in the pest's colour and a rising `icon_sunlight`, plus "+N" text.
Leak: `pest_reach_end` + 4 px shake. Mole burrow: `dirt`.
Garden: grown plants drip dew (`plant_grown_dew`) because they make Water; the Rain Barrel uses the code presets `barrel_drip` and `barrel_rain`.
Reduce motion: about a third of the particles, and no shake.

## Sim behaviour that matches the art (design thread, synced from balance.json)
- **Frostmint** `attack: "aura_pulse"`, projectile null. Once per cycle it hits every pest in range (ground and air) and slows all of them.
  Code: `towers.update`; impacts are `quiet`, so the `frost_pulse` ring on `td:shoot` is the only visual.
- **Sunburst Daisy** `attack: "charged_beam"`, `chargeSeconds: 0.5`. When it picks a target it charges (heat shimmer at the
  spot), then splashes where the target stood when the charge began, so fast pests can outrun it. The charge is inside the
  fire cycle. Code: `t.charging` in `towers.update`.
- **Projectile speeds** in particles.json (px/s) are only a look reference. The sim uses `balance.json` `projectile.speed`.

## Still to do
- An armor-crack overlay on pests whose armor Snapjaw broke.
- A tier-3 visual on the tower itself.
- Per-shot sound: done by the sound thread via `td:shoot` / `td:impact` (`kind` = tower id).
