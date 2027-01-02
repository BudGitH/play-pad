/* ============================================================================
 * FILE: prayer-places.js
 * PURPOSE: The places in Singapore where the hero can pray under a roof (G.PrayerPlaces): the three mosques and the two
 *          lifts up to the flat. Which one is nearest, and is the hero sheltered from the flock there?
 * BUSINESS CONTEXT: features/kampung-quest-flock/requirements.md (AC-F6..F10).
 * HOW IT WORKS: a mosque is its ground (a box the roosters and geese may not enter) and its gate (where they wait, the way
 *   out, how wide). The home is sheltered from the moment the lift takes the hero up until he is out in the street again.
 * DEPENDENCIES: world pois and layout, home.js, home-seq.js. HOW TO TEST: tests/kampung-quest-flock.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const EAST = Math.PI / 2;
  /** So near to a porch (m) the prayer is at that mosque. */
  const NEAR = 3;
  let made = null;

  /** The mosques of this world: { id, wudu, hall: their places, box, gate }. None in the holy cities (the Haram is one). */
  function mosques() {
    if (KQ.region === "haramain") return [];
    if (made) return made;
    const L = KQ.WorldParts.LAYOUT;
    const [m, g, p] = [L.mosque, L.gelam.mosque, L.pasir.mosque];
    const box = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ });
    made = [
      {
        id: "mosque",
        wudu: "mosque_wudu",
        hall: "mosque_hall",
        box: box(m.x0, m.x1, m.z0, m.z1),
        gate: { x: m.x1, z: (m.gate.z0 + m.gate.z1) / 2, h: EAST, w: 5 },
      },
      {
        id: "gelam",
        wudu: "masjid_gelam",
        hall: "masjid_gelam",
        box: box(g.x0, g.porch.x - 0.5, g.z - 3.6, g.z + 3.6),
        gate: { x: g.porch.x - 0.5, z: g.z, h: EAST, w: 5 },
      },
      {
        id: "pasir",
        wudu: "masjid_pasir",
        hall: "masjid_pasir",
        box: box(p.x - 6.2, p.x + 6.2, p.z - 15, p.z + 0.1),
        gate: { x: p.x, z: p.z + 0.1, h: 0, w: 6 },
      },
    ];
    return made;
  }

  const inside = (b, p, r) =>
    p.x > b.minX - r && p.x < b.maxX + r && p.z > b.minZ - r && p.z < b.maxZ + r;

  /** The mosque on whose ground (or within r metres of it) the hero stands, or null. */
  const mosqueAt = (p, r) => mosques().find((m) => inside(m.box, p, r || 0)) || null;

  /** Is a closed mosque's porch here? Then praying needs no walking (the kampung mosque has its own, wider rule). */
  const atPorch = (p) => mosques().some((m) => m.id !== "mosque" && inside(m.box, p, NEAR));

  /** The place (poi) of the nearest of these to the hero. */
  function nearest(ids) {
    const p = S().player.pos;
    const far = (id) => {
      const q = S().world.pois[id].pos;
      return Math.hypot(q.x - p.x, q.z - p.z);
    };
    return ids.filter((id) => S().world.pois[id]).sort((a, b) => far(a) - far(b))[0];
  }

  /** Where to go for a prayer: the nearest mosque's taps (`what` = "wudu") or hall, or home as well when `home`. */
  function goTo(what, home) {
    if (!mosques().length) return "mosque_" + what;
    return nearest(
      mosques()
        .map((m) => m[what])
        .concat(home ? ["home", "home_kampung"] : []),
    );
  }

  /** The gate of the lift the hero takes: they crowd right before its doors, also while these close on him. */
  function liftGate() {
    const { stand, out } = G.Home.home().street;
    const h = out.heading;
    return { x: stand.x - Math.sin(h) * 0.7, z: stand.z - Math.cos(h) * 0.7, h, w: 2.4 };
  }

  /** What shelters the hero now: { id, gate } or null. In the lift and the flat it is the home. */
  function shelter() {
    const trip = /^(up|down|back)(:|$)/.test(G.HomeSeq.name() || "");
    if (G.Home.state.inside || trip) return { id: "home", gate: liftGate() };
    return mosqueAt(S().player.pos);
  }

  G.PrayerPlaces = { mosques, mosqueAt, atPorch, goTo, shelter };
})((window.KQ = window.KQ || {}));
