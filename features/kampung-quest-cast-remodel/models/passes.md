# Cast remodel - clay passes

One line per pass. Script: `kq-cast_model.py` (metaball body, plane / ellipse cut garments). Renders in `../clay/`.

- p1 - separate spheres and cones. Rejected ("ugly").
- p2 - skin-modifier body, primitive face. Floating head, washed colours, jagged hems, angry brows.
- p2b - garment shells cut from body. Reviewed: still washed-out skin, jagged shirt hem, stilt legs, flat line mouth. Worse than the reference on every row.
- p3 - new metaball build. Broken: capsule length used as a ratio, so limbs and fingers were metres long.
- p4 - capsule fix. First coherent kid: one blended body, set-in eyes, open grin. Shorts read as a skirt; lid caps rendered black.
- p5 - warmer skin, shallower sockets, smoothed body, crisp trim attribute. Still a tube-top look, no leg split.
- p6 - leg split in shorts; tank holes tried with Boolean (silently did nothing), shirt rendered white.
- p7 - single-capsule limbs with soft ellipsoid mass: no more knee / elbow lumps.
- p8 - extras (hair, hijab, songkok, shoes) + first lineup. Face of the hijab cast was covered (Boolean again failed).
- (Kept renders: p2, p2b, p4 front, p7 front, all p9, lineup l2; the others were pruned to keep the repo small.)
- p9 - Boolean replaced by delete-and-snap elliptic holes: tank top with navy scoop neck and armholes, crew necks, open hijab faces. Best Dani (`dani_p9_*`), Iqbal (`iqbal_p9_front`), lineup (`lineup_l2_*`).

## Dani v2 (traced from the reference planes, `dani_model.py`)

Silhouette error = XOR of model and reference silhouettes / reference area, inside each crop, orthographic 600x800 renders (`clay/dani_v2_pN_*`). Side score leaves out the side crop's hand stubs (reference conflict, see `reference.md`).

- v2 p1 - visual hull traced per 5 mm slice: superellipse width from the front crop, depth from the side crop, arm tubes traced column by column, ears clipped by a skull fit, head front edge median-smoothed (nose / lips added as parts). Error front 5.5 %, side 5.8 % (with hand stubs), back 11.4 %. Clothes from colour lookup were patchy (yellow knees, hole in shorts).
- v2 p2 - hem heights read from the front crop; colour classes by hue. Shorts clean front / back; shirt full of trim islands. Same error.
- v2 p3 - singlet outline traced from the navy trim pixels (armhole edge and neck scoop, front and back); fingers + thumb, five toes. Clean singlet with trim; front 5.8 %, side 5.7 %, back 11.5 %.
- v2 p4 - hems cut with a bisect plane (straight edges), Laplacian smoothing, tapered brows and lashes, ear rim + fold, smile creases, shorts cuffs and fly. Front 5.9 %, side 3.2 % (hand stubs excluded from here on), back 11.6 %.
- v2 p5 - side profile smoothed along z, skull clip only in the ear band, shorts legs keep their traced inner edge (crotch gap gone), bigger eyes / iris / nose measured from the crop, warmer skin. Front 5.7 %, side 3.8 % (worse: +2 mm depth inflation), back 11.4 %.
- v2 p6 - **best**. Side depth inflation reverted, heavier z smoothing on the head, ear bowl and fold moved to the front face of the ear (sign fix), U-shaped grin, skin and key light toned down. Front 5.4 %, side 3.8 %, back 11.1 %. Kept renders: `dani_v2_p6_{front,side,back}_model.png`, `_front_overlay50`, `_front_silhouette`, `_side_onplane` (earlier v2 drafts pruned).
