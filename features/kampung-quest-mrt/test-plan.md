# Test plan: the MRT as it is today (PLAY-040)

| Criterion | How it is checked                                                                                                  | Where                                                                                 |
| --------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| AC1       | Door leaves at four stations, open and shut; the far side stays shut. The look by eye against `reference/r151.png` | `tests/kampung-quest-mrt.spec.mjs`, pictures                                          |
| AC2       | The lean over a whole run: rest, lag, the other way at the brake, rest; never up to the ceiling                    | `-mrt.spec`                                                                           |
| AC3       | What the boards say in every phase of two rides                                                                    | `-mrt.spec`; the spoken lines by ear                                                  |
| AC4       | Twenty aboard, drawn near, not drawn from afar; a held strap gives at most a third of its length                   | `-mrt.spec`                                                                           |
| AC5       | The hero's chest inside the picture twice a second through the whole ride, phone both ways round                   | `-mrt.spec`; tablet and desktop by eye                                                |
| AC6       | By eye, all four stations; every packed model stands somewhere                                                     | pictures, `-environment.spec`                                                         |
| AC7       | Floating and clipping probes; draw calls in every phase of the ride and at the places of every town                | `-quality-grounding`, `-quality-interiors`, `-mrt.spec`, `-pasir.spec`, `-crowd.spec` |
| Old rules | Escalators carry the hero, the track cannot be stepped on, both directions, skip                                   | `-quality-mrt.spec`, `-world-sg.spec`, `-pasir.spec`                                  |

Not covered by a machine: how it feels on a real phone or tablet.
