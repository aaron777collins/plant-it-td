# Plant It Tower Defense! audio: final set + integration guide

Everything is procedural Web Audio: `sfx.js` (~50 KB, no audio files) synthesises every sound effect, all music and all
"nearby" ambience at play time, so the game stays one offline HTML file. **This set is final**: the owner (Aaron) has
reviewed it. Change it only for integration bugs or on his request.

| File | What |
|---|---|
| `sfx.js` | The module (`PIT.sfx`). Source of truth. The skeleton's `node tools/sync.mjs` copies it to `src/audio/sfx.js`; never edit the copy. |
| `preview.html` | Sound board: every sound, the music, scripted scenes, and a garden + battlefield nearby-sound demo. Artifact: https://claude.ai/artifact/2c7gsYrif2GMDUxHqPXvFk. Rebuild: `node tools/build-preview.mjs`. |
| `demos/*.mp3` | Offline recordings for listening only (not shipped). `nearby_reel.mp3` = the 21 nearby sounds, 4 s each, in the order of `PIT.sfx.nearby.ids()`. |
| `tools/` | `render.mjs` (levels of every one-shot), `near.mjs` (levels of every nearby id at its spec volume), `demos.mjs` (re-record the MP3s). Need Chrome + Playwright + ffmpeg. |

## Rules the sounds follow (Aaron)
- **No magic.** Every tower sound mimics the plant's real mechanism (`plant-it-td/docs/ATTACKS.md`): Thornling = wet turgor-pressure
  "pthk", Frostmint = menthol vapour hiss, Sunburst Daisy = heat-shimmer hiss then sizzle, Snapjaw = leafy chomp, Pinecone Mortar =
  woody stalk whip then the cone cracking open with seeds pattering, Spore Puffer = soft spore "pfff". No zaps, chimes, sparkles or
  synth pads in sound effects or nearby sounds. (Music is just music: leave its style alone.)
- Cozy cartoon feel. Music on by default on every device, at the settings default `music: 0.4`.
- Bees are locked (Aaron): calm cartoon fly-bys, low and muffled like a bee a little way off, random pitch only downward, no wobble.
- Last heart = high two-tone warning chime "dee-no nee-no nee-no", repeating while at 1 heart.

## Already wired (nothing to do)
`main.js` calls `PIT.sfx.bind()` at boot and `PIT.sfx.unlock()` on the first tap (a host may map events itself instead of bind(); everything below the table still applies). `unlock()` also: resumes audio on any later tap/key
(iOS re-suspends), plays a silent buffer inside the first gesture (older iOS), suspends audio while the tab is hidden.

| Event | Sound |
|---|---|
| `td:shoot` {tower} | `shoot_<towerId>` (slightly higher per tier) |
| `td:impact` {kind} | `impact_pinecone_mortar`, `impact_sunburst_daisy`, `impact_spore_puffer` (others silent) |
| `td:hit` {enemy} | `hit`, or `hit_armor` (shell tap) on armored pests |
| `td:kill` {enemy} | `kill_<enemyId>`: aphid pop, caterpillar squish, locust buzz-off, beetle crunch, slug splat, snail shell crack, Mole defeat |
| `td:leak` | `leak` |
| `match:lastHeart` {on} | `last_heart`, then every 4 s (softer) until `{on:false}` / `match:end` |
| `match:heartRestored` | `heart_restored` |
| `td:place` / `td:sell` / `td:upgrade` | `place` / `sell` / `upgrade` (bigger at tier 3) |
| `td:spawn` (boss) | `boss_arrive` + switch to boss music until the wave clears |
| `td:burrow` {down} | `burrow` / `unburrow` |
| `match:wave` / `match:waveCleared` / `match:end` | `wave_start` / `wave_clear` / music stops + `win` or `lose` |
| `garden:planted` / `garden:mature` / `garden:rush` / `unlock:tower` | `plant` / `mature` / `water` / `unlock` |
| `garden:build` / `research:track` / `milestone` | `barrel` / `level_up` / `unlock` |
| `ui:deny` | `deny` |
| `screen` | music: title, garden, mapselect = garden track; match = battle; results = garden after 3 s. Also clears nearby sounds. |
| UI buttons | `click` (called by `ui.js`) |

