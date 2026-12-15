# Plant It Tower Defense! — start here

> **⚠ UI STANDARD (Aaron, 2026-12-15) — READ BEFORE BUILDING ANY SCREEN.**
> The goal is the **premium PNG mockups**: `assets/premium-match.png` (match), `assets/premium-garden.png`
> (garden), `assets/premium-before-after.png` (before/after), plus `assets/title-screen.png`,
> `assets/loading-screen.png`, `assets/status-closeup.png`. The HTML mockups (`match-ui-mockup.html`,
> `garden-ui-mockup.html`, `title-screen.html`) are **WAY OFF** from that standard — any plan that pointed
> at them was wrong. Use them (and the kit CSS) only as a secondary structure/token reference: where they
> disagree with the PNGs, **the PNG wins**. Open the PNGs first and match them.
> **Aaron's nuance:** these PNGs are the GOAL TO START from — and the garden's final vision goes *beyond*
> `premium-garden.png` (he considers it still crude). Hit the PNG baseline first, then iterate upward;
> don't treat the PNGs as a ceiling.

Final AI:
1. Read `plant-it-td/docs/HANDOFF.md`. It indexes every asset, sound, mockup and data file.
2. Write the game in **`plant-it-ts/`**: modular JavaScript with JSDoc types that compiles into one offline HTML file.
   Read its `README.md` and `docs/ARCHITECTURE.md` (layers, conventions, testing) before writing code.
3. Work through `plant-it-td/docs/TODO.md` (features and owner decisions) and `plant-it-ts/docs/TODO-CODE.md` (stubs).

- `design/balance.json`: all numbers
- `assets/`: sprites, strings, theme, particles, premium UI kits + mockups (match, garden)
- `audio/`: procedural sounds + music (`sfx.js`); integration steps in `audio/README.md` "TODO(audio)"
- `plant-it-td/`: reference prototype (rules proven and tested; port the sim, rebuild the UI)
- `plant-it-ts/`: the final codebase scaffold
