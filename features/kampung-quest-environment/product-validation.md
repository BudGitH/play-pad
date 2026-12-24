# PLAY-033 product validation

One Claude Haiku 5.5 agent judged all three roles from `requirements.md`, `qa-report.md` and the pictures in `screens/` (2026-12-24, one round). Stills only: walking, riding, buying and the visits could not be judged by it; the browser specs in `test-plan.md` cover those.

| Role        | Baseline               | Value   | Satisfaction          | Notes                                                                   |
| ----------- | ---------------------- | ------- | --------------------- | ----------------------------------------------------------------------- |
| Senior PM   | NEEDS_REVISION         | -       | -                     | No picture showed a stall at work; the platform doors were not seen     |
| Priya & kid | not judged from stills | met     | parent 4/5, child 4/5 | Playground, clinic and streets look bright and friendly                 |
| Maya        | not judged from stills | partial | 3 / 5                 | The places read well; no start screen, controls or play in the pictures |

**Named from the pictures alone:** both personas named the MRT gates and the shophouse street, the family also the playground and the clinic. Neither named a stall at work: the pictures showed it from too far away.

**Gate after round 1:** not passed. The panel asked for better pictures and one fix.

| Sev    | Finding                                                  | Resolution                                                                                                                                                                                                                   |
| ------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HIGH   | No fire, steam or smoke to be seen at the hawker centre  | The kitchens had them; the pictures were taken from too far. Added `screens/sg-satay.jpg`                                                                                                                                    |
| HIGH   | A kiosk by the Haram is called "ZAMZAM"                  | Kept after round 1 (the common name of the water); renamed to "AIR MINUM" (drinking water) after round 2                                                                                                                     |
| MEDIUM | No platform doors on the platform                        | Not so: they stand along the whole edge. Added `screens/sg-platform-doors.jpg`                                                                                                                                               |
| MEDIUM | A person in the doctor's room has a blank white head     | It was a white headscarf from behind; round 2 stumbled on it again, so the scarf is teal now. The look at it found a real fault: headscarved women in trousers had bare forearms in the whole crowd. Fixed (`crowd-cast.js`) |
| LOW    | Gold stars hang in the air                               | Kept: they mark people who have a mission                                                                                                                                                                                    |
| LOW    | A sign in the mini-mart cannot be read                   | It was half behind a shelf; the new `screens/sg-mart.jpg` shows it whole                                                                                                                                                     |
| LOW    | The train's windows are flat dark boxes                  | In `docs/IDEAS.md`                                                                                                                                                                                                           |
| LOW    | The last frame of `visit-clinic.jpg` is the bicycle shop | So it is: the ninth frame shows "Pump the tyre" in the bicycle shop                                                                                                                                                          |

## Round 2 (2026-12-24, a second Claude Haiku 5.5 agent, all 27 pictures)

| Role        | Baseline               | Value   | Satisfaction | Notes                                                                                                   |
| ----------- | ---------------------- | ------- | ------------ | ------------------------------------------------------------------------------------------------------- |
| Senior PM   | NEEDS_REVISION         | -       | -            | The places read as real; open were the frame time in CI (AC-13) and the "ZAMZAM" sign                   |
| Priya & kid | not judged from stills | met     | parent 4/5   | Named: MRT gates, platform doors, shophouse street, playground, clinic, satay grill, both fast stations |
| Maya        | not judged from stills | partial | 3 / 5        | The same places; visits of six to nine cards are long for a commute                                     |

| Sev  | Finding                                                     | Resolution                                                                                     |
| ---- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| HIGH | The "ZAMZAM" sign reads as a shop's name, also a brand's    | Renamed to "AIR MINUM"                                                                         |
| HIGH | The frame time is not yet confirmed                         | Confirmed in CI: 0.95 to 1.17 of the expected time, limit 1.2 (`qa-report.md`, rows 28 and 36) |
| LOW  | The words on the visit cards are long for a seven-year-old  | In `docs/IDEAS.md`                                                                             |
| LOW  | "Ten minutes of new things per city" is not shown by stills | Not timed. A visit in every trade, two rides, playgrounds and the new missions are tested      |

**Gate:** value met for the family, partial for Maya. The baseline was not judged by the panel (it saw stills); the browser specs walk both districts, ride, buy and slide. The panel was not asked a third time. The owner waived approvals for this feature and asked for it to be merged when its goal is met.
