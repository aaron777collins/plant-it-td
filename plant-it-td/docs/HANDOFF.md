# Handoff: everything the final AI needs

**Your job:** build the finished *Plant It Tower Defense!* from these materials. You own all of the complex
implementation, including architecture, rendering, the UI components, state, motion, audio wiring, performance,
testing and deployment. This folder gives you **the rules, the numbers, the art, the sounds, the look, and a full
TODO list**. The code in `plant-it-td/` is a **reference prototype** that proves the rules work. It is not a
spec for how the final code should look (see [REBUILD.md](REBUILD.md)).

The bar is **premium**: fun, polished and tactile, like a top mobile game. Match the art mockups, not the prototype.

## Where to write the code
**`plant-it-ts/`** is the codebase for the final game: modular JavaScript with JSDoc types
(checked by `tsc`), an esbuild pipeline that outputs the single HTML file, lint rules that enforce the architecture,
and tests. Core infrastructure is implemented and tested; everything else is a typed stub (`todo()`) that names the
prototype code to port. Read its `README.md` and `docs/ARCHITECTURE.md` first.

## Read in this order
1. This file (index of every asset).
1b. `assets/STYLE_GUIDE.md`: the premium feel (hard rules, motion specs, garden scene, biomes, sound feel). Mockups win where they differ.
2. `plant-it-ts/docs/ARCHITECTURE.md` (layers, conventions, testing) and `plant-it-ts/docs/TODO-CODE.md` (every stub).
3. [REBUILD.md](REBUILD.md): what to port from the prototype vs rewrite.
4. [TODO.md](TODO.md): every task and every owner decision, phase by phase, through GitHub Pages.
5. Design doc (rules, intent, numbers explained): https://claude.ai/artifact/CMDstv8UBpCuB8EeSokYck
6. [ATTACKS.md](ATTACKS.md) (how each plant attacks) and [DATA_SCHEMA.md](DATA_SCHEMA.md) (data shapes).

All paths below are relative to the repo root (the folder holding `assets/`, `plant-it-ts/`, `plant-it-td/`).

## Data (numbers)
| What | Where | Notes |
|---|---|---|
| All game numbers | `design/balance.json` | Towers, tiers, tracks, enemies, waves, economy, garden, buildings, milestones, courses/entrances, procedural knobs, infinite meta. Never hard-code a number. |
| Player-facing text | `assets/strings.json` | Every label, tower/enemy name, upgrade names + science descriptions, tips, tutorial, tracks, buildings, skins, milestone text. `{braces}` filled in code. |

## Art
| What | Where | Notes |
|---|---|---|
| Every sprite (254) | `assets/sprites.js` (`window.SPRITES`), also `assets/svg/*.svg` | Towers, enemies, projectiles, fx, 131 terrain tiles (water/sand/stone autotile masks + notches, paths, decor), 37 icons, UI, garden plots per tower and stage, buildings, decorations, critters. Id scheme and autotile rules: `assets/README.md`. |
| Pot skins | `window.POT_SKINS` in sprites.js; preview `assets/pot-skins.png` | Milestone cosmetics. |
| Palette + fonts | `assets/palette.json`, `assets/palette.css`, `assets/theme.css` | theme.css embeds Fredoka + Nunito (SIL OFL) as base64. |
| Sprite sheet preview | `assets/asset-sheet.html` | Every sprite and the palette on one page. |
| Generators | `assets/source/*.py` | Rebuild sprites/sheets/mockups; edit here, not the output. |
| Title + loading screen | `assets/title-screen.html` (`?title` skips loading), `title-screen.png`, `loading-screen.png` | Loading grows a sprout as sprites rasterize, ends with "Tap anywhere to start" (unlocks audio). |
| Course biomes | `assets/biomes.json`, preview `assets/demo-biomes.png` | 7 biomes: grass recolour of every tile, extra decor, ambient particles, tint. |
| Status effect look | `assets/status-closeup.png` | Slow, poison, armor break overlays. |

