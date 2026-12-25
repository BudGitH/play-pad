# Product validation (PLAY-039)

**Business requirement:** a start under 5 seconds, no "stuck" screen. **PASS in the sandbox at normal and half speed** (2.7 s and 4.4 s); at a quarter of the speed 7.0 s. To be confirmed on the owner's own devices: that is the one open point.

| Persona                 | Baseline | Value | Satisfaction | Notes                                                                                     |
| ----------------------- | -------- | ----- | ------------ | ----------------------------------------------------------------------------------------- |
| Child, phone, landscape | met      | met   | 4 / 5        | Can walk at once; far blocks and more people appear in the first seconds                  |
| Parent, older tablet    | met      | met   | 4 / 5        | The bar moves from the first moment; the first visit on a slow line is still the download |

Judged by the building session from the code, the measurements and screenshots (390 x 844, 844 x 390, 820 x 1180), not by separate persona agents: the change adds no new screen or rule.

# Second round (PLAY-041)

**Business requirement:** closer to a start under 5 seconds on slow devices too. **PASS as a step, target not reached there:** on a simulated slow phone (3x slower CPU, 10 Mbit/s) a first visit takes about 8.3 s instead of 11, a return visit 6.3 to 7.0 s instead of 7.5 to 8.6. Still open: the owner's own devices.

| Persona                 | Baseline | Value | Satisfaction | Notes                                                                            |
| ----------------------- | -------- | ----- | ------------ | -------------------------------------------------------------------------------- |
| Child, phone, landscape | met      | met   | 4 / 5        | Coming back, the hero is seen from behind and the way ahead is free              |
| Parent, older tablet    | met      | met   | 4 / 5        | Shorter wait on every visit; the ground gets its relief a moment after the start |

Judged by the building session from the code, the measurements and screenshots (390 x 700, 844 x 390), not by separate persona agents: no new screen or rule.
