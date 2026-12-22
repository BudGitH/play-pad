# Dani (p9) against the reference sheet

Reference: `../reference/dani-iqbal-sheet.png`. Best render: `../clay/dani_p9_front.png`, `_q34`, `_side`, `_face`.

| Feature           | Reference                                                       | Model p9                                                                         | Verdict                                                       |
| ----------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Head size         | about 1:3.3, big round bald dome                                | 1:3.3, round dome                                                                | Match                                                         |
| Head to body join | no visible seam, very short neck                                | one metaball surface, soft neck blend                                            | Match                                                         |
| Eyes              | large, glossy, dark brown, white highlights, dark top lash line | large brown iris, black pupil, two emissive highlights, lash cap, set in sockets | Close; slight socket shadow ring that the sheet does not have |
| Brows             | thin, curved, calm                                              | thin curved tubes following the forehead                                         | Match                                                         |
| Nose              | small button                                                    | small button                                                                     | Match                                                         |
| Ears              | big, round, stick out, inner fold                               | big, round, shallow inner dent                                                   | Close; inner fold is too faint                                |
| Cheeks            | rosy, chubby                                                    | chubby cheek and jaw masses, rosy tint                                           | Match                                                         |
| Mouth             | wide open grin, upper teeth, corners up                         | open crescent grin, upper teeth, tongue                                          | Close; carved edge is a little lumpy, grin smaller than sheet |
| Body              | soft, chubby, continuous                                        | one continuous body, soft limbs                                                  | Close; torso a touch long and narrow                          |
| Hands             | small with fingers                                              | palm and four fingers plus thumb                                                 | Close; fingers read as a paddle at full-body scale            |
| Feet              | bare, toes                                                      | bare, five toe balls                                                             | Close; toes only read from 3/4                                |
| Tank top          | yellow, navy trim at neck and armholes, small brown pocket      | yellow, navy scoop and armhole trim, brown pocket                                | Close; pocket is a flat tile with no flap or stitch           |
| Shorts            | brown, two legs, flared hem                                     | brown, split legs, straight hem                                                  | Close; less flare, no pocket seams                            |
| Render            | soft warm animated look                                         | Eevee, Standard view, warm SSS skin                                              | Close; no AO or bevel softness, a little plastic              |

Still differs: shallow socket ring, lumpy mouth edge, flat pocket, faint ear fold, slightly long torso, plain cloth with no seams or fabric shading. No textures yet (clay pass).

---

# Dani v2 (p6) against the aligned planes

Build script: `dani_model.py` (Blender Worker project `kq-cast-remodel`, collection `DANI`). Pixel <-> world mapping is read from the `PRE_` planes, so every number below is in the approved alignment (front is the authority, head top 1.38 m, faces -y).

Silhouette error = pixels where model and reference silhouettes disagree / reference silhouette area, orthographic, inside each crop.

| View  | p1                       | p4     | p6 (best)                             | Main remaining mismatch                                                                             |
| ----- | ------------------------ | ------ | ------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Front | 5.5 %                    | 5.9 %  | **5.4 %** (p10: 5.3 %, p11: 5.7 %)    | ear outline (2-3 px), finger tips thinner than the crop, smoothing shrink of 1-2 px at head top     |
| Side  | 5.8 % (incl. hand stubs) | 3.2 %  | **3.8 %** (p11: 3.5 %)                | nose / lip tips are parts, not hull; shorts back a few mm proud                                     |
| Back  | 11.4 %                   | 11.6 % | **11.1 %** (p10: 10.8 %, p11: 11.3 %) | legs: back crop has them ~1.4 cm closer together and narrower than the front crop (conflict, below) |

| Feature            | Reference (measured)                                                                                                                                                                 | Model p6                                             | Verdict                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ---------------------------------------------------------- |
| Height / head top  | 1.38 m                                                                                                                                                                               | 1.38 m (traced)                                      | Match                                                      |
| Head width / depth | 0.48 m / 0.47 m (front / side crops)                                                                                                                                                 | traced per slice                                     | Match within 2 %                                           |
| Eyes               | centres x +-0.105, z 1.09; white 0.13 x 0.09 m; iris 0.084 m                                                                                                                         | same, glossy iris + two highlights, tapered lid line | Close; no lower lid shading                                |
| Brows              | x 0.067-0.193, arched, thick centre                                                                                                                                                  | tapered arched tube                                  | Match                                                      |
| Nose               | broad button, about 0.09 x 0.06 m, z 1.02                                                                                                                                            | button + nostril wings                               | Close; slightly narrow                                     |
| Mouth              | U grin, x +-0.1, z 0.94-0.97, upper teeth                                                                                                                                            | U crescent, teeth strip, corner creases              | Close; reference lips are softer, lower teeth hint missing |
| Ears               | x 0.244-0.297, z 0.93-1.09, bowl faces forward, inner fold                                                                                                                           | tilted disc + rim + bowl + fold                      | Close                                                      |
| Body               | chubby, short neck, legs to z 0.37                                                                                                                                                   | traced hull                                          | Match (silhouette)                                         |
| Hands / feet       | four fingers + thumb, five toes                                                                                                                                                      | separate fingers, thumb, toe pads                    | Close; read best in 3/4                                    |
| Singlet            | yellow, navy trim at neck scoop and armholes; armhole edge x 0.124 at z 0.675 to x 0.099 at z 0.81 (front), neck scoop bottom z 0.765 (front) / 0.795 (back); hem z 0.484; no pocket | shell traced from those trim pixels, bisect-cut hem  | Match; trim edge is a little stepped (5 mm faces)          |
| Shorts             | brown, hem z 0.272, fly seam, rolled cuff                                                                                                                                            | shell, straight cut hem, cuffs, fly                  | Close; no pockets or side seams yet                        |
| Colours            | skin 254/205/158 lit, 254/180/132 shade; yellow 253/224/95; navy 46/81/121; brown 131/96/70                                                                                          | sampled values in `PAL`                              | Match                                                      |

Reference conflicts found (reported, not guessed):

1. Side crop shows both hands as stubs pointing forward and back at arm height. A T-posed arm seen from the side is end-on, so this cannot agree with the front / back views. The side score leaves those pixels out; the arms follow the front view.
2. Back crop legs sit about 1.4 cm closer to the centreline (centres +-0.090 m vs +-0.104 m at z ~0.2) and are slightly narrower than in the front crop, after the approved uniform 1.018 scale. The model follows the front view, which is the main reason the back error is ~11 %.
