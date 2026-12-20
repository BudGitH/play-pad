# PLAY-018 notes: Makkah, the east road (W1-W4, M1-M3)

## Layout (x east, z north; the Haram at 0,0, spawn at 0,-95)

Makkah's play area is an L, 326,700 m2 (2.09x the old 435 x 360). Madinah is unchanged.

| Part                                           | Rectangle (x0, z0, x1, z1) |
| ---------------------------------------------- | -------------------------- |
| Old city (incl. the western desert outskirts)  | -310, -225, 125, 135       |
| East strip (the Hajj road east, Jamarat, Mina) | 125, -225, 410, 150        |
| South leg (Muzdalifah, Arafah)                 | 190, -480, 410, -225       |

One road: the old street z = -106 carries on east to x = 315, then turns south along x = 315 to z = -470
(ends in a turning bay with a shuttle stop). Footways both sides, a wider limestone pilgrims' promenade beside it,
lamps every 32 m. Distances along the road from the Haram's edge (x = 62):

- Jamarat (186, -148): about 125 m, on Mina's Makkah-side end: three oval stone walls (19 m high, through both
  bridge decks at 6.5 m and 13 m) in oval pebble basins. Walls and basins only.
- Mina (270, -106): about 210 m. 18 blocks of white tents (324 tents, ONE instanced mesh, one collider per block),
  aisles with signposts (no lettering), gravel, lamps, a shuttle stop.