## TODO(audio) for the implementing AI
1. **Calls the UI still has to make** (`PIT.sfx.play(name, opts)`):
   - Results screen: `play('star', {n: 1|2|3})` as each star pops in; `play('tick', {n: i})` per step of the seed count-up; `play('coin')` when it lands.
   - Match HUD: `play('send_early')` on Send early. Tower panel: `play('open')` / `play('close')`. Settings toggles: `play('toggle')`.
   - Garden: `play('wither')` when a withered plant is shown, `play('compost')` on Compost, `play('drip')` on each Rain Barrel drip particle.
   - Nearby one-shots from particles.json `_how`: `play('bird_splash')` on each bird peck at the birdbath, `play('jaw_reopen')` when the Snapjaw re-opens after a bite,
     `play('bee')` when the pointer moves onto a flying bee (same muffled pass as the hive; muted automatically when `gardenCritters` is off, like `bird_splash`).
2. **Nearby sounds** (spec: `/mnt/project-files/assets/particles.json` → `nearbySounds`, owned by the art thread). On the garden and
   match screens, every frame (or every pointer move + every 100 ms), build an emitter list and call
   `PIT.sfx.nearby.update(listener, emitters)`:
   - `listener` = `{x, y}` of the mouse cursor in world px (64 px per tile), or of the last touch point on mobile. After the finger lifts,
     keep the last touch point for 3 s, then pass `null` (positional sounds fade out).
   - `emitters` = `[{ sound, x, y, radiusPx, maxVolume, positional, active }]`, one per object on screen, copied from the spec entry
     (`sound`, `radiusPx`, `maxVolume`, `positional`). Pests: `sound = perEnemy[enemyId]`, position = the pest.
   - Set `active: false` when the spec's `_how` says the sound is conditional: `bird_chirp` only while a bird is perched;
     `bridge` wood_creak only while a pest is on the bridge; `dirt_rumble` only in the 2 s before a wave spawns from that burrow
     (ramp `maxVolume` up over those 2 s for the swell); `cool_hiss` only while that Frostmint has targets; `petal_rustle` only while
     the Daisy is turning; `spore_soft` while its ambient particles emit; `lawn_wind` (non-positional) always on in the garden.
   - The module applies the rest of the spec: volume = maxVolume × (1 − d/r)², one voice per sound id (closest wins), max 4
     positional voices, ~0.3 s fades, SFX volume scaling.
3. **Settings screen**: add two toggles next to the existing SFX/Music sliders: `settings.nearbySounds` (default on: all nearby sounds)
   and `settings.gardenCritters` (default on: the animals the game spawns, bee_buzz, bird_chirp and the bird_splash and bee one-shots; the Worm Bin's soil_squish stays under nearbySounds only). Add both to the save defaults; strings keys belong
   to the art thread's strings.json. The module reads them every 50 ms, so no other wiring is needed.
4. Don't add volume or pitch logic elsewhere: tune in `sfx.js` (`def(...)` recipes, `NEARBY_TRIM`, `SFX_BASE`, `MUSIC_BASE`) and
   re-run `tools/render.mjs` / `tools/near.mjs` to compare levels.

## API summary
- `PIT.sfx.play(name, opts?)`: opts `{pitch, gain, n, tier}`. Rate-limited per sound, 28-voice cap (priority sounds bypass it).
  `PIT.sfx.list()` = every name.
- `PIT.sfx.music.play('garden'|'battle'|'boss'|null, {delay})`, `.stop(fade)`. Cross-fades; remembered until audio unlocks.
- `PIT.sfx.nearby.update(listener, emitters)`, `.set(id, vol)`, `.stopAll()`, `.ids()` (21 ids from the spec).
- `PIT.sfx.render(...)`, `music.render(...)`, `nearby.render(...)`: schedule on an OfflineAudioContext (tests, recordings).
- Safe to load in Node: without `window`/AudioContext everything no-ops.

## Levels (default settings, measured)
Music averages about −27 dB, a busy battle mix about −21 dB with peaks near −3 dB, all through a compressor on the master.
Nearby loops sit around −35 dB RMS at full proximity, nearby one-shots peak around −18 dB, both below the music and the action.
