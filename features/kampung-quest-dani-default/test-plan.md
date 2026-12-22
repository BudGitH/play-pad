# Test Plan: Kampung Quest, Dani v2 for everyone

**Ticket:** PLAY-027 · **Created:** 2026-12-22

| Acceptance criterion | Test(s)                                                                                                                                                                                      | Type       |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| AC-1, AC-2           | `tests/kampung-quest-dani-default.spec.mjs` (both fail on the PLAY-024 build)                                                                                                                | e2e        |
| AC-3, AC-5           | same spec; `tests/kampung-quest/hero-gender.test.mjs`; `tests/kampung-quest-hero.spec.mjs`, `-characters.spec.mjs`                                                                           | unit + e2e |
| AC-4                 | same spec; `tests/kampung-quest-dani-v2.spec.mjs` (ihram, hats, haircuts); picture grids of every outfit x hero, by eye                                                                      | e2e + eye  |
| AC-6                 | same spec (8 crank angles, fails on the PLAY-024 build)                                                                                                                                      | e2e        |
| AC-7                 | same spec (412 x 780, 360 x 640, 780 x 380), `tests/kampung-quest-wardrobe.spec.mjs`                                                                                                         | e2e        |
| Edge cases           | `tests/kampung-quest-quality-wardrobe.spec.mjs` (ten quick hero switches), `tests/kampung-quest/wardrobe-looks.test.mjs` (400 random looks per hero), `tests/kampung-quest-seating.spec.mjs` | unit + e2e |

Run: `PW_PORT=5627 npx playwright test tests/kampung-quest-dani-default.spec.mjs --project=kampung-quest` (CI: leg play4).