## Premium look (the visual target — copy these PNGs)
**The standard (Aaron): the premium PNG mockups — `assets/premium-match.png` (match), `assets/premium-garden.png` (garden), `assets/premium-before-after.png` (before/after).** The HTML mockups below are **way off** from that standard: use them and the kit CSS as a secondary structure/token reference only — where they disagree with the PNGs, the PNG wins. Aaron's nuance: the PNGs are the goal to START from — the garden's final vision goes beyond `premium-garden.png` (still crude in his eyes); match the baseline, then iterate upward.
Rules and motion specs: `assets/STYLE_GUIDE.md`. Live demos (open in a browser): `assets/match-ui-mockup.html` (battle), `assets/garden-ui-mockup.html` (garden with critters), `assets/title-screen.html` (loading + title), `assets/attack-demo.html` (every attack), `assets/asset-sheet.html` (every sprite), `audio/preview.html` (every sound and music track).

| Screen | Mockup | Kit CSS | Classes |
|---|---|---|---|
| Match (HUD, wave ribbon, seed-packet dock, tower panel, range ring) — **standard: `assets/premium-match.png`** | `match-ui-mockup.html` / `.png` (structure reference only) | `assets/match-ui-kit.css` | `pk-` |
| Garden scene (lawn, patio, beds, progress tags, Finish-now popover, blueprint buildings, tower tracks panel, Defend button) — **standard: `assets/premium-garden.png`** | `garden-ui-mockup.html` / `.png` (structure reference only) | `assets/garden-ui-kit.css` | `pk-g-` |
| Before/after reference | `assets/premium-before-after.png`, `premium-garden.png`, `premium-match.png` | | |
| Map look (terrain, bridges, path ends) | `assets/demo-map-*.png`, `assets/source/demo-map.html`, `path-demo.png`, `end-*.png` | | |
| Milestone rewards | `assets/milestone-art.png` | | |

## Attacks and particles
| What | Where |
|---|---|
| Every particle effect + how each tower attacks (fire, projectile look, impact, pulse, cloud, telegraph, status overlays, ambient) | `assets/particles.json` |
| Live demo of every attack | `assets/attack-demo.html` |
| Interpreter you can port | `plant-it-td/src/fx/particles.js`; explained in [ATTACKS.md](ATTACKS.md) |

## Sound and music (all procedural Web Audio, no audio files)
| What | Where |
|---|---|
| Module: 52 sounds, 3 music tracks (garden, battle, boss), ambient garden sources (bees, birds) with cursor proximity + settings | `audio/sfx.js` (`PIT.sfx`) |
| Event → sound map, volume rules, music switching, **integration checklist (section "TODO(audio)")**: nearby positional sounds, settings toggles, remaining UI sounds | `audio/README.md` |
| Sound board (hear everything) | `audio/preview.html` · https://claude.ai/artifact/2c7gsYrif2GMDUxHqPXvFk |
| Listening renders (not shipped) | `audio/demos/*.mp3` |

## Reference prototype (proves the rules)
| What | Where |
|---|---|
| Playable build | `plant-it-td/dist/plant-it-td.html` (`?debug` for `PIT.cheat`) |
| Sim you can port as is | `plant-it-td/src/td`, `src/gen/course.js`, `src/garden`, `src/core/storage.js` |
| Tests + balance bots | `plant-it-td/tools/selftest.mjs`, `tools/balance-sim.mjs`, results in `docs/balance-sim-*.txt` |
| GitHub Pages workflow | `plant-it-td/.github/workflows/pages.yml` |

## Owner rules that override everything
- One self-contained offline HTML file. No network, CDN or runtime dependencies.
- No magic. Plants work by real biology (frost = menthol cold, sun = focused heat, mortar = seed shrapnel).
- Particles are generated in code, never baked into sprites.
- Courses are generated and infinite (seeded by course number, frozen SALT).
- Saves are in browser storage plus export/import.
- Premium feel everywhere; the garden must look like a garden, never a menu.
