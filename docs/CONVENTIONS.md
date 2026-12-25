# PlayPad — Project-Local Conventions

> The **heavy, universal** rules live in `docs/CODE_QUALITY.md`. This file holds only what's **specific to this project**: stack choices, naming, folder layout, and any deliberate deviations from the standard.
> Keep it short. If a rule here ever contradicts `CODE_QUALITY.md`, say so explicitly and explain why.

**Stack:** Vanilla HTML/CSS/JS, no build step (static; runs from file:// or any static host)

---

## Project-specific rules

- **Layout:** root `index.html` (catalog) + `games.js` (registry) + `manifest.webmanifest`; `styles/` holds shared MD3 `tokens.css` + `base.css`; `icons/` holds brand SVGs; each game lives in `games/<slug>/index.html`.
- **Naming:** kebab-case for files and game slugs; CSS custom properties follow the `--md-sys-*` MD3 token names; components reference tokens, never raw values.
- **Add a game = append one object** to `window.GAMES` in `games.js` (`{ id, title, description, tags, path, accent, icon, players, status }`) and create `games/<slug>/index.html`. Nothing else.
- **No build step to run the sources (publishing packs one game, PLAY-042) / file:// constraint:** vanilla HTML/CSS/JS only; the registry must be a JS global loaded via `<script src>` (NOT a fetched JSON and NOT ES modules — both fail under file://). All paths relative.
- **Every game page** links `styles/tokens.css` + `styles/base.css` and includes a "← PlayPad" back link to the hub.
- **Dev commands:** Run = open `index.html` in a browser (or `npx serve .` / VS Code Live Server for a localhost). Lint/format tooling is dev-only (`package.json`); the shipped site stays build-free.

## Dev commands

> Phase 4 QA **runs** these to validate (not just read code). Fill them once the app exists; leave `TBD` until then — QA falls back to static review and never blocks on a missing command.

- **Run the app:** open `index.html` in a browser (or `npx serve .` / VS Code Live Server for a localhost)
- **Run tests:** `npm run smoke` (Playwright, everything except `@slow`: the hub, every live game, the Sparkle Salon / Brick Buddies / viewport specs and every Kampung Quest spec). One-time: `npx playwright install chromium`. A new game is covered automatically by `tests/smoke.spec.mjs` once it's `live` in `games.js`. It is split into two Playwright projects, `npm run smoke:core` (everything but Kampung Quest, about 4-5 min) and `npm run smoke:kq` (all of Kampung Quest, software-GL 3D, over an hour; `smoke:kq:ac` / `smoke:kq:mobile` run one file). Kampung Quest also has `npm run test:kq` (Node unit tests of the pure sim layer plus the coverage gate `tools/check-sim-tested.mjs`: floors, every sim file loaded, no named function with zero calls; a few seconds, no browser; `npm run test:kq:fast` = the tests alone) and `npm run perf:kq` (the `@slow` AC-14 probe: main-thread frame time at 4x CPU throttle; about 1 min). `PW_CHROMIUM_PATH=<chromium>` is optional.
- **Lint / format:** `npm run lint` (ESLint) · `npm run format` (Prettier, gated) · `npm run secrets` (secret scan) · all: `npm run check` (lint + the PLAY-010 lint ratchet `npm run ratchet`, which also holds the `jsdoc/require-jsdoc` counts + `npm run commented-code` + the tool unit tests `npm run test:tools` + `npm run ci-legs` + format check). One-time: `npm install` (dev tooling only — the site has no runtime deps).
- **Type check:** N/A (vanilla JS)
- **Hooks:** set up automatically by `npm install` (the `prepare` script runs `tools/install-hooks.mjs`, which sets `core.hooksPath` to `.githooks` inside a git checkout and does nothing elsewhere). `pre-commit` = secret scan + lint; `commit-msg` warns when a subject is not `type(scope): summary`. The squash-merge PR title is checked in CI by `.github/workflows/pr-title.yml` (`node tools/check-pr-title.mjs "<title>"` to try one).
- **Reproduce CI locally:** `npm run ci:local` (secrets, check, `test:kq`, `npm audit`, `smoke:core`, in CI order; stops at the first failure). One browser leg exactly as CI runs it: `npm run ci:leg -- <id>` (`node tools/run-ci-leg.mjs --table` lists them).
- **Deep probes:** `node tools/serve.mjs 5599 &` then `node tests/probes/stride-probe.mjs` (Sunset Stride, ~2.5 min); `node features/sparkle-salon/probe.mjs` and `node features/brick-buddies/probe.mjs` (each starts its own server, ~3-4 min). Each exits 1 on any FAIL.
- **CI:** `.github/workflows/ci.yml` runs on every PR and push to `main`: job `check` (secrets, `npm run check`, `npm run test:kq`, `npm audit`) and job `smoke` (leg `smoke`: the hub and the other games). `.github/workflows/probes.yml` runs on every PR, push to `main`, nightly and `workflow_dispatch`: `Detect changes`, then 18 balanced browser legs (Kampung Quest and the deep probes; the nightly and manual runs add one nightly-only leg), then **`Probes gate`**, which always reports and passes only when every leg passed or the PR is docs-only. Require the gate, not the legs. A failing leg uploads `test-results/` as an artifact (the workflow asks for 7 days; the repo's Actions setting caps it at 1 day). Superseded PR runs are cancelled; pushes to `main` never are (PLAY-015).
- **CI legs:** [`tools/ci-legs.mjs`](../tools/ci-legs.mjs) is the one list of which spec or probe runs in which job. **A new spec goes there**, with its CI seconds (not measured yet: local seconds x 1.5, then correct it from the first run's log), in the leg with the most room. `npm run ci-legs` (part of `npm run check`) fails if any test is in no leg or in two, or a leg is over 10 minutes. A leg with `when: "nightly"` runs only on the nightly and manual runs, never on a PR or a push to `main`: the owner decides what goes there, and `tools/check-ci-legs.mjs` must name the leg and its tests. To rebalance: `npm run ci:rebalance -- <run id> <run id>` (two or more recent green Probes runs at one worker, because logs expire; it removes runner speed, prints weights and proposed legs, and changes nothing). Docs-only rule: [`tools/detect-changes.mjs`](../tools/detect-changes.mjs) (documents a probe reads, such as this one, count as code). To try two Playwright workers per leg: `gh workflow run probes.yml --ref <branch> -f workers=2`. To run one leg on many runners at once: `gh workflow run probes.yml --ref <branch> -f leg=stride -f repeat=10` (`repeat` 1 to 20; nothing else runs, so its gate reports as `Probes gate (one leg only)`). AC-14's samples from such a run, judged by the committed baseline: `node tools/ac14-harvest.mjs --judge <run id>`. Record: `features/ci-speed/`.
- **Deploy:** automatic — Cloudflare Pages Git integration deploys `main`; preview deployments are off. There is no manual deploy path — to ship, merge a PR.
- **Build:** only for publishing: `npm run build` writes `dist/` (git-ignored). Development, tests and `file://` use the sources. To look at the published copy: `npm run build && node tools/serve.mjs 5600 dist`; to run a spec against it: `SITE_ROOT=dist PW_PORT=5610 npx playwright test <spec>`. Kampung Quest script tags must be the plain `<script src="js/...js"></script>`; one that has to run before the packs gets `data-own` and stands before the first plain one.

## Naming & layout (this project)

- kebab-case for files and game slugs; CSS custom properties follow the `--md-sys-*` MD3 token names; components reference tokens, never raw values. Each game lives at `games/<slug>/index.html` and links the shared `styles/tokens.css` + `styles/base.css`.

## Deliberate deviations from `CODE_QUALITY.md`

> Every deviation needs a reason and a `PLAY` reference. None by default.

- **Tier-1 file headers & Tier-2 function doc blocks relaxed at Prototype tier (PLAY-001).** Shared files carry descriptive top-of-file comment blocks, and the games use clear section banners + "why" comments on the non-obvious bits instead of the full structured file headers / per-function doc blocks in `CODE_QUALITY.md` §3. Rationale: tightly-scoped, single-file static prototypes with self-documenting names. Re-confirmed at the Standard-tier upgrade (2026-11-21): still relaxed for existing games; **new** shared JS files get full Tier-1 headers. _(Raised by the Phase-4 COMPLIANCE + QUALITY lenses, severity LOW.)_
- **Vendored binary assets allowed for Sunset Stride (ex-Neon Rush; PLAY-005 v2, reworked in PLAY-007).** The zero-asset / synth-only stance holds for the DOM/canvas games, but Sunset Stride vendors CC0 GLB models, photo textures and audio under `games/sunset-stride/assets/` (owner decision 2026-07-12: "proper textures + open-source 3D models… real music"). Rules: same-origin only (no CDN, CSP intact); every asset licence-cleared and listed in `assets/CREDITS.md`; the code must **degrade to the primitive/synth fallbacks** when an asset can't load (so `file://` and partial deploys stay playable). Three.js is pinned r147 (last classic-script `GLTFLoader`).
- **Sparkle Salon pins a light pastel palette via local `--sp-*` tokens (PLAY-008)** instead of the MD3 colour roles and skips `theme.js`; see DECISIONS 2026-11-22. Other new games should keep using the MD3 roles.
- **Deep AC probes per game (PLAY-008/009):** `features/<slug>/probe.mjs` (Stride's is `tests/probes/stride-probe.mjs`). Run in CI by `.github/workflows/probes.yml` (PLAY-012). Locally: `PW_CHROMIUM_PATH=<chromium>` is optional (unset = Playwright's own browser); screenshots only with `SHOTS=1`. Probes must wait on state (`waitForFunction`), never on a fixed sleep; cross-tab `localStorage` is asynchronous.
- **A test says what it looked at (PLAY-044, after four findings of one family):** every "nobody", "at most" or "never" also expects that there was something to see (`expect(n).toBeGreaterThan(...)`), and a test drives the game through its own loop, never by handing a rule the answer it should have worked out.

---

_Last reviewed: 2026-11-28_
