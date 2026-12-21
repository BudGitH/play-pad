# PLAY-022 QA report

Date 2026-12-21. Three read-only Sonnet 5.5 agents (`effort: medium`): accuracy, quality + compliance, risk. Findings merged and de-duplicated.

## Findings and what was done

| #   | Sev    | Lens     | Finding                                                                                                                                          | Resolution                                                                                                                                               |
| --- | ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | HIGH   | accuracy | The new nape-fringe path in `headpieces.js` was gated on `hd.hero`, which the default hero's cap also has: the default hero's cap changed (AC6). | Fixed: gated on the new `nape` head flag (set only in `humanizeSpec`). The spec now pins the hero cap and a hero songkok by vertex count and checksum.   |
| 2   | MEDIUM | quality  | The spec's describe callback was 41 lines (lint error, max 40).                                                                                  | Fixed: the hair test is its own describe. `npm run check` is clean.                                                                                      |
| 3   | LOW    | accuracy | AC4 only checks uvs are inside 0..1 (the whole atlas), not the face cell; the header said "cell".                                                | Header reworded to "atlas". The face cell mapping is covered by the unchanged figures / hero specs and the contact sheets.                               |
| 4   | LOW    | accuracy | A runtime `setHeadPiece` (barber / tailor) rebuilds a head without `nape`.                                                                       | Accepted: only the heroes use the barber and tailor; NPC heads are built once from their spec.                                                           |
| 5   | LOW    | quality  | Bare constants (`0.095` in `legK`, `0.0007` / `0.03` / `0.095` in the nape lift).                                                                | Accepted: each carries a comment saying why.                                                                                                             |
| 6   | LOW    | risk     | `fitPart` / `limbK` / `legK` divide by dims; a future dims set that lacks one would give NaN vertices.                                           | Accepted for now: every current set defines them (checked by the agent; the spec builds every cast member and the lint / figures audits would show NaN). |
| 7   | LOW    | risk     | Triangle growth (about +1,000 per NPC) not measured by the agent.                                                                                | Measured: heaviest 7,126 to 8,040; frame probe 28.2-35.5 ms against the base's 28.1-34.5 ms (noise). See below.                                          |

No CRITICAL findings. Re-run after the fixes: figures, npc-model and hero-body specs and lint green.

## Evidence

- `npm run test:kq` ok (sim coverage gate), `npm run check` clean (0 errors, ratchet ok, prettier ok), `npm run secrets` clean, commented-code clean.
- Browser specs, final code: `kampung-quest-figures`, `-hero-body`, `-hero`, `-crowd-model`, `-npc-model` 24 passed; `-ac` 35 passed (see caveat); earlier runs on the same code but before the last hair-row and gate edits: `-seating` 15, `-quality-wardrobe` / wardrobe 34, `-homes` / `-interactions` / `-characters` 38, `-mobile` / `-crowd` 66 passed. A final run on the very last code: `-quality-humanoid`, `-quality-scale`, `-wardrobe`, `-characters`, `-seating` 29 passed.
- Clip probe (`features/kampung-quest-characters/clip-probe.mjs`): arm sink-in max 0.59 cm (base 0.24), beard 0.04 cm (base 0), thigh-through-skirt identical to the base (9.45 cm in run, pre-existing).
- Triangles per NPC (visible meshes): base typical 5.4-7.1k, now 6.4-8.0k (limit 8,100, the hero budget). Dani 5,162 and Iqbal 5,336 unchanged.
- `perf:kq` (AC-14 @slow, 4x throttle) fails its 27 ms limit on the base commit in this sandbox too: base 28.1 / 31.7 / 32.7 / 34.5 ms, this branch 28.2-35.5 / 29.3-34.1 ms over two runs. Within run-to-run noise.

## Caveat

`kampung-quest-ac` test `R2-PERF-01/04` ("pausing builds the higher tiers", a 20 s wait for tier builds) fails in this software-GL sandbox on the base commit as well; the other 35 tests of the file pass.
