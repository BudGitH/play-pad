# Test Plan: Real vehicles for Kampung Quest

**Feature:** kampung-quest-vehicle-models
**Ticket:** PLAY-032
**Created:** 2026-12-23

---

## Coverage map (AC → test)

| Acceptance criterion | Test(s)                                                                                                                            | Type        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| AC-1                 | `models/check.py` (outline error), `models/compare.py`, `models/poke.py`                                                           | dev check   |
| AC-2                 | the game mesh through `models/check.py`; `vehicle-looks.test.mjs` (sizes, both tiers)                                              | dev, unit   |
| AC-3                 | `kampung-quest-vehicle-models.spec.mjs` "gets into every vehicle", `kampung-quest-vehicles-all.spec.mjs`                           | e2e         |
| AC-4                 | the same test (fit straight and at full lock) and "no hat, helmet, haircut or hijab"; measured by `tests/kq-vehicle-fit-probe.mjs` | e2e         |
| AC-5                 | `kampung-quest-vehicle-models.spec.mjs` (doors, bus joint), `-vehicle-rig` (door cycle), `-interactions` (hands on the rim)        | e2e         |
| AC-6                 | `tests/kampung-quest/vehicle-looks.test.mjs`, `-vehicle-models` (colours seen in both regions)                                     | unit, e2e   |
| AC-7                 | `kampung-quest-vehicles-ground.spec.mjs`, `-vehicle-models` (no two parked vehicles share ground)                                  | e2e         |
| AC-8                 | `-vehicle-models` (driver's side per region, bus door side)                                                                        | e2e         |
| AC-9                 | `-vehicle-models`, `-vehicles`, `-bus-model` budgets, AC-14 frame probe                                                            | e2e, `slow` |
| AC-10                | `-vehicle-models`: with the switch off no badge layer is built                                                                     | e2e         |

## Test cases

### Happy path

- [x] Get in, drive, steer both ways, get out, for every kind and every hero.
- [x] The bus: the door folds, it drives, a full-lock turn bends the joint, it is straight again in its park.
- [x] No part of any model hangs loose, in either tier.

### Edge cases (boundaries)

- [x] Every hat, helmet, haircut and hijab style in the lowest car; the girl's robe on the motorcycle.
- [x] Full left and full right lock: hands stay on the wheel.
- [x] Left-hand-drive mirror of every kind (Makkah and Madinah).

### Error paths

- [x] A data file missing: the game starts and plays without that model; nothing is half drawn (checked by hand 2026-12-23 with `vehicle-data-seal.js` blocked: 4 vans, 6 motorcycles, 10 bicycles, the lorry and the bus still stood there).

### Non-functional checks

- [x] **Accuracy:** outline numbers in `models/reference.md`.
- [x] **Performance:** triangles, draws and frame time against the budget before and after (2026-12-23, this container):
  - Worst phone view, low tier: 370 draw calls (limit 400).
  - Main and this branch in turns, 4x throttle, median frame in ms, main / ours: hawker 42.7 / 42.2 (low), 44.6 / 43.0 (medium); mosque 38.3 / 39.4 (low), 37.9 / 39.8 (medium, 30 turns). Single turns spread over 30 to 50 ms, so none of these differences stands out.
  - Unthrottled profile at the mosque: 10.07 / 10.39 ms before finding 21 was fixed, 10.53 / 10.56 ms after (one run each).
  - The AC-14 frame test gave no verdict here for some rows: this machine was slower than the range it was calibrated for. No row was above 1.11 times the expected time (it fails above 1.2). The CI leg has the last word.
- [x] **Security:** no network request for a model; the data file holds numbers only.
