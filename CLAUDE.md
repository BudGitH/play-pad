<!-- brain-version: 4 -->

# PlayPad — Project Brain

> A colourful little hub of quick, playable browser mini-games.

PlayPad is a static, build-free web hub that presents a growing catalog of bite-size browser games behind one branded front door. It is styled with Material Design 3 and runs from the file system or any static host — no install, no backend. It launches with one game, Colour Rush, and is built so new games drop in with a one-line change.

> This file is **auto-loaded at the start of every Claude session**. It is the orchestrator: it tells you what to read, how to build, and how to keep itself current. Treat its protocols as standing instructions, not suggestions.

**New here? 30-second orientation:** this project keeps its knowledge in `docs/` and builds every feature through a short loop (below). To start: read the four files in the next section, then follow "How we build every feature." All the depth — tiers, design, QA, the review panel — is pulled in _only when a feature needs it_; you don't have to learn it up front. **Project tier:** Standard (public open-source, MIT).

---

## ⚡ Start of session — read these first

Before doing any work, read in order:

1. `docs/PROJECT.md` — vision, users, scope (the **why**)
2. `docs/ARCHITECTURE.md` — current map of the app (the **what / where**)
3. `docs/LEARNINGS.md` — gotchas not to repeat (the **lessons**)
4. `docs/IDEAS.md` — backlog / what's next (the **next**)

Skim as needed: `docs/WORKFLOW.md` (how we build), `docs/DESIGN-SYSTEM.md` (how it looks), `docs/PRODUCT-PANEL.md` (the review panel), `docs/CODE_QUALITY.md` (the standard), `docs/findings-ledger.md` (recurring issues), `docs/DECISIONS.md` (why things are the way they are).

---

## 🛠️ How we build every feature — the self-contained loop

The full procedure is in `docs/WORKFLOW.md`. **Do not skip phases — the discipline is the point.**

1. **REQUIREMENTS** — copy `features/_TEMPLATE/` to `features/<feature-name>/` (see `features/_EXAMPLE/` for a worked example) and fill `requirements.md`: acceptance criteria + business requirements + target personas + feature tier. The **Senior Tech Lead** does a quick feasibility check (advisory).
   - **1b — DESIGN (UI changes only):** small tweaks → a lite check against `docs/DESIGN-SYSTEM.md`; significant UI → **4 concrete HTML mockup options** in `features/<name>/mockups.html`, the **Design Roundtable** weighs them, and **you choose**. See `docs/WORKFLOW.md`.
2. **TESTS** — fill `test-plan.md` and write the actual tests that encode "done". Tests come _before_ the implementation is finished.
3. **IMPLEMENT** — build until the tests pass, strictly following `docs/CODE_QUALITY.md`.
4. **QA — recursive multi-lens panel.** Spawn a **panel of independent QA agents in parallel**, one per dimension:

   - **ACCURACY** — does it produce correct output? (calculations, edge cases, business rules)
   - **QUALITY** — does it meet `CODE_QUALITY.md`? (naming, comments, tests, complexity)
   - **COMPLIANCE** — audit trail, PII handling, required docs, the four-tier comment system
   - **RISK** — security: injection, authn/authz, secrets, input validation at trust boundaries

   Hand each agent the `requirements.md`, `test-plan.md`, and the slice of `CODE_QUALITY.md` for its lens. Each returns classified findings (severity × dimension). **Merge + dedupe** them into `features/<feature-name>/qa-report.md` (the Post-Run Findings Report). If anything blocks (any CRITICAL/HIGH), **FIX and re-spawn the panel.** Loop until the report is clean. _The panel is the pipeline — no external CI is required._

