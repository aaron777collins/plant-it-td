# Plant It Tower Defense! assets (v1)

Everything is inline SVG/CSS/JSON, so it all embeds in one HTML file.

| File | What it is |
|---|---|
| `sprites.js` | `window.SPRITES = { id: "<svg…>" }`, 175+ sprites. All 64x64 viewBox except `ui_logo` (640x300). |
| `svg/` | Same sprites as individual .svg files. |
| `palette.json` / `palette.css` | Colors, UI color roles, font stacks (`--pit-*` CSS vars). |
| `strings.json` | All player-facing text. `{braces}` are filled in code. |
| `title-screen.html` | Working title screen mock (self-contained). |
| `asset-sheet.html` | Preview of every sprite and the palette. |
| `source/` | Python generators. `python3 source/build.py <outdir>` rebuilds sprites/palette; then `sheet.py`, `title.py`. |

## Sprite ids (`<kind>_<dataId>`)
- `tower_` thornling, sunburst_daisy, frostmint, snapjaw, pinecone_mortar, spore_puffer (side view, sitting in a pot)
- `enemy_` aphid, caterpillar, beetle, locust, garden_snail, slug, mole (side view, **facing left**: flip with `scale(-1,1)` to walk right)
- `proj_` thorn (points right, rotate to heading), sunray, frost, pinecone, spore; `fx_splat`
- `tile_` grass, grass_flowers (variant, sprinkle a few), path (plain dirt fill), buildspot, rock (64x64, tileable)
- Terrain sets for `water`, `sand`, `stone`: `tile_<kind>_<mask>`, mask = sides whose neighbour is the SAME terrain, in n,e,s,w order (`nesw` = surrounded, `es` = top-left corner, `none` = lone pond/patch). `tile_<kind>` = plain full tile.
  Inner corners: after drawing the tile, if both sides next to corner c (ne/nw/se/sw) are the same terrain but the diagonal is not, draw the transparent overlay `tile_<kind>_notch_<c>` on top. Treat `tile_bridge_h/v` cells as water when computing water masks.
- Decor (full tiles, grass underneath, not buildable): `tile_tree`, `tile_bush`, `tile_stump`, `tile_log`, `tile_tallgrass`, `tile_mushrooms`, `tile_flowerbed`, `tile_pebbles`, `tile_boulders`, `tile_rock`; on water: `tile_lilypad`, `tile_bridge_h_<mask>` / `tile_bridge_v_<mask>` (path crossing water; mask = water neighbours n,e,s,w like the water set, so the banks match; `tile_bridge_h` = `_ns`, `tile_bridge_v` = `_ew`). Long bridges: just chain bridge cells; posts are drawn only at the ends that touch land. Count bridge cells as water for water masks and notches.
- `source/demo-map.html` shows a full map built this way (mask + notch logic in ~10 lines of JS).
- Path pieces on grass: `tile_path_h`, `_v`, corners `_ne _nw _se _sw` (letters = the two edges it connects), T-junctions `_t_n _t_s _t_e _t_w` (letter = the branch off a horizontal/vertical), `_cross`. Pick per cell from which neighbours are path.
- Ends of the path (full tiles): `tile_path_start_<dir>` (pest burrow where waves spawn) and `tile_path_end_<dir>` (raised wooden veggie bed the pests want to eat; reaching it costs a heart). `<dir>` = n/e/s/w, the side the path leaves from.
- `plot_<towerId>_0..3` growth of each tower's seed in the garden (0 seeded, 1 sprout, 2 growing, 3 ready)
- `ui_plot_` empty, tilled, seeded, sprout, growing, ready, withered, locked (generic garden plot states)
- `ui_packet_<towerId>` seed packets, `building_rain_barrel`, `ui_logo`
- `icon_` seed, sunlight, water, health, play, pause, fast, settings, sound_on, sound_off, upgrade, sell, lock, wave, close, check, back, damage, range, speed, star, star_empty, trophy, watering_can, trowel, home, garden, map; plus `favicon`

## Usage
```js
const img = new Image();
img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SPRITES.tower_thornling);
```
Pre-rasterize each sprite once to an offscreen canvas at the tile size for speed.

## Guesses to confirm
- Gameplay tips (which towers hit flying) depend on the design doc.
- Upgrade names (3 per tower) assume 3 upgrade levels.
- Display font is a system stack (Arial Rounded / Nunito / Trebuchet), no web font, to keep it single-file and offline.

## Attacks and particles (generated in game, not baked into sprites)
`particles.json` defines how each tower attacks (`towerAttacks`) and every particle effect (`effects`: count/rate, shape, colors, speed, spread, gravity, life, size, rings, screen shake). `attack-demo.html` is a working canvas implementation of all of it (about 150 lines) that the build can copy.
Attack sprites: `proj_*`, `fx_splat`, `fx_explosion` (dust cloud when a cone cracks open), `fx_hotspot` (Sunburst Daisy focused-sunlight spot), `fx_target` (mortar landing marker), `fx_frozen` / `fx_poisoned` (status overlays), `tower_snapjaw_bite` (bite frame).

## Cosmetics
- Pot skins: `window.POT_SKINS` in sprites.js (`terracotta` default, `glazed_blue`, `mossy_stone`, `copper`, `golden_clay`). To skin any tower, replace the default pot colours in its SVG string before rasterizing: `svg.split(POT_SKINS.terracotta.pot).join(s.pot).split(POT_SKINS.terracotta.rim).join(s.rim)`. Preview icons: `ui_skin_<id>` (64x36).
- `icon_blueprint`: blueprint item.
- Garden buildings: `building_` rain_barrel, beehive, drip_irrigation, worm_bin, cold_frame, greenhouse. Decorations: `deco_` scarecrow, birdbath, trellis_arch, sundial.
- Upgrade tracks: `icon_track_power`, `icon_track_reach`, `icon_track_<towerId>` (the tower's special track). Text in strings.tracks.

## Premium UI theme
`theme.css` restyles the build's existing classes (no layout changes): embedded Fredoka (display) + Nunito (body) fonts (SIL OFL 1.1, Latin subsets, ~92 KB), sky-and-hills backdrop, warm paper panels, glossy chunky buttons, garden plots as wooden-framed grass beds with label plates, a hedge backdrop and wood frame around the battlefield, a wooden HUD bar and tray. Build copies it to `assets/css/20-theme.css` so it loads after `10-game.css`.

## v2 additions (Dec 15)
- **Read STYLE_GUIDE.md first.** It defines the premium feel: hard rules, motion specs, the garden scene, biomes, sound feel, the asset index and integration TODOs.
- `biomes.json`: grass recolor, decor tiles, ambient particles and tint for each of the 7 course biomes. Preview: demo-biomes.png.
- Critters: `critter_bee`, `critter_bee_flap`, `critter_bird_perch|peck|fly|fly2`. The Beehive and birdbath art no longer have baked animals. Behavior is in particles.json `critters`.
- particles.json `nearbySounds`: proximity ambient sounds (cursor or touch), with the `nearbySounds` and `gardenCritters` settings.
- New icons: music on/off, info, restart, plus, menu, clock, export, import, copy, boss, critters, overgrowth, compost, target_first/last/strong/close.
- Banners: `ui_banner_victory|defeat|boss` (640x200).
