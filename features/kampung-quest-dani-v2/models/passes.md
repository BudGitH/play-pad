# Dani v2 - game mesh passes

One line per pass. Scripts: `dani_game.py` (mesh, UVs, atlas, joints, export) and `dani_game_shots.py` (check sheets). High mesh: pass 11 of `../../kampung-quest-cast-remodel/` (worker project `kq-cast-remodel`, `scene.blend`).

- g1 - ring-loop mesh placed by casting rays at the high surface; painted and baked 1024 atlas; joints measured from sections. Iterated in local dry runs with the same Blender version, then confirmed by one worker build (identical file size and outline numbers).
  - **Mesh:** 6,288 triangles, 97 % quads before export, one closed part, no open or non-manifold edges, no folded quads, exactly symmetric. 3,918 vertices in the GLB after UV splits.
  - **Outline against pass 11** (XOR / pass 11 area, 1000 px): front 1.36 %, side 0.59 %, 3/4 1.36 %, back 1.36 %. This includes going half way (`FIX = 0.5`) to the front reference on the forearms and hands, and widening the head by 0.5 %.
  - **Cloth:** singlet and shorts are the outer surface, no skin under them. The shorts hem turns in and up 14 mm and the leg grows out of it, so the knee (4 cm under the hem) cannot open a gap.
  - **Atlas:** `dani_atlas.png`, and `dani_atlas_blank.png` without eyes, brows and mouth. The face island is upright and symmetric, 933 px per metre; its rect and landmarks are in `dani_joints.json` (UV origin bottom left).
  - **Left over:** 279 texels (0.03 %) overlap, mostly at the ear roots, all plain skin; the ears' outer edge is a little squarer than pass 11 and their rim is only painted; a slight bend in the armhole trim; tight triangles beside the little toe.

## Lessons for the next character

- Cast rings from outside inwards; for a leg, start inside the midline or the ray hits the other leg.
- Keep the same column angles all the way down a limb. Matching each ring to the nearest rotation makes chevrons.
- Toes: use a grid read off the front of the foot, with rings bent along the toe line. Flat rings cut through it.
- Ears: sew only where the ear really touches the head, then take sections outwards. A tall root makes a web.
- Evaluate painted edges on the smooth high surface, not on the low facets, or the trim wobbles.
- Occlusion baked where the low mesh lies inside the high one comes out black: fade it there (ear roots).
- Compare each part beside the high mesh in close-up. The outline score was already under 2 % with claw toes and webbed ears.
