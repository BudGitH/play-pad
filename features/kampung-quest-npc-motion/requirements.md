# PLAY-023 — NPC hands, arms and walk

> Owner feedback (2026-12-21): "some of the new models are inverted and they walk funny ... better rigging and natural
> motion ... all characters except Iqbal and Dani have to improve." Tier: Standard. Personas: the 7-year-old, the parent.

## Findings (measured on the PLAY-022 build, `screens/`)

1. **"Inverted" hands.** The baked mitten (`hero-body-data.js`, part `hand`) has its thumb in the middle of a palm that faces
   forward, and both sides share one geometry: from the front every figure shows a flat paddle with a thumb at the camera.
2. **Shoulder pads.** Adult arms were the kid hero's arm stretched 1.4x along its length and widened 1.13x, so the round
   shoulder cap became a tall pad above the shoulder line.
3. **Stiff walk.** The natural stride was a sine scissor: knee bend <= 0.39 rad in the swing, a symmetric hip swing, no
   heel strike; it read as a march on straight legs.

## Changes

- `hero-body.js`: `leftHand` reshapes the mitten into a left hand (thumb to the palm's edge, palm to the thigh, thumb
  forward); `F.mirrorHand` gives the right hand (`build.js`, `rig-merge.js`). Applies to every baked-limb figure (NPCs and
  the default heroes); Dani / Iqbal and the crowd are untouched.
- `hero-body.js`: `fitPart` stretches only the shaft between the joint caps (`armCap`), keeping the far joint where it was;
  grown-up arms are 0.9x the hero's thickness (by limb factor), kids keep the width rule.
- `poses.js`: `strideNatural` uses `gaitLeg` — 60 % stance (near-straight knee, small give at load), 40 % swing (knee
  folds to ~0.9 rad, then reaches), forward reach > backward; the body rises over the standing leg (twice a cycle).

## Acceptance criteria

| #   | Criterion                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------- |
| AC1 | Each hand is sided: thumb forward, palm toward the thigh, right = mirror of left.                           |
| AC2 | Adult shoulders no longer show a pad above the shoulder line; elbow / wrist joints stay where they were.   |
| AC3 | Walk: swing knee >= 0.8 rad, stance knee <= 0.2 rad, heel strike with the leg forward, run still works.     |
| AC4 | Existing figure, NPC, hero-body, characters, seating, quality-scale / humanoid specs stay green.           |

## Round 2 — clothes and faces (same day)

- `humanoid-natural.js` `skirtRows`: the skirt bell's top now sits inside the tunic / baju hem, which overhangs it. The two
  surfaces used to cross at the hip as a ragged, notched line on every baju kurung, kebaya and sampin.
- `humanoid-dims.js`: NPCs on the hero look get 0.45x the set's neck (the skull mesh brings its own neck stump), so the
  head no longer sits on a stalk (inside the ±10 % scale check).
- Tried and reverted: a thinner thigh cloth panel (to hide the fold at the front knee while walking) lifted the girl hero
  4.5 cm off the sofa (seating spec) and did not remove the fold. Open: the fold needs the bell to follow the legs.
- Screens: `clothes-before.png` / `clothes-after.png`.

## Round 3 — beards

- `humanoid-beard.js` `surface`: the skull table (`F.heroHeadRadius`) reads 0 below its lowest valid row (about 2 cm),
  so the beard's jaw edge took a collapsed radius and tucked inside the head: the bare chin showed under the beard and
  from the side it read as a slab. Below `SKULL_JAW_Y` the beard now hangs from the jaw's radius. Covers every bearded
  NPC and the instanced crowd (both pass a skull table).
- The round-2 neck (0.45x) put a bowed chin into the chest (clip probe: beard 2.06 cm, du'a); now 0.65x, worst 0.57 cm
  (takbir; PLAY-022 was 0.04 cm). Clip probe thigh-through-skirt (run) 9.71 cm against PLAY-022's 9.45 cm.
- Screens: `beard-before.png` / `beard-after.png`.

## Video

`video/tpose-rig.mp4` (19 s, 24 fps, 2026-12-21): T-pose turntable, rig skeleton turntable, skeleton walk, skinned walk
for both heroes, Dani, Iqbal and seven neighbours. The T-pose is made for the video only (joints zeroed, arms at 90
degrees); the game has none. Not served on the live site (`/features/*` redirects to the hub in `_redirects`).
