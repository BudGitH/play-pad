# QA report — PLAY-020 hero body and head (round 1 + head)

Panel: three read-only Sonnet 5.5 reviewers (effort medium), lenses ACCURACY, QUALITY + COMPLIANCE, RISK. Merged and de-duplicated by the orchestrator.

| # | Sev | Lens | Finding | Status |
| - | --- | ---- | ------- | ------ |
| 1 | HIGH | Accuracy | The girl's rig starts in a hijab, so `F.heroHead` built her head without scalp or ears; a hair style put on later (`setHeadPiece`) sat on a head with 342 vertices. Confirmed in the real game. | **Fixed**: both variants are painted at build time (`heroAlt`), `F.heroReheadFor` swaps in `setHeadPiece`; AC9 spec "girl head". A first attempt that repainted later gave an orange nose (palette is build-time): caught on screenshot, replaced. |
| 2 | MED | Accuracy | The gap spec covers no hijab, tudung or girl hair. | Partly covered: the figures spec audits every hero head style (poke, bare, floating) against the hero skull, hijab included; the girl-head spec checks the mesh. A numeric gap check for the girl's hair stays in IDEAS. |
| 3 | LOW | Accuracy | The rigid-hat fit scales the whole hat by one ratio at the seat; the sun hat's brim shrinks with it. | Accepted: the brim stays clear of the skull; noted in IDEAS. |
| 4 | LOW | Risk | The loader checks only `DATA.v`; a truncated `parts` would throw at build time. A `headR` with `dy` 0 would give NaN. | Accepted: the file is generated with no runtime input; no network, no eval, indexing is clamped. |
| 5 | LOW | Quality | `features/.../models` and `screens` are already covered by the `/features/*` redirect; no `_redirects` change needed. | Closed |

Clean checks: ESLint (0 errors, ratchet unchanged), commented-code, secret scan, Prettier; ARCHITECTURE.md 115 lines; payload +86 KB.

Test evidence (this round): hero-body 5/5 (incl. girl head), figures, hero, wardrobe, quality-wardrobe 29/29; quality-humanoid, grounding, ac, mobile 73/73; seating 14/14; `npm run test:kq` ok. Re-run of humanoid, grounding, seating and scale after the last fix: see the end of this file.

Known and open (LOW): the V-neck print edge is jagged; the girl hero is 7,960 of 8,000 triangles.

Re-run after the girl-head fix: hero-body, figures, hero, wardrobe, quality-wardrobe 29/29; seating, scale, humanoid, grounding 15/15 (the ac and mobile legs, 73/73, ran just before it and the fix only touches the hero head mesh); `npm run test:kq` 599 pass, lint 0 errors. Panel verdict: no open CRITICAL or HIGH.
