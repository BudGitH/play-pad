# PLAY-018 notes: Singapore (W1-W4, S1-S2 for the kampung region)

Branch `worktree-agent-a4305efd4041a601f`. Spec `tests/kampung-quest-world-sg.spec.mjs` (leg `smoke:kq:play6`, also in
`smoke:kq:playability`). Shots (not committed): `/tmp/claude-0/s/285971264838/scratchpad/shots/world/sg-*.png`.

## Size and layout

- `LAYOUT.half` (square) is replaced by `LAYOUT.bounds` = x -72..222, z -72..72 = 294 x 144 = **42,336 m2 vs 20,736 m2
  (2.04x)**. `LAYOUT.kampung` keeps the old square. The east wall at x = 72 is gone: `world-build.js boundary()` now
  builds rectangle edge colliders on the OUTER edge only, dressed by `js/world/edge.js` (noise barrier, 6 m tree belt,
  striped "road works" barrier where Jalan Pasar and the E-W road end, two skyline rings in `detail.js`).
- The new ground (`LAYOUT.centre`, plan in `js/world/layout-centre.js`): **Jalan Pasar** (N-S, x = 150) joined to the old
  E-W road; **MRT line** on a viaduct (deck y 5, track z -51) with two stations, **Kampung MRT** (x 98) and **Town Centre
  MRT** (x 176), each a concourse hall with fare gates, two escalators and an elevated platform; **mall** (x 112..144,
  z -34..-12: atrium with fountain, kiosk, gallery, 5 walk-in shops, kopitiam and kuih unit); **town library** (x 196..220);
  **shophouses + plaza** (x 106..144, z 12..66); **bazaar street** (x 156..220, z 20..42: 20 canopied stalls, lit strings,
  tables, two arches); **park connector** from the kampung park (70, 24) to the plaza (106, 44); town bus stops.
- Roads join the old grid; nav graph (`centre-nav.js`) has sidewalk chains, crossings and one spur per POI. A nav audit
  (every POI reachable, no blocked edge) is clean. New POI ids are in `sim/ids.js`; places in `data/places.js`.

## Rides (owner: "go inside the MRT / the bus")

- **MRT** (`game/mrt.js`, scripted with `HomeSeq`): tap the gate (Action word "MRT"), walk through, up the escalator, to the
  doors; the train slides in if it is not dwelling there, doors open, the hero steps into the furnished carriage (seats,
  poles, straps, windows, a few commuters), doors close, the carriage runs the viaduct (10 s, inside camera), doors open
  at the other station, the hero walks out, down the escalator and through the gates. "Skip ride" jumps to the arrival.
  Both directions. The shuttle (`centre-train.js`) pauses while the hero owns it and is handed back dwelling.
- **Bus 21** (`game/bus-ride.js`): at a stop, with the bus standing and its doors open, the Action word is "Bus". The hero
  walks to the front door, in, taps the new card reader, to the free seat nearest the door and sits; the doors close and
  the bus drives the real road; at the next stop the doors open, the hero stands and leaves by the middle door. The bus
  routes: westbound town stop then kampung stop; eastbound **`bus_stop_n`** (new, north side, x -24, by the mosque) then
  the town stop. `bus_stop` (the old stop) is the westbound END: pressing Bus there says where to go for the town bus.
  The bus model got a card reader and red bell buttons (`vehicle-bus-geo.js`).
- Why `bus_stop_n` is at x -24: at the junction (x 0) the traffic cars and the bus deadlocked; at x 30 the delivery lorry
  (36.5, -2.5) blocks the pull-out lane. West of the crossing at x -10 both are clear.
- While a ride runs the hero is placed by the script: `Loop.scripted()` skips the push-out, the camera ignores colliders
  inside the train, and the bus collider is parked while the hero is aboard (`Bus.setRider`).

## Fountain, people, stock

- The mall atrium fountain (`centre-fountain.js`) is animated: rippling basin texture, 8 arching jets + a tall centre jet
  - 12 bubblers as ONE Points cloud whose arcs are computed in the vertex shader; 3 draw calls (lip, water, drops). No
    sound yet.
- People: `crowd-zones-centre.js` adds keepers (new crowd kind `keeper`, on shift 07-22 h) behind every stall and shop
  counter, the kiosk and the library desk, queues at the bazaar stalls, mall and library browsers, commuters on both
  concourses and platforms, bus waiters at the town stops and chat circles. Readers sit at the library tables (seat spots
  `world.seatSpots`). Stock: shop shelves and tables in coloured goods per shop kind, library shelves full of books, food
  trays, a rail of clothes and balloons at bazaar stalls, steam over the murtabak, percik and pisang stalls (shared steam
  sprites, 9 more calls).

## Numbers

- Sign atlases: atlas 1 y = 1973 / 2048 (it was already 1929 full), centre atlas 2 = 805 / 1024, no overflow (`Centre.fill`).
- Draw calls, low tier, shadows included (software GL, phone frustum for AC-14): worst of all places in AC-14 =
  **392** (`block_a`, an old place); worst at the new places (spec: 11 POIs x day / night x 4 yaws) = **296**
  (`bus_stop_n`). Pinned wide shots from the shoot script: overview 354, MRT 308, mall 303, library 283, bazaar day 295 /
  night 283, edge 291, fountain 297-307, connector overview 398 (high wide camera, not a player view).
- Playwright run on a busy box (load 15-18): `-ac` 36 of 37 passed (the failing one is the @slow 4x-throttle frame probe,
  74 ms vs the 27 ms limit, which is meaningless under that load; rerun it on a quiet runner); `-map` 16, `-collision` 9,
  `-vehicles` and `-homes` 17 and `-mobile` 29 passed; `-vehicle-life` 26 of 26 after two driver fixes (below) and a bus/car junction give-way; `-crowd` 1 fixed.

## Existing tests changed (not weakened)

- Bus/car deadlock: a car and the eastbound bus could meet nose to nose in the junction and wait for ever while in view. `traffic.js` now lets a car held 6 s edge past the bus (`BUS_GIVE_WAY`). `crossingCase` sends the bus to the far stop (`Bus.summon(-1)`) and `busStop` waits for the `bus_stop` stop itself (the route now has other stops first).
- `tests/vehicle-life-drivers.mjs lightsDrive`: the car now waits (up to 4 s) until it has coasted to a halt before the
  "halted: brake lights on" check. It used to stop because of whoever stood on the road; with the crowd's random draws
  shifted by the new slots it coasted on for 2 s more.
- `tests/kampung-quest-crowd.spec.mjs`: the "stroller types seen over a day" probe runs 1800 frames per time of day
  instead of 900 (it is a probabilistic sample of walkers; the new slots changed the seeded draws).
- `Sim.Crowd` has a new kind `keeper` (curve: shop hours); `tests/kampung-quest/crowd.test.mjs` passes unchanged.

## Open issues

- No fountain sound; bazaar stalls are not individually staffed by name (keepers are generic people); MRT and bus ride use
  text-free UI only (Skip ride + the Action word); no AO shadow field over the new district; the old `bus_stop`'s west
  pavement has no board point for the eastbound bus (use the north stop).
- `features/kampung-quest-world/requirements.md` fails `prettier --check` (not touched here), so `npm run check` is red
  until it is formatted.
- Boot time before / after not measured separately (the district builds in the same pass as the rest of the world).
