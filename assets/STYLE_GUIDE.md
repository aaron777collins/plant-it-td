# Plant It Tower Defense! Style guide (premium feel)

This guide is for the AI that builds the final game. The assets are finished. Your job is to wire them in so the game feels **fun but premium**, which is Aaron's bar. When the guide and a mockup disagree, follow the mockup.

**Visual targets (match these):**
- `match-ui-mockup.html` / `.png`: the in-match HUD, build tray and tower panel.
- `garden-ui-mockup.html` / `.png`: the idle garden hub, including critters.
- `title-screen.html`: the title screen and loading screen (`?title` skips loading). The loading screen grows a sprout as assets rasterize and ends with "Tap anywhere to start", which browsers need before audio can play.
- `attack-demo.html`: how each plant attacks (particles).
- `demo-biomes.png`: the 7 course biomes.
- `asset-sheet.html`: every sprite with its id.

---

## 1. Hard rules (Aaron's calls, never break these)

1. **No magic.** Every plant ability is a real biological or physical process: turgor pressure, focused sunlight, menthol vapor, snap-trap buckling, seed shrapnel and fungal spores. So there are no glows, orbs, sparkles, spell circles, runes, chimes or shimmer sounds. Text, effects and sounds all follow this rule. `strings.json` towers.*.science explains each plant.
2. **Particles are generated in code** from `particles.json`, never baked into sprites. The same goes for critters (bees, birds), which move as sprites driven by code.
3. **The boss is "Mole"** (id `mole`). Never call it "Mole King", and it has no crown.
4. **The garden is one painted scene**, not a tiled lawn. Tiles are for match maps only.
5. **Sounds near things only play near the cursor or finger**, and the player can turn them off (`nearbySounds`, `gardenCritters`).
6. Saves use localStorage plus export/import, with no PWA and no custom domain. Courses are generated and infinite.

## 2. What makes it premium (and what makes it look cheap)

