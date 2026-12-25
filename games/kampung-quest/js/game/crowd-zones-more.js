/* ============================================================================
 * FILE: crowd-zones-more.js
 * PURPOSE: More fixed spots for the kampung crowd, beyond the hawker, lifts, bus stop and play
 *          areas of crowd-zones.js: people browsing or waiting outside the shops, clinic and
 *          library; picnic circles on the park and block lawns; and loners standing on the
 *          pavements (on the phone, waiting for a friend, looking around).
 * BUSINESS CONTEXT: owner feedback "add a lot more individuals and characters across both
 *   regions". Every spot is checked against the world colliders like the rest, so nobody is ever
 *   placed in a wall; the people are drawn by the one instanced kit. The only mesh here is the picnic
 *   rugs (one instanced draw): a picnic circle always sits on a rug, never on bare grass (PLAY-018 AC6).
 * DEPENDENCIES: crowd-zones.js (clear, openPoints), util.js, KQ.Sim.Crowd (circleSlots).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const C = () => KQ.Sim.Crowd;

  /** The shop fronts people wait or browse at (POI ids), and how many places each holds. */
  const SHOPS = ["minimart", "barber", "clinic", "library"];
  const SHOP_DX = [-2.3, -1.55, -0.8, 0.8, 1.55, 2.3];

  /** People standing in front of each shop, facing the door: a loose row two deep. */
  function shopSlots(world) {
    const out = [];
    SHOPS.filter((id) => world.pois[id]).forEach(function (id) {
      const poi = world.pois[id];
      SHOP_DX.forEach(function (dx, i) {
        const x = poi.pos.x + dx;
        const z = poi.pos.z + 0.9 + (i % 2) * 0.75;
        if (!G.CrowdZones.clear(world, x, z)) return;
        out.push({
          id: "shop:" + id + ":" + i,
          kind: "shop",
          x,
          z,
          heading: poi.facing === undefined ? Math.PI : poi.facing,
          group: "shop:" + id,
          index: i,
        });
      });
    });
    return out;
  }

  /** Lawns where people sit in a circle on the grass: a rectangle and how many circles it should hold. */
  const PICNIC_AREAS = [
    { name: "picnicPark", x0: 36, x1: 68, z0: 12, z1: 36, groups: 5 },
    { name: "picnicLawnAB", x0: -55, x1: -26, z0: 27, z1: 44, groups: 2 },
    { name: "picnicBlockC", x0: 34, x1: 64, z0: 38, z1: 45, groups: 1 },
    { name: "picnicPlay", x0: 12, x1: 29, z0: 12, z1: 29, groups: 1 },
    // Pasir Ris Park, clear of the footpaths and the soft floors of the playgrounds
    { name: "psPicnicPlay", x0: 564, x1: 603, z0: -241.4, z1: -234, groups: 3, outing: true },
    { name: "psPicnicLily", x0: 564, x1: 603, z0: -196, z1: -154, groups: 6, outing: true },
    { name: "psPicnicBeach", x0: 608, x1: 655, z0: -241.4, z1: -234, groups: 3, outing: true },
    { name: "psPicnicEast", x0: 664, x1: 720, z0: -241.4, z1: -204, groups: 4, outing: true },
  ];

  /** Picnic circles: 3 to 5 people sitting on the ground facing each other. */
  function picnicSlots(world) {
    const out = [];
    PICNIC_AREAS.forEach(function (area) {
      const taken = [];
      G.CrowdZones.openPoints(world, area, 1.5, 2.5).forEach(function (p) {
        if (taken.length >= area.groups || taken.some((q) => U.dist(p.x, p.z, q.x, q.z) < 7))
          return;
        taken.push(p);
        const size = 3 + Math.floor(p.r * 3);
        const gid = "picnic:" + area.name + ":" + taken.length;
        C()
          .circleSlots(p.x, p.z, size, 0.85, p.r * 6)
          .forEach((q, i) =>
            out.push({
              id: gid + ":" + i,
              kind: "picnic",
              x: q.x,
              z: q.z,
              heading: q.heading,
              group: gid,
              index: i,
              size,
              lift: RUG_Y,
              outing: area.outing,
              rug: { x: p.x, z: p.z },
            }),
          );
      });
    });
    return out;
  }

  /** A picnic rug: a gingham square 3 m across, lying 3 cm above the lawn under each circle. */
  const RUG = 3;
  const RUG_Y = 0.03;

  /** A red-and-white gingham texture for the rugs. */
  function ginghamTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#f6f1e6";
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "rgba(200,60,50,0.55)";
    for (let i = 0; i < 128; i += 32) {
      g.fillRect(i, 0, 16, 128);
      g.fillRect(0, i, 128, 16);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  /** One instanced draw of rugs, one per picnic circle (the slots carry the circle's centre as `rug`). */
  function addRugs(scene, world, slots) {
    const spots = [];
    const seen = new Set();
    slots.forEach(function (s) {
      if (!s.rug || seen.has(s.group)) return;
      seen.add(s.group);
      spots.push(s.rug);
    });
    if (!spots.length) return null;
    const geo = new THREE.PlaneGeometry(RUG, RUG);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshLambertMaterial({ map: ginghamTexture() });
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    const m = new THREE.Matrix4();
    spots.forEach((p, i) => {
      m.makeRotationY((U.hash(p.x + ":" + p.z) % 100) / 100);
      m.setPosition(p.x, world.heightAt(p.x, p.z) + RUG_Y, p.z);
      mesh.setMatrixAt(i, m);
    });
    mesh.name = "picnicRugs";
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  /** The most pavement loners, and how far apart (m) they stand. */
  const LOITER_MAX = 70;
  const LOITER_APART = 7;
  /** Offsets from a walk-graph node to try, in metres: beside the path, not on it. */
  const LOITER_SIDE = [
    [1.3, 0],
    [-1.3, 0],
    [0, 1.3],
    [0, -1.3],
  ];

  /**
   * Is this point on a carriageway (kerb to kerb of the E-W road, or of a N-S road)? A sidewalk node
   * sits 4.75 m from the road centre, so a 1.3 m offset towards the road lands inside the kerb.
   */
  function onCarriageway(x, z) {
    const L = KQ.WorldParts.LAYOUT;
    const half = L.road.half;
    return Math.abs(z) < half || [0, L.centre.ns.x].some((cx) => Math.abs(x - cx) < half);
  }

  /** The first clear spot beside a graph node that is on the pavement, or null. */
  function besideNode(world, n, rnd) {
    const start = Math.floor(rnd() * LOITER_SIDE.length);
    for (let k = 0; k < LOITER_SIDE.length; k += 1) {
      const o = LOITER_SIDE[(start + k) % LOITER_SIDE.length];
      const x = n.x + o[0];
      const z = n.z + o[1];
      if (!onCarriageway(x, z) && G.CrowdZones.clear(world, x, z)) return { x, z };
    }
    return null;
  }

  /** Is this spot in front of a counter, where its customers queue (crowd-service-plan.js)? */
  const atCounter = (p) =>
    KQ.Counters.list("kampung").some((c) => {
      const out = (p.z - c.z) * c.s;
      return Math.abs(p.x - c.x) < 2.6 && out > -0.5 && out < 2.8;
    });

  /** People standing about beside the walk graph, spread out, each facing a stable random way. */
  function loiterSlots(world, pathP) {
    const out = [];
    if (!pathP || !pathP.nodes) return out;
    const rnd = U.rng(U.hash("loiter"));
    pathP.nodes
      .map((n) => ({ n, r: rnd() }))
      .sort((a, b) => a.r - b.r)
      .forEach(function (e) {
        if (out.length >= LOITER_MAX) return;
        const spot = besideNode(world, e.n, rnd);
        if (
          !spot ||
          atCounter(spot) ||
          out.some((s) => U.dist(s.x, s.z, spot.x, spot.z) < LOITER_APART)
        )
          return;
        out.push({
          id: "loiter:" + out.length,
          kind: "loiter",
          x: spot.x,
          z: spot.z,
          heading: rnd() * 6.283,
          group: "loiter:" + out.length,
          index: 0,
        });
      });
    return out;
  }

  G.CrowdZonesMore = {
    build: (world, pathP) =>
      [].concat(shopSlots(world), picnicSlots(world), loiterSlots(world, pathP)),
    addRugs,
    RUG,
  };
})((window.KQ = window.KQ || {}));
