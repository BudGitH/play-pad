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
- v2 p7 - owner's circled artifacts fixed at the cause (3 fix-up jobs). **Arms:** the slice tracer turned every detached front run under the arm into a torso-deep ellipse, which hung fins under the forearm and elbow; those runs are now left to the arm tube, whose per-column extents are median + mean filtered along x, with the hand flattened on a ramp instead of a step. **Ears:** rim and fold tubes had blunt open ends at the lobe (notch / crease); both now taper to a point and the rim ends inside the disc; ear clip band widened to z 0.90-1.13. **Hairlines** at mouth height in 3/4 views: 1-voxel islands left by the ear clip were stretched by the volume-preserving Laplacian; loose parts under 2000 verts are deleted after the remesh. Front 5.2 %, side 3.8 %, back 10.8 %. Close-ups `clay/dani_v2_p7_closeups.png`. Left: a faint vertical shading line on the side of the head (not circled).
- v2 p8-p10 - owner asked for toes and fingers too (p7 toes read as beads, fingers as sausages). Fingers, thumb and toes are now ellipsoids merged into the body mesh (then `add_digits`), not separate parts. Joined before the main remesh + smoothing (p8) they melted away entirely; joined after it, with a second 3.5 mm remesh and a 4-iteration corrective smooth (p9), they blend at the root and keep shallow gaps: soft rounded feet with small toes, big toe larger; the hand did **not** work: in close-up it was thin spikes on a flat slab (first logged here as a good mitten hand, which was wrong; replaced in p11). p10 lengthens the fingers a little. Front 5.26 %, side 3.86 %, back 10.75 %. Close-ups `clay/dani_v2_p10_digits.png`; turntable `video/dani_v2_turntable.mp4`: 72 PNG stills every 5 deg (720x900, Eevee 16 samples, Standard, ortho, fixed camera and lights, planes and guides hidden) stitched with ffmpeg at 24 fps, 3 s a turn, played twice (6 s, 0.7 MB), no interpolation; stills `clay/dani_v3_{front,q34,side,back}.png`.
- v2 p11 - seven review fixes in one edit, dry-run locally, then confirmed on the worker in 2 build jobs. **Hand:** a real cage (palm rings, four fingers, thumb) subdivided and sewn to the cut wrist after the last remesh; the wrist ring takes the arm's own section and fades over 25 mm. **Head:** lofted from smoothed squared radii that reach zero at the crown, ear rows bridged, left out of the voxel hull: round dome, no band. **Back ridge:** it was the near hand crossing the back in the side crop; those rows are bridged. **Singlet:** cut along a smooth field, trim is a constant 7.5 mm, nothing above the neckline. **Mouth:** carved in, teeth 10 mm behind the lips. **Eyes:** iris discs wrapped on the eyeball, mirrored at x = +-0.110. Front 5.70 %, side 3.52 %, back 11.29 %: front and back are up ~0.5 on p10; the overlay shows the missing edge at the hand, forearm and head sides (1-3 px). Left: a slight bend in the rear armhole trim and a soft crease on top of the arm behind it. Contact sheet `clay/dani_v2_p11_checks.png`; turntable `video/dani_v3_turntable.mp4`: 36 stills every 10 deg, 12 fps, 3 s a turn, played twice; stills `clay/dani_v3_*.png` replaced.

### Lessons that apply to every character

- Join hands (anything with thin gaps) **after** the last voxel remesh: match the wrist rings, fade the section, bridge. Blobs plus remesh give spikes.
- Never clip a profile band hard. Mark bad rows (ears, a hand in front of the back) as missing and bridge them with penalised smoothing; a moving average widens the last slices and flattens a crown.
- Voxelised smooth surfaces terrace. Loft the head and add it at the fine remesh.
- Cut cloth edges along a smooth field, not per face; dissolve slivers before pushing shells out.
- Every build job writes one contact sheet and prints numbers (loose parts, open edges, crown width, teeth against lips, iris x, back profile). Then zoom: the numbers all passed while a glancing-light band, trim tears and off-centre irises were still visible.
- Dry-run with the same Blender version as a Python module (`bpy`) and stand-in reference planes: ~20 s a build. Still confirm on the worker; it showed a crumb of 8 vertices the dry run did not.