5. **PRODUCT & UX VALIDATION.** After technical QA passes, prove the feature is _worth shipping_. Spawn — from `docs/PRODUCT-PANEL.md` — the **Senior PM** (does it meet the business requirement? → `PASS`/`NEEDS_REVISION`, loop until PASS), then the feature's **1–3 target personas** (do they complete their goal, is it worth it, would they return? — scoring **baseline / value / satisfaction**). Any baseline/value-blocking critical goes to a **round table** (PM + UX designer + the raising persona) → plan → fix (back to step 3) → re-validate. Record in `features/<feature-name>/product-validation.md`. **Gate:** baseline **and** value must be met (satisfaction is scored, not gated); the round table is capped at **3 rounds**, then escalates to you. _Personas reason from requirements + code + screenshots; if a preview is running, one driver captures it for them — no external tool is required._
6. **CAPTURE** — record what you learned and update the brain (next section).

---

## ♻️ End of work — keep the brain current (the recursive part)

After any meaningful change, **before you finish**:

- **Update `docs/ARCHITECTURE.md`** if structure, data model, or flow changed. Keep it a **MAP that links to code** — an overview, not a copy. Prune stale lines. Target **< ~150 lines**.
- **Append to `docs/LEARNINGS.md`** any non-obvious gotcha: `date · area · lesson · how to apply`. No duplicates.
- **Append to `docs/DECISIONS.md`** any non-obvious choice: `what · why · alternatives rejected`.
- **Update `docs/findings-ledger.md`**: increment recurrence counts for repeat findings and apply escalation (**2× = ticket, 3× = tech-debt priority, 4× = STOP-SHIP**).
- **Update `docs/IDEAS.md`**: move shipped ideas out; add the non-blocking value/satisfaction feedback from the persona panel as future improvements.
- **Check `_redirects` for new dev files.** Cloudflare deploys the whole repo root, so any new top-level file or folder, or any non-game file inside `games/<slug>/` (notes, configs, docs), is publicly served on the live site. When a change adds one, **ask the user** whether to add it to `_redirects` (redirect to `/`). Never block what the site needs (pages, scripts, styles, icons, game assets) or the licence and credit files.

> **RULE:** every brain doc is an **OVERVIEW**. Link to detail; never inline large code or dumps. If a file bloats, consolidate it.

---

## 🤖 Subagents — routing rule (mandatory)

Whenever a task needs subagents (including the Phase 4 QA panel and Phase 5 product panel), follow `docs/AGENT-ORCHESTRATION.md`: you orchestrate; subagents run **only** on Haiku 5.5 or Sonnet 5.6 with `model` + `effort` passed explicitly on every spawn (never Opus, never defaults); use the routing table and escalation ladder; every brief has a done check; subagents return the ~150-word Result / Changes / Findings / Blockers format; run the quality gates before accepting output. If a model alias resolves to another version or is unavailable, stop and tell the user — no silent fallback.

---

## 🧭 Standards

- `docs/CODE_QUALITY.md` — the non-negotiable code-quality + security standard. Read it before writing code.
- `docs/CONVENTIONS.md` — project-local stack, naming, style, and the **dev commands** QA runs.
- `docs/DESIGN-SYSTEM.md` — how the product looks: tokens, components, accessibility floor. Read before any UI work.
- `docs/PRODUCT-PANEL.md` — the **review panel**: the Senior PM, Senior UX Designer, Senior Tech Lead, and the user personas that validate features.
- `docs/ENFORCEMENT.md` — which quality rules are wired to tools vs reviewed by eye. QA's QUALITY lens reads this first.
- `docs/PR-STANDARD.md` — how changes are proposed, reviewed, and merged (every change lands via PR to `main`).
- `CONTRIBUTING.md` — the human contributor guide (public repo).

---

## 🗺️ File map

> Keep this current via the maintenance step. Pointers to the key code, not a full listing.

