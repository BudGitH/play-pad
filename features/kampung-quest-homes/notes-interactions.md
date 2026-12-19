# Interactions audit and fixes (sit, eat, ride, eat at home)

Owner ask: "Improve the interactions of sitting, bicycle, car, eating etc." Spec: `tests/kampung-quest-interactions.spec.mjs` (leg play5).

| Interaction | Found | Fixed / status |
| --- | --- | --- |
| Sitting (stool, bench) | Seat Y added terrain height but the stool, bench and table meshes sit at absolute heights, so everyone floated 0.14 m at the hawker. The per-frame hero `Collide.settle` shoved the hero 0.4 m off the stool. Sit was an instant snap. | `seats.js` absolute heights; `G.Sit` (walk to the approach point, 0.6 s lower, slide in, stand up in 0.5 s); `Sit.holding()` skips settle; hips within 3 cm of the seat top (asserted). Kids, chibi and toy dangle their legs. |
| Eating (hero) | No dish, no spoon, standing pose behind the card. | `G.Dine` + `F.Props` (rice, bowl, prata, satay, kuih, cup, spoon): plate on the table top, spoon or hand, scoop-lift-mouth-chew cycle per tap with bite / sip sounds. Cards use seated poses. |
| Eating (NPC) | Seated neighbours had nothing to eat. | `mealFor` in `npc-agent.js`: auto bite loop with pauses, max 4 within 16 m of the hero; they ease onto the seat. |
| Drinking | Same. | Cup prop, sip sound. |
| Bicycle | Hands floated, feet off the pedals, no lean. | `G.RideFit` + `F.Reach` (2-bone IK): hands on the grips, ankles on the pedals, lean, bob. |
| Car | Hands by the sides; toy arms cannot reach the wheel. | Hands on the rim at ten and two (turn with the wheel), torso leans in, rider slides forward up to 0.26 m for short arms. Seat sync now runs before the pose. |
| Rest | Snap, standing pose. | `Sit.down` on a seat; cross-legged `sit_cross` on the ground. Salon chair still the old lock. |
| Scooter, moto, lorry, bus boarding, mounts, Say hi, bed | Not changed. | Open. |

Other findings: shrubs have no colliders by design, so vehicles drive through them (clipped hedges collide). Failures already on the HUD base branch: `-actions` AC-P25.1 Rest (Rest outranks Lift at low energy), `-mobile` iphone-se-landscape pause sheet scrolls sideways.
