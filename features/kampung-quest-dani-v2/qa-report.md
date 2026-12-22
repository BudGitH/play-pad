# PLAY-024 QA report: Dani v2 in the game (pilot)

Date 2026-12-22. **How it was reviewed:** the four lenses were worked through by the building session itself, not by independent agents. `docs/AGENT-ORCHESTRATION.md` allows only named model versions for subagents and says to stop, not substitute, when they are not what the alias gives. Treat this as a self-review backed by tests.

| #   | Sev    | Lens     | Finding                                                                         | Resolution                                                                             |
| --- | ------ | -------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | HIGH   | accuracy | The seat fit measured empty parts: seat height came out as `Infinity`.          | Fixed: measure-only slices of the body per joint. Seating spec runs him on every seat. |
| 2   | MEDIUM | accuracy | Toes 3.3 cm through the duvet: the bed fit did not know the ankle joints.       | Fixed in `seat-fit.js`; HDB and Makkah beds pass.                                      |
| 3   | MEDIUM | accuracy | Sitting cross-legged sank the feet 14 cm into the floor; kneeling floated 6 cm. | Fixed: own leg fold, lowest point rests on the floor (within 1.5 cm in every phase).   |
| 4   | LOW    | accuracy | Hands stop short of the face or ears in some wudu poses (short arms, big head). | Open, for the pose tuning after the owner's trial.                                     |
| 5   | LOW    | quality  | The shorts puff at the hem when a leg lifts high.                               | Open, same round.                                                                      |
| 6   | LOW    | risk     | `dani-body-data.js` (250 KB) loads for everybody although the switch is off.    | Accepted for the pilot; removed or made the only Dani after the verdict.               |
| 7   | LOW    | risk     | `?dani=` and its localStorage key are user input.                               | Only the exact words `new` / `old` are stored or acted on; blocked storage is handled. |

Compliance: no personal data, no new third-party asset, no secrets.