- **Hub / catalog:** `index.html` (featured game, filter chips, grid, best/new badges — renders from the registry) · `games.js` (`window.GAMES` — add a game here; optional `tagline`/`added`/`best`) · `scripts/theme.js` (light/dark choice, applied before paint; games opt in with one `<script>` tag) · `scripts/viewport.js` (visible height → `--pp-app-h`; every game shell sizes to it so Start / Submit are never off-screen).
- **Design system:** `styles/tokens.css` (MD3 tokens, light+dark) · `styles/base.css` (components, the rail).
- **Games:** `games/<slug>/index.html` — today `games/colour-rush/`, `games/snap/`, `games/claw-catch/` (solo, Canvas), `games/super-decoder/` (solo, DOM logic), `games/sunset-stride/` (solo, 3D Three.js, formerly Neon Rush — vendored `three.min.js` r147 + `GLTFLoader.js` + CC0 `assets/` (GLB runner + dogs, photo textures, lo-fi music; SFX + particles are generated in code) + a game-local `CLAUDE.md`; first game to persist to localStorage and first with vendored assets). `games/sparkle-salon/` (solo, kids' make-up, layered SVG + paint canvases) · `games/brick-buddies/` (solo, 2D block house/room builder, Canvas) · `games/kampung-quest/` (solo, 3D open-world Singapore neighbourhood + Makkah / Madinah; the one multi-file game: ~470 scripts in `js/{data,sim,figures,world,game}` under `window.KQ`, three.js r147, CC0 textures, CC BY-SA azan; game-local `CLAUDE.md` = the contract, module map and hooks). Feature records: `features/kampung-quest/` (base game), `-improvements/`, `-crowd/`, `-realism/` (guided tawaf, tailor, vehicles, 2x crowd, Makkah outskirts and camels) , `features/kampung-quest-homes/` (PLAY-016, 2026-12-19: HDB + Makkah homes with lift, sleep, wardrobe variety, home meals + family; Dani humanoid hero; humanoid NPCs; HUD declutter PLAY-017; sit / eat / ride polish) and `features/kampung-quest-playability/` (PLAY-014, 2026-11-28: full map + Go here, rideable camels / horses / ponies, boy or girl hero, vehicle life + traffic + bus, minimisable cards, Say hi + world events + missions, brighter looks, iPad boot, one fixed Action control; `requirements.md`, `test-plan.md`, `notes-<area>.md`). Both are single self-contained files with synthesised audio; deep AC probes live in `features/<slug>/probe.mjs`. Sparkle Salon v2 (`features/sparkle-salon-v2/`: art, iPad performance, calm sound, UX S1-S8 = iPad side bar, heart meter, pointing-hand demo, picture client card, photo-first results, sticker drag, **My Album** from saved recipes; spec `tests/sparkle-salon-v2.spec.mjs`). Brick Buddies' first run is guided (picture how-to + `?` chip, pre-built hut, coach line; `features/brick-buddies-onboarding/`). v2 (`features/brick-buddies-v2/`): one touch joystick, pinch / pan / recenter, goal chip + folded block tray, tap-to-preview-then-place, Goals / Open play, colour tints, juice, softer rain, wandering buddies; its Playwright spec is `tests/brick-buddies-v2.spec.mjs`. Hero body (`features/kampung-quest-hero-model/`, PLAY-020, 2026-12-21): the boy and girl are Blender-modelled (`js/figures/hero-body.js` + generated `hero-body-data.js`; generator and brain in `models/`). NPC body (`features/kampung-quest-npc-model/`, PLAY-022, 2026-12-21): the cast, guides, helpers, actors and home family share the heroes' skull, shoulders and scaled limbs (not Dani). Dani (`features/kampung-quest-dani-v2/` PLAY-024, `features/kampung-quest-dani-default/` PLAY-027, 2026-12-22): one skinned Blender mesh with ankles on the same rig, the default hero, in every outfit (`js/figures/dani-body.js`, `dani-look.js`, `dani-cloth.js`, `dani-wear.js`, `dani-extras.js`, `gait-dani.js`, generated `dani-body-data.js` via `tools/pack.py`; specs `tests/kampung-quest-dani-v2.spec.mjs`, `-dani-default.spec.mjs`); Iqbal retired; phone wardrobe rebuilt. Villagers (`features/kampung-quest-villagers/`, PLAY-028, 2026-12-22): ten extra people with 41 looks, one kit bent per person (`js/figures/villager-{kit-data,builds,mesh,face,paint,rig,cast}.js`, `js/sim/villagers.js`, `js/game/villagers.js`; `villager-kit-data.js` and `villager-builds.js` are generated by `models/kit.py` and `tools/fit.mjs`; spec `tests/kampung-quest-villagers.spec.mjs`). Since the second round the cast, the crowd and the boy and girl heroes draw the same kit (`folk-*.js`, `crowd-body.js`, `hero-look.js`, `hero-wear.js`; spec `tests/kampung-quest-hero-kit.spec.mjs`); only Dani has a mesh of his own. Wardrobe variety (`features/kampung-quest-wardrobe-variety/`, PLAY-030, 2026-12-23): `js/sim/wardrobe-more.js`, `js/figures/dress-more.js`, `dani-trims.js`; spec `tests/kampung-quest-wardrobe-variety.spec.mjs`. Helmets (`features/kampung-quest-helmets/`, PLAY-031, 2026-12-23): `js/figures/helmets.js` (also `F.Hats`, the one list of hats) + generated `helmet-data.js`; spec `tests/kampung-quest-helmets.spec.mjs`. Vehicles (`features/kampung-quest-vehicle-models/`, PLAY-032, 2026-12-23): BYD Seal, Toyota Alphard, Toyota Dyna, SG Bus and Suzuki V-Strom traced from the owner's sheets, 58 colour sets, driven by every hero (`js/figures/vehicle-{traced,traced-specs,build,moving}.js`, generated `vehicle-data-*.js` / `vehicle-atlas-data.js`, `js/data/vehicle-colours.js`, `js/game/drive-fit.js`; models in `models/*_model.py`; spec `tests/kampung-quest-vehicle-models.spec.mjs` with `tests/kq-vehicle-{fit,town}-probe.mjs`). Modelled world (`features/kampung-quest-environment/`, PLAY-033, 2026-12-24): buildings, stations, shops and amenities modelled in Blender after photographs (`models/*_set.py` + `pack.py` → generated `js/world/env-data-*.js`), two new districts (Gelam Bay, Hijaz quarter with a fast train), furnished shops and cooking stalls, buying, visits in every shop, a clinic and a barber, playgrounds; map in the game's `CLAUDE.md`; specs `tests/kampung-quest-{environment,shops,playground,visits,clinic}.spec.mjs`. Start-up (`features/kampung-quest-startup/`, PLAY-039, 2026-12-25): Start comes before the whole town is built; `js/data/files.js` + generated `file-tables.js` (`npm run kq:files` after adding a data file), `js/world/stream.js`, `js/game/{warm,boot-stream}.js`; spec `tests/kampung-quest-startup.spec.mjs`, which also holds the budget of what comes before Start (PLAY-041). Navigation and menus (`features/kampung-quest-navigation/`, PLAY-034, 2026-12-25): `js/sim/nav-route.js`, `js/game/nav-guide.js`, `js/game/sheet-scroll.js`, padded prayer mat; specs `tests/kampung-quest-{navigation,menus}.spec.mjs` with `tests/kq-menu-audit.mjs`. Missions on the move (`features/kampung-quest-missions-go/`, PLAY-035, 2026-12-25): drives, races, chases, a passenger, stars and best times, the party at the end of every mission (`js/sim/{course,missions-go}.js`, `js/game/{course-look,mission-course,mission-chase,mission-lift,mission-party}.js`, `party.css`; spec `tests/kampung-quest-missions-go.spec.mjs`). Two towns (`features/kampung-quest-towns/`, PLAY-036, 2026-12-25): Pasir Ris (from open map data; Block 483 is the default home and the start of a new game) and Ta'if (cable car); specs `tests/kampung-quest-{pasir,taif}.spec.mjs`. Homes and lifts (`features/kampung-quest-home-makeover/`, PLAY-037, 2026-12-25): lift with pressed storeys, furnished flats, ten things to do at home that stay after a reload (`js/sim/{lift,home-state}.js`, `js/world/home-{lift,place,things}.js`, `js/game/{lift-ride,lift-pad,home-play,home-draw}.js`; models `lift_set.py`, `corr_set.py`, `home_set.py`; specs `tests/kampung-quest-{lift,home-play}.spec.mjs`). MRT (`features/kampung-quest-mrt/`, PLAY-040, 2026-12-25): the train of today with moving straps, live displays, people aboard, four stations of their own (`js/world/centre-train*.js`, `centre-mrt*.js`, `js/game/{mrt,train-people}.js`; models `r151_set.py`; spec `tests/kampung-quest-mrt.spec.mjs`). Menus (`features/kampung-quest-menus/`, PLAY-038, 2026-12-25): station-sign look `signs.css`, `js/game/ui-{line,boards}.js`, pictures `js/data/menu-pics.js` + `assets/menu/` (a new mission needs a row there); specs `tests/kampung-quest-{signs,menus}.spec.mjs` with `tests/kq-menu-sheets.mjs`, `tests/kq-contrast-probe.mjs`. **Making or changing any character model: read `features/kampung-quest-hero-model/models/CHARACTER-RECIPE.md` first** (reference sheet to playable character, step by step, with the traps) and `MODELING.md` beside it (house rules). Quality pass (`features/kampung-quest-quality/`, PLAY-018, 2026-12-20): real-scale figures, MRT concourse + moving escalators (`js/world/escalator.js`, `centre-mrt-hall.js`, `js/game/escalator-ride.js`), home TV / parent cooks a free meal (`home-tv.js`, `home-cook.js`, `home-route.js`), screen wake lock (`wake.js`), `F.refreshRig`. (Reference-only, never shipped: `Old prototype/`.)
- **Brand / deploy:** `icons/` · `manifest.webmanifest` · `_headers` · Cloudflare Pages Git integration (auto-deploys `main`; previews off).
- **Tooling / CI:** `package.json` (dev-only) · `eslint.config.mjs` · `.prettierrc.json` · `tools/secret-scan.mjs` · `tools/lint-ratchet.mjs` + `tools/lint-baseline.json` (max-lines / max-depth / jsdoc counts) · `tools/check-commented-code.mjs` · `tools/check-sim-tested.mjs` (= `npm run test:kq`, coverage gate on KQ `js/sim`) · **`tools/ci-legs.mjs` (which spec / probe runs in which CI job: add every new spec here)** + `tools/run-ci-leg.mjs` (`npm run ci:leg -- <id>`) + `tools/check-ci-legs.mjs` (every test in exactly one leg; names what may be nightly-only) + `tools/ci-rebalance.mjs` (`npm run ci:rebalance -- <run ids>`: weights without runner speed, proposed legs) · `tools/ac14-harvest.mjs` + `tests/kq-frame-calibration.mjs` (AC-14 frame time judged relative to the runner, `features/kampung-quest-ac14-calibration/`; samples from a manual Probes run with `leg` / `repeat`) · `tools/detect-changes.mjs` (docs-only PRs skip the browser legs; docs a probe reads count as code) · `tools/check-pr-title.mjs` + `.github/workflows/pr-title.yml` · `tests/smoke.spec.mjs` + `tests/brick-buddies-help.spec.mjs` (first-run how-to / coach) + `tests/brick-buddies-v2.spec.mjs` (joystick, pinch, preview-then-place, modes, colour, life) + `tests/sparkle-salon-v2.spec.mjs` (iPad layout, demo hand, heart meter, client card, results, stickers, album) + `tests/kampung-quest-*.spec.mjs` (browser specs per area; all run in `probes.yml`; `@slow` = `npm run perf:kq`; parallel checkouts use `PW_PORT`) + `tests/kampung-quest/*.test.mjs` (sim unit tests, `npm run test:kq`, in CI) + `tests/kampung-quest-quality-*.spec.mjs` (7 PLAY-018 specs: mrt, grounding, interiors, scale, phone, family, wardrobe) with the probes `tests/kq-grounding-probe.mjs` (floating props) and `tests/kq-overlap-probe.mjs` (clipping) + `tests/viewport-fit.spec.mjs` (bottom controls stay on screen when the visible area is shorter than the layout) + `tests/round-drivers.mjs` (per-game "start a round" drivers) + `tests/kampung-quest-seating.spec.mjs` with its in-page probe `tests/kq-seating-probe.mjs` (every character body x every seat and bed: nothing more than 2 cm into furniture, resting on the seat) + `playwright.config.mjs` + `tools/serve.mjs` · `.githooks/pre-commit` (installed by `npm install` via `tools/install-hooks.mjs`) · `npm run ci:local` (CI's checks in order) · `.github/workflows/ci.yml` (secrets, lint, audit, smoke on every PR) · `.github/workflows/probes.yml` (21 balanced legs: deep AC probes + every KQ spec, on every PR / push to main / nightly / manual, plus one nightly-only leg on nightly / manual runs; `Detect changes` skips them only on docs-only PRs, and the always-reporting **`Probes gate`** is the one check to require, PLAY-012 / PLAY-015; merge + rollback checklist: `docs/PR-STANDARD.md` 4.1) · `.github/actions/setup-browser/` (shared browser setup) · `.github/` templates.
- **The full map:** `docs/ARCHITECTURE.md` (structure, data model, flows, modules).

---

## ▶️ Run / test

**Stack:** Vanilla HTML/CSS/JS, no build step (static; runs from file:// or any static host)

The canonical commands live in `docs/CONVENTIONS.md` → _Dev commands_ (Phase 4 QA runs them). Quick reference:

- **Run the app:** open `index.html` directly, or `python -m http.server 5500` → http://localhost:5500/ (preview config: `.claude/launch.json` → `playpad`).
- **Deploy:** merge to `main` → Cloudflare Pages deploys automatically (the only deploy path).
- **Test:** `npm run smoke` — Playwright smoke test (hub + every live game load with no errors); runs in CI on every PR. One-time: `npx playwright install chromium`. Deeper QA is the in-workflow multi-lens panel (`docs/WORKFLOW.md`).
- **Deep probe (Sunset Stride):** `node tools/serve.mjs 5599 &` then `node tests/probes/stride-probe.mjs` (headless WebGL probes for every acceptance criterion, ~2.5 min; set `PW_CHROMIUM_PATH` to a pre-installed Chromium, unset it to use Playwright's own). Runs in CI (`probes.yml`).
- **Deep probes (Sparkle Salon / Brick Buddies):** `PW_CHROMIUM_PATH=<chromium> node features/sparkle-salon/probe.mjs` / `features/brick-buddies/probe.mjs` (each starts its own server, ~3-4 min each; unset `PW_CHROMIUM_PATH` to use Playwright's own browser). All three run in CI via `.github/workflows/probes.yml` (legs in `tools/ci-legs.mjs`).
- **Perf harness (Sparkle Salon):** `PW_CHROMIUM_PATH=<chromium> node features/sparkle-salon-v2/perf/measure.mjs --cpu 4` (fps / main-thread time per scenario; `perf/sound.mjs` for the brush spectra; `shoot-ux.mjs` re-takes the UX screenshots). Dev-only; numbers are in `features/sparkle-salon-v2/perf.md`.
- **Lint / checks:** `npm install` once, then `npm run check` (lint, lint ratchet, commented-out code, tool unit tests, CI legs, format) and `npm run secrets`. CI runs these on every PR. `max-lines-per-function` / `max-depth` are errors; only the legacy files in `tools/lint-baseline.json` are baselined (it can only go down).
