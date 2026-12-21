# PLAY-021 QA report (crowd skull and shoulders)

Panel: three read-only Sonnet 5.5 reviewers (accuracy, quality + compliance, risk), `effort: medium`, merged and deduplicated here. Date 2026-12-21.

## Verdict: clean (no open CRITICAL / HIGH / MEDIUM)

| Lens     | Result                                                                                                                                                                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accuracy | Loft winding / normals, the chord formula across the 2PI wrap (<= 0.5 mm inside the mesh), all 11 hat types (poke 0, bare 0, floating 0), face-atlas uvs, shoulders (1.29x the waist), no-`HeroBodyData` fallback (`plainSkull`) all verified.                      |
| Quality  | ESLint 0 errors, prettier and commented-code clean, `ARCHITECTURE.md` 116 lines; the spec measures the real built geometry and would fail on the old lathe.                                                                                                         |
| Risk     | Load order (`hero-body.js` before `crowd-geo.js`), no NaN / non-positive radius over y -0.1..0.4 and a -7..7, hero parts unchanged by the `heroShape` hook, geometry cached once, no per-frame allocation, pilgrim crowd uses `H.browK()` defined in the same diff. |

## Findings and disposition

| Sev    | Finding                                                                                                                              | Disposition                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| MEDIUM | New feature docs failed `prettier --check` (would fail `npm run check`)                                                              | Fixed (formatted).                                                                 |
| MEDIUM | AC5 said <= 760, spec asserts <= 700                                                                                                 | Fixed (docs say 700).                                                              |
| LOW    | Stale comments ("12-sided", "10-sided", "14-sided", "about 130 triangles")                                                           | Fixed.                                                                             |
| LOW    | `RIGID_HATS` includes the doppi although AC6 said doppi unchanged; its rim sits 23-30 mm off (was ~32)                               | Accepted (an improvement); AC6 text updated. Pilgrim hats are checked by eye only. |
| LOW    | `crowdHeadRadius` follows the smooth table above y 0.182 while the loft cones to 0.19 (hair up to ~10 mm off the scalp at the crown) | Accepted: hidden inside the opaque hair.                                           |
| LOW    | `beardSurface` clamp also applies in the lathe fallback; future crowd dims must set `heroShape` themselves                           | Accepted (documented in `games/kampung-quest/CLAUDE.md`).                          |

## Found by the owner's review, not the panel

"Hair and beards clipping or looking weird": a contact-sheet render showed the beard hanging below the chin as a jagged tongue. Cause: below the skull's lowest ring the radius function falls to the chin pole, so the beard's lower rows were pulled into the neck. Fix `beardSurface` (holds the chin ring). Verified with a head-axis ray (hair: 5 hem / ear-ray vertices, beard: 1 vertex 1.5 mm, both within the hairline / ear overlap) and in game at the hawker. Screens: `screens/beard-before-fix.png`, `beard-hair-after-fix.png`, `beard-ingame.png`. The owner's own screenshots were not visible to this session.

## Test evidence (this sandbox)

- `tests/kampung-quest-crowd-model.spec.mjs` 5/5 (AC1-AC5).
- Figures, hero-body, hero, seating, quality-humanoid / scale / grounding, crowd: 42/42; ac + mobile + haramain-outskirts + vehicles-all: 80/80; figures + crowd + crowd-model re-run after the beard fix: 16/16; `npm run test:kq` coverage gate ok.
- AC7 `perf:kq`: fails in this sandbox on BOTH the base commit (low hawker 31.9 ms) and this change (29.4 ms) against a 27 ms limit, so it is the slower sandbox, not the change; no regression (within noise, slightly lower).
