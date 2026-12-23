# Test Plan: Real vehicles for Kampung Quest

**Feature:** kampung-quest-vehicle-models
**Ticket:** PLAY-032
**Created:** 2026-12-23

---

## Coverage map (AC → test)

| Acceptance criterion | Test(s)                                                                            | Type        |
| -------------------- | ---------------------------------------------------------------------------------- | ----------- |
| AC-1                 | `models/check.py` (outline error), `models/compare.py`, `models/poke.py`           | dev check   |
| AC-2                 | the game mesh through `models/check.py`                                            | dev check   |
| AC-3                 | `kampung-quest-vehicles-all.spec.mjs`, new `kampung-quest-vehicle-models.spec.mjs` | e2e         |
| AC-4                 | `models/fit.py` before packing; the new spec with the posed heroes in the game     | dev, e2e    |
| AC-5                 | `kampung-quest-vehicle-rig.spec.mjs` (door cycle), new spec (joint, stand, slide)  | e2e         |
| AC-6                 | `tests/kampung-quest/vehicle-looks.test.mjs`, new spec (colours in the scene)      | unit, e2e   |
| AC-7                 | `kampung-quest-vehicles-ground.spec.mjs`, bay overlap check in the new spec        | e2e         |
| AC-8                 | new spec (driver's side per region, bus door side)                                 | e2e         |
| AC-9                 | `kampung-quest-vehicles.spec.mjs` budgets, AC-14 frame probe                       | e2e, `slow` |
| AC-10                | new spec: with the switch off no decal material is drawn                           | e2e         |

## Test cases

### Happy path

- [ ] Get in, drive 3 s, brake, get out, for every kind and every hero.
- [ ] The bus: door folds, drive, a full-lock turn bends the joint without the halves cutting each other.

### Edge cases (boundaries)

- [ ] Tallest hat and helmet in the lowest car; the girl's robe on the motorcycle.
- [ ] Full left and full right lock: hands stay on the wheel, tyres stay out of the wheel arch.
- [ ] Left-hand-drive mirror of every kind.

### Error paths

- [ ] The data file missing or cut short: the game starts and the old shapes are not half drawn.

### Non-functional checks

- [ ] **Accuracy:** outline numbers in `models/reference.md`.
- [ ] **Performance:** triangles, draws and frame time against the budget before and after.
- [ ] **Security:** no network request for a model; the data file holds numbers only.
