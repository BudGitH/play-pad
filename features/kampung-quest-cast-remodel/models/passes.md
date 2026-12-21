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