| Premium (do this) | Cheap (Aaron rejected this) |
|---|---|
| Paper panels with a cream gradient, ink outline, 4-6px ink drop "ledge" and soft shadow | Flat rectangles with a 1px border |
| Glossy pill buttons: top highlight, ink ledge, press moves down 3px | Default browser buttons, flat color fills |
| Fredoka for display text and Nunito 800 for body, both embedded in theme.css | System fonts, thin weights |
| Every number has an icon (seed, water, sunlight, heart) | Bare numbers |
| Painted garden: sky, tree line, fence, lit lawn, mulch bed, path | A tile grid of grass with repeating tufts |
| Wood and ribbon headers (pk-ribbon, pk-head) | Plain text titles |
| Motion on everything the player touches (section 5) | Instant pop-in or pop-out |
| Thick ink outlines (#2a1d12) on all art and UI chrome | Outline-less shapes mixed with outlined ones |
| Warm light (radial highlight) plus a vignette over scenes | Even, flat lighting |

The CSS kits already do the static half: `theme.css`, `match-ui-kit.css` (pk-) and `garden-ui-kit.css` (pk-g-). Use their classes; don't restyle them from scratch.

## 3. Color

Source: `palette.json` / `palette.css`. Key roles:

- Ink `#2a1d12` for all outlines, text strokes and button ledges. Never use pure black.
- Paper `#fffaf0` to `#f3e4c4` for panels. Cream `#fff6e0` for text on dark or colored fills.
- Leaf `#4fae45` / `#2f8a3a` for go, confirm, Defend and Water production.
- Sun `#ffc23c` / `#f29a1a` for Sunlight, prices you can afford and highlights.
- Red `#e8484a` for Hearts, danger, can't afford, the boss and sell.
- Frost `#3aa6d0` for Water and info.
- Spore `#9b6bd6` for music and the Spore Puffer.
- Wood `#b97a40` / `#7d4f2a` for headers and frames.
- Currency colors are fixed: Seeds are brown seed, Water is blue drop, Sunlight is sun, Hearts are red.
- Biomes recolor only the grass (see `biomes.json`). UI colors never change per biome.

## 4. Type

- **Display** (titles, numbers in pills, buttons): Fredoka 600-700. Big numbers get a 3-4px ink stroke with `paint-order: stroke`.
- **Body** (descriptions, tags): Nunito 800, warm brown `#7a6244` on paper.
- Sizes at 1280x800: HUD numbers 24, panel titles 22-26, buttons 18-22, body 13-15, tags 13.
- Use sentence case for UI text, except the logo and banners (`ui_banner_*`), which are uppercase.
- Copy comes from `strings.json`. Don't invent new tone: it's playful and short, and it says how things really work.

## 5. Motion (this is most of the "premium")

Use the same easing everywhere: `cubic-bezier(.34,1.56,.64,1)` (soft overshoot) for things that appear, and `ease-out` for things that leave.

- **Buttons:** hover raises 2px (120ms). Press moves down 3px and the ledge shrinks to 1px (60ms). Release springs back. Pressing plays the `ui_click` sfx.
- **Panels and popups:** they appear with scale .9 to 1 plus a fade (180ms, overshoot) and close with scale to .95 plus a fade (120ms). The garden popup grows from its arrow.
- **Numbers:** currencies tick up over 400ms. On a gain, the pill bumps (scale 1.08, 150ms) and a small "+12" floats up from the source in the currency color.
- **Collect fly-to:** water and seeds collected in the garden fly to their HUD pill along a curve (500ms), 3-8 icons staggered 40ms apart.
- **Placing a tower:** it drops in from 10px above with squash (1.15x/.85y) then stretch (.95/1.05) then settles (220ms), with the `build` particles and a dust ring.
- **Upgrading:** a quick squash and the `upgrade` particles. The pot rim flashes cream for 1 frame. There's no glow.
- **Status effects are drawn in code, not sprite overlays** (see `attack-demo.html` close-up):
  - Poisoned: one `fx_spore` per poison stack circles the pest, sheds spores, and gives a light purple tint.
  - Chilled (menthol): blue tint, shiver and cold-breath puffs. There is no ice.
  - Sunlight: a cone plus a spot that shrinks to a point, then a flash and the `fx_scorch` decal.
  - Snapjaw: idle open, then `tower_snapjaw_open` (0.08s), then `tower_snapjaw_bite` (0.3s), then reopen.
- **Pest hit:** a white flash for 1 frame (sprite filter brightness 2), a 2px knockback in the travel direction, and a small damage number (Fredoka 14, cream with ink stroke) that rises 18px and fades over 600ms. Crits and big hits are 20px and orange.
- **Pest death:** `pest_death` particles, a small hop and fade (200ms), then seeds pop out and fly to the HUD.
- **Boss:** `ui_banner_boss` slides in from the top (overshoot) with the `dirt_rumble` sound and a shake of 4px for 400ms, then slides out after 1.6s. The boss HP bar sits under the wave ribbon.
- **Screen shake:** a max of 6px, it decays in 250ms, and a settings toggle turns it off.
- **Idle life:** towers breathe (scale y 1 to 1.03, 2.4s, random phase). Garden plants sway (rotate ±2deg around the pot base, 3s). The Defend button pulses its shadow every 3s when a match is ready. Nothing on screen should sit perfectly still.
- **Screen change (garden to match):** a 350ms wipe with a leaf-shaped mask or a soil-colored iris. Don't use a hard cut.
- **Reduced motion:** with the OS setting or `reduceMotion` on, keep fades, drop shake, squash and idle sway.

## 6. Garden scene

Follow `garden-ui-mockup.html`. The layers, from back to front:
1. Sky gradient.
2. Two tree lines.
3. Picket fence.
4. Lawn gradient with mowing stripes.
5. Gravel path.
6. Mulch bed with bark flecks.
7. Raised beds.
8. Buildings and decorations.
9. Critters.
10. Warm light and vignette.
11. UI.

- Beds are 136px with a 20px gap, and their sprites overflow 12px so the plants pop.
- Locked buildings are dashed "blueprint spots" with a blueprint badge and "Name · Course N". When they unlock, the spot becomes the building with the build animation.
- Critters (`particles.json` → `critters`):
  - **Bees** drift lazily (slow, calm, never darting) between the Beehive door and grown plants: forage, hover with `bee_pollen`, return.
  - **A resident sparrow** is always at the birdbath (Aaron's rule: never zero birds). It perches, pecks (with `bird_splash`) and hops between rim spots, and a second bird visits now and then.
  - Sprites face left; mirror them when they move right. Wing frames alternate at the fps given. `gardenCritters` turns them all off.

## 7. Match map

- Tiles are 64px; draw them at 65.5px to hide seams. Terrain autotiles with `tile_<water|sand|stone>_<mask>` plus notch overlays. Bridges use `tile_bridge_<h|v>_<mask>`. The start is a burrow (`tile_path_start_<dir>`) and the end is the veggie bed (`tile_path_end_<dir>`).
- **Biomes** (`biomes.json`): rasterize each tile once per biome with the 3 grass colors swapped. Scatter that biome's `decor` tiles, run its `ambient` effect over the map, and use its `tint` for the area around the map and for the course card.
- Use the range ring style from `icon_range`: dashed frost circle, 15% fill. Placement ghost: the tower at 60% alpha with a green ring, or red if blocked.
- Target modes use `icon_target_first|last|strong|close` in the tower panel.
- End of match: `ui_banner_victory` or `ui_banner_defeat` drops in, then the star medals pop in one by one (150ms apart, with a sound for each).

## 8. Sound feel

- `sfx.js` is owned by the sound thread. Nearby sounds follow `particles.json` → `nearbySounds` (radius, falloff, max 4 voices, one voice per id).
- Everything sounds like a real garden: wood, clay pots, water, leaves and insects. There are no synth sparkles.
- Music is on by default, including on mobile. The heartbeat plays at 1 Heart.

## 9. Asset index

Everything is in `sprites.js` (`window.SPRITES`, plus `window.POT_SKINS`). Look at `asset-sheet.html` for each id.

- **Towers:** `tower_<id>` and `tower_<id>_<tier>`. Plants in beds: `plot_<id>_<stage>`. Seed packets: `ui_packet_<id>`.
- **Pests:** `enemy_<id>`, facing left. The boss is `enemy_mole`.
- **Effects:** projectiles and fx (`fx_*`). These are support sprites only; the looks themselves are particles.
- **Tiles:** grass and decor, the path set, terrain sets, bridges, and biome decor (`tile_cabbage`, `tile_carrots`, `tile_seed_tray`, `tile_pot_stack`, `tile_fruit_tree`, `tile_fallen_apples`, `tile_compost_pile`, `tile_peels`, `tile_hedge`, `tile_bramble`, `tile_rotten_log`, `tile_fern`).
- **Garden:** `building_*`, `deco_*` and `critter_*` (`critter_bee`, `critter_bee_flap`, `critter_bird_perch|peck|fly|fly2`).
- **Icons:** currencies, controls (play, pause, fast, speed, settings, back, close, home, menu, plus, info, restart), sound and music on/off, the save actions (`icon_export`, `icon_import`, `icon_copy`), `icon_clock`, `icon_boss`, `icon_critters`, `icon_overgrowth` and `icon_compost` for the infinite meta, the upgrade tracks `icon_track_*`, the target modes `icon_target_*`, and `icon_blueprint`.
- **UI art:** `ui_logo` (640x300; its text is converted to paths, so it renders in Fredoka even inside an img), the banners `ui_banner_victory|defeat|boss` (640x200), plots, packets and pot skins `ui_skin_*` (64x36).
- **Data:**
  - `particles.json`: towerAttacks, effects, critters and nearbySounds.
  - `biomes.json`.
  - `strings.json`: all text, including the settings labels for `gardenCritters` and `nearbySounds`.
  - `palette.json`.

## 10. Integration TODOs for the final AI

- [ ] Sync `biomes.json` like `particles.json` and inline it as `PIT.BIOMES`. Recolor tiles per biome and scatter the biome decor in the generator.
- [ ] Add the biome ambient particles. Note the `screen: true` effects with `sway`, `spin` and `jitter` fields.
- [ ] Add the critter system (bees, bird) in the garden from `particles.json` → `critters`, with the `gardenCritters` setting.
- [ ] Add the nearby-sound system from `nearbySounds`, with the `nearbySounds` setting. The listener is the cursor or the last touch point.
- [ ] Add the settings rows: Garden critters, Nearby sounds, Screen shake, Reduce motion, Music and SFX volume (`icon_music_on/off`, `icon_sound_on/off`).
- [ ] Use the export/import icons in the save section.
- [ ] Show the boss intro banner and boss HP bar. Show the victory and defeat banners with the star medal sequence.
- [ ] Add the target-mode icons to the tower panel.
- [ ] Add every motion spec in section 5, then check each screen against the mockups at 1280x800 and on a 390x844 phone.
- [ ] Definition of done for "premium": no system fonts anywhere, every button has hover, press and disabled states, every currency change animates, no screen has zero moving things, and nothing shows a glow, sparkle or other magic.