- Muzdalifah (315, -270): about 410 m. Gravel both sides of the road, 160 pebble heaps (one instanced mesh), sleeping
  mats, floodlights, a small mosque (Mash'ar).
- Arafah (265, -410): about 560 m to the road, 600 m to the hill. Plain, Jabal Rahmah (hill with a stair and a white
  marker pillar on top: kept from the old build), misting poles, shade trees, tent rows and a Namirah-style mosque
  with two minarets east of the road.

Why an L and not "Madinah further east": Madinah's coordinates (600, 0) are hard-coded in sites, nav, places and
specs, so moving it was risky. The cities now meet at `KQ.HOLY.citySplit` (445; was a literal 300 in 6 places).
Makkah's east edge is x = 410, 70 m of hills away from Madinah's west edge (480).

## What changed

- New: `js/world/holy-hajj.js` (areas, edge walls, zones, promenade, hills), `holy-mina.js`, `holy-arafah.js`,
  `holy-outskirts.js` (Bedouin camp on the old Mina ground); script tags in `index.html`.
- Edited: `data/holy-sites.js` (hajj sites, `citySplit`), `holy-makkah.js` (BOUNDS box, two new ROADS, sand, city fill
  limited to x <= 215 and to the play area, backdrop ring outside it), `holy-world.js` (L edge walls, no east wall;
  instanced tents / pebbles; Madinah's west hill ring dropped because it sat at x ~ 300), `holy-nav.js` (STAND, walk
  lines, noDrive zones, Hajj cars / bikes), `holy-lots.js`, `holy-desert.js` (clear of the zones), `traffic-routes.js`
  (Mina road lanes), `crowd-holy-spots.js` (dua ring, rest groups, photo groups), `crowd-holy-more.js` (stroll group
  "hajj"), `crowd-pilgrim.js` / `crowd-pilgrim-dress.js` (dress code `hajj`), `minimap.js` (sand rect, Jamarat disc),
  `ambience.js`, `crowd-pilgrim.js` (city split).
- POI ids (`mina`, `arafah`, `muzdalifah`, `jamarat`, `miqat`) and `STAND` keys are unchanged, so missions, `goTo`
  and the tawaf guide still work. The Haram -> Jamarat -> Mina -> Muzdalifah -> Arafah walk is on the walk graph.
- Old west ground: no Mina / Arafah structures; open desert with the camel yard, oasis, caravan and a small camp.
- Edge: no wall at the old east edge (x = 125). The new outer edge (x = 410, z = 150, z = -480, the leg's west side
  x = 190) is dressed with hills; the south-west carve-out keeps the city skyline backdrop.
- Religious accuracy (M3): men in ihram bare-headed and most men at the Hajj sites in white (`hajj` dress code,
  women modest in plain white / black abayas), no figure of the Prophet, the Jamarat are walls.

## Shuttle bus (owner follow-up)

- Stops (`js/world/holy-shuttle.js`, `HolyShuttle.STOPS`): The Haram (140, -96), Mina (252, -96), Muzdalifah (303, -270),
  Arafat (302, -465); each has a shelter, an interactable `shuttle_<id>` ("Shuttle" on the Action control) and a bus
  pose with its left doors to the shelter. `js/game/shuttle.js` (`G.Shuttle`, hook `__kq.shuttle()`): a chooser card
  (the other three stops + Not now), then a `G.HomeSeq` scene: the bus pulls in, doors open, the hero walks in and
  sits (seat from `G.Rig.seatsOf`), the doors close, a short fade, the ride along the lane (east, then south; back
  along the other lane; at most about 14 s, a Skip button jumps to the stop), a fade, the doors open at the chosen
  stop, he walks out, the bus drives on and is hidden. The bus is the generic `Vehicles.build("bus")` (wheels, two
  doors, seats, poles, windows), six to seven pilgrims and a driver are crowd instances (seeds `shuttle:*` use the
  `hajj` dress code: white ihram men, modest women). The fade hides the bus turning round between lanes.
- `G.Occupants` people are drawn only inside the crowd's view range; the bus is built lazily on the first trip.
- Spec: `tests/kampung-quest-world-makkah.spec.mjs` (M3: every stop, both directions, Skip, visible wheel meshes,
  chooser, draw calls < 450 on a trip). Shots: `mk-bus-stop.png`, `mk-bus-inside.png`, `mk-bus-ride-strip.png`.

## Moving water (owner follow-up)

- There was no fountain in Makkah (only static taps and the oasis pond), so `js/world/holy-water.js` adds two plaza
  fountains south of the Haram forecourt (-18 / 18, -64.5), animates the oasis pond and the six Zamzam tap streams.
  ALL water is 3 draw calls for the whole city: one mesh of every surface (ripple shader), one of every jet and
  stream (flowing-packet shader with a sway), one Points cloud of droplets (parabolas in the vertex shader). Only
  two uniforms change per frame (time, daylight). Transparent meshes are two-sided in their index because r147
  draws a transparent `DoubleSide` mesh twice. Fog is honoured. Spec: the "fountains ... flow" case; shot
  `mk-fountain.png`.

## Open points

- "White pillar-free hill top" was read as "a white marker pillar on the hill top" (the real hill has one); say if
  the hill top should be bare.
- No traffic on the south leg: `traffic-routes.js` supports N-S routes only for the kampung (centre 0). Parked
  cars and bikes stand on the leg and can be driven; ambient cars run on the Mina road.
- Boulders are not scattered in the west outskirts (the lot test keeps them out of "sector" rectangles); scrub is.
- No train line (the optional extra); the shuttle bus below covers the road.

## Follow-ups (geography, bus camera, ground)

- **True top view, no mirror.** The big map and the radar are unchanged (north = -z at the top, +x right, heading-up radar), so a left turn in 3D is a left turn on the map. The geography was fixed in the world instead: the Hajj road runs east along z = -106, then turns south (+z) at x = 315, so Muzdalifah (315, 240) and Arafat (265, 380) lie south-east of the Haram. The leg is the old leg mirrored in z about -30 (z' = -30 - z): AREAS / BOX / edge walls / ZONES in `holy-hajj.js`, BOUNDS and the south road in `holy-makkah.js`, Muzdalifah / Arafat in `holy-arafah.js` (the stair, forecourt and tent rows mirrored too), STAND / walk graph / cars / no-drive in `holy-nav.js`, the dua spots in `crowd-holy-spots.js`, the shuttle route and stops (the bus now drives +z, so its left doors open east: the leg stops are on the east footway).
- **Distances.** Straight line from the Haram: Muzdalifah about 400 m, Arafat about 460 m (as before, 415 / 490). Along the road they grew (Muzdalifah ~600, Arafat ~740) because Mina's tents fill the road's +z side up to z = 70, so the leg cannot start earlier.
- **Spec** `tests/kampung-quest-world-makkah.spec.mjs` M2: facing north +x is on the right in 3D; on the big map a point east is right of the hero's marker (and the drawn arrow is where the view maths says), and Arafat's icon is below and right of the Kaaba's.
- **Shuttle camera**: `insideShot()` frames the seated hero three-quarter from the aisle (`follow: true` in `camera.js` keeps the pivot glued to the moving bus); a spec raycasts camera to head. The bus runs the road middle line.
- **Ground**: Muzdalifah / Arafat use the pale limestone texture (beige, not orange). Jabal Rahmah keeps its white marker pillar.
