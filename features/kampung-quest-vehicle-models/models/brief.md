# Vehicles: brief

- **What:** five vehicles for Kampung Quest at real size in metres, middle of the wheelbase at the origin, ground at y = 0. Game axes: x left, y up, z forward.
- **Reference:** the owner's three sheets in `../reference/` (untouched). Views are cut by `sheets.py`; "seal-side px 187, 69" means that cut.
- **Use:** interactive. Moving parts are separate owners with the hinges of `rig.py`.
- **Two meshes each:** this high-detail source model (47,000 to 92,000 triangles) and, after approval, a light game mesh.
- **Marks and lettering:** one atlas (`decals.py`), material `decal` (and `led` for the bus sign), so they can be swapped or taken off.
- **House style:** `features/kampung-quest-hero-model/models/MODELING.md` and `CHARACTER-RECIPE.md` (reference page, image planes, traced source model, approval, game mesh, packing, rig, contact checks).

| Script                                                  | Does                                                              |
| ------------------------------------------------------- | ----------------------------------------------------------------- |
| `seal_`, `alphard_`, `dyna_`, `bus_`, `vstrom_model.py` | one vehicle each, traced from its views                           |
| `vkit.py`, `car.py`, `parts.py`                         | the kit: skins, cuts, lofts, tubes, wheels, seats, mirrors        |
| `planes.py`                                             | image planes in Blender and the conflicts between views           |
| `check.py`, `compare.py`, `poke.py`, `fit.py`           | outline error, side by side, lining showing through, driver's fit |
| `rig.py`, `show.py`, `reel.py`, `lineup.py`, `group.py` | moving parts, pictures, clips, colour line-ups                    |
