/* Kampung Quest — ground, roads, kerbs, sidewalks, markings, zebra crossings with Belisha
   beacons, and street lamps (KQ.WorldParts.Roads). Everything is pushed into the shared Batch. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const FAR = 300; // roads run on past the town edge into the fog (the town ends at L.bounds, see edge.js)

  /** Where the roads end: 12 m past the playable rectangle (a road barrier stands at the edge); at the beach in the east. */
  function reach(L) {
    const b = L.bounds;
    return { x0: b.x0 - 12, x1: L.road.x1, z0: b.z0 - 12, z1: b.z1 + 12 };
  }

  /** The E-W road's east pavement on side s as spans of x: broken where another road joins. */
  function eastSpans(L, from, e, s) {
    const at = L.mouths(s);
    const h = L.road.half;
    return at.concat(e.x1 + h).map((x, i) => [i ? at[i - 1] + h : from, x - h]);
  }

  /** Grass ground + asphalt carriageways (the E-W road and the main N-S road, to just past the town edge). */
  function carriageways(B, L) {
    const r = L.road.half;
    const e = reach(L);
    B.aabb("grass", -FAR * 1.6, -0.2, -FAR * 1.6, L.gelam.quay, 0, FAR * 1.6); // the land ends at the bay
    // over the water the road lies on the bridge deck (gelam-bay.js), from there on the ground of Pasir Ris
    B.aabb("asphalt", e.x0, -0.2, -r, e.x1, 0.01, r, 0x707070);
    B.aabb("asphalt", -r, -0.2, e.z0, r, 0.012, -r, 0x707070);
    B.aabb("asphalt", -r, -0.2, r, r, 0.012, e.z1, 0x707070);
  }

  /** Sidewalk slabs and kerbs along both sides of both roads (corners shared). */
  function sidewalks(B, L) {
    const r = L.road.half;
    const w = L.road.walk;
    const k = L.road.kerb;
    const e = reach(L);
    [-1, 1].forEach((s) => {
      const a = s < 0 ? -w : r;
      const b = s < 0 ? -r : w;
      B.aabb("paving", e.x0, 0, a, -r, k, b);
      eastSpans(L, r, e, s).forEach(([x0, x1]) => B.aabb("paving", x0, 0, a, x1, k, b));
      kerbLine(B, s, r, k, e, L);
      const run = { cx: 0, side: s, bays: L.road.bays };
      P.Bays.pavement(B, L, Object.assign({ z0: e.z0, z1: -w }, run));
      P.Bays.pavement(B, L, Object.assign({ z0: w, z1: e.z1 }, run));
    });
  }
  /**
   * Lay the 0.2 m kerb strips beside the E-W road on side s (-1 / 1), and round the corners of the
   * crossroads (parking-bays.js lays the N-S road's from there on).
   */
  function kerbLine(B, s, r, k, e, L) {
    const e0 = s < 0 ? -r - 0.2 : r;
    const e1 = e0 + 0.2;
    B.aabb("concrete", e.x0, 0, e0, -r, k + 0.015, e1);
    eastSpans(L, r, e, s).forEach(([x0, x1]) => B.aabb("concrete", x0, 0, e0, x1, k + 0.015, e1));
    B.aabb("concrete", e0, 0, -L.road.walk, e1, k + 0.015, -r);
    B.aabb("concrete", e0, 0, r, e1, k + 0.015, L.road.walk);
  }

  /** Dashed white centre lines and the E-W road's solid yellow kerb lines. */
  function laneLines(B, L) {
    const r = L.road.half;
    const y = 0.02;
    const e = reach(L);
    for (let t = e.x0; t < e.x1; t += 6) {
      if (
        Math.abs(t) < r + 4 ||
        nearCrossing(L, t) ||
        L.mouths(-1).some((x) => Math.abs(t + 1.5 - x) < r + 2)
      )
        continue;
      B.box("marking", t + 1.5, y, 0, 3, 0.01, 0.12, 0xf2f2ee);
    }
    for (let t = e.z0; t < e.z1; t += 6) {
      if (Math.abs(t) < r + 4 || nearCrossing(L, t)) continue;
      B.box("marking", 0, y, t + 1.5, 0.12, 0.01, 3, 0xf2f2ee);
    }
    [-1, 1].forEach((s) => {
      const c = s * (r - 0.25);
      B.aabb("marking", e.x0, y - 0.005, c - 0.05, -r, y + 0.005, c + 0.05, 0xe8b818);
      eastSpans(L, r, e, s).forEach(([x0, x1]) =>
        B.aabb("marking", x0, y - 0.005, c - 0.05, x1, y + 0.005, c + 0.05, 0xe8b818),
      );
    });
  }
  /** Is position t along the road within 9 m of a zebra crossing? (no street furniture there) */
  function nearCrossing(L, t) {
    return L.crossings
      .concat(L.centre.crossings.filter((c) => c.axis === "x"))
      .some((c) => Math.abs(c.at - t) < 9);
  }

  /** Zebra stripes, zig-zag approach lines and a Belisha beacon each side. */
  function crossing(B, L, c, colliders) {
    const r = L.road.half;
    const along = (a, b) => (c.axis === "x" ? [c.at + a, b] : [b, c.at + a]);
    for (let s = -r + 0.35; s < r - 0.3; s += 1.0) {
      const p = along(0, s + 0.25);
      if (c.axis === "x") B.box("marking", p[0], 0.022, p[1], 3.2, 0.01, 0.5, 0xf6f6f2);
      else B.box("marking", p[0], 0.022, p[1], 0.5, 0.01, 3.2, 0xf6f6f2);
    }
    zigzags(B, c, r);
    [-1, 1].forEach((side) => {
      const p = along(-2.2, side * (r + 0.75));
      beacon(B, p[0], p[1], colliders);
    });
  }
  /** Paint the zig-zag no-parking marks either side of a zebra crossing. */
  function zigzags(B, c, r) {
    [-1, 1].forEach((dir) => {
      for (let i = 0; i < 6; i++) {
        const a = dir * (2.4 + i * 1.0);
        const rot = (i % 2 ? 0.5 : -0.5) + (c.axis === "x" ? 0 : Math.PI / 2);
        [-1, 1].forEach((side) => {
          const b = side * (r - 0.45);
          const x = c.axis === "x" ? c.at + a : b;
          const z = c.axis === "x" ? b : c.at + a;
          B.box("marking", x, 0.021, z, 1.1, 0.01, 0.1, 0xf2f2ee, rot);
        });
      }
    });
  }
  /** Singapore-style Belisha beacon: black/white striped pole, amber globe. */
  function beacon(B, x, z, colliders) {
    P.collide(colliders, x - 0.07, x + 0.07, z - 0.07, z + 0.07, "post");
    for (let i = 0; i < 6; i++)
      B.cyl("paint", x, 0.3 + i * 0.4, z, 0.06, 0.4, 10, i % 2 ? 0x1b1b1b : 0xf4f4f0);
    B.geo(
      "beacon",
      P.cached("sph", () => new THREE.SphereGeometry(0.22, 16, 10)),
      P.compose(x, 2.75, z, 0, 1, 1, 1),
    );
  }

  /** A street lamp (modelled: pole, arm, head); returns the head position. */
  function lamp(B, x, z, ry) {
    P.Env.put(B, "lamp_street", x, 0, z, ry);
    return new THREE.Vector3(x + Math.sin(ry) * 1.05, 5.0, z + Math.cos(ry) * 1.05);
  }

  /** Lamps every ~16 m along the outer edge of the two kampung roads' sidewalks inside the town (Jalan Pasar's are in centre-roads.js). */
  function lamps(B, L, out, colliders) {
    const e = L.road.walk - 0.35;
    const add = (x, z, ry) => {
      out.push(lamp(B, x, z, ry));
      P.collide(colliders, x - 0.2, x + 0.2, z - 0.2, z + 0.2, "lamp");
    };
    const b = L.bounds;
    const lot = L.centre.busPark;
    for (let t = b.x0 + 6; t <= L.road.x1 - 4; t += 16) {
      if (Math.abs(t) < 9 || L.mouths(-1).some((x) => Math.abs(t - x) < 9)) continue;
      const south = t > lot.x0 && t < lot.x1 ? lot.back - 0.3 : e; // behind the bus park, out of the buses' way
      add(t, -e, 0);
      add(t, south, Math.PI);
    }
    for (let t = b.z0 + 6; t <= b.z1 - 4; t += 16) {
      if (Math.abs(t) < 9) continue;
      [-1, 1].forEach((s) => add(s * e, t + 8, s < 0 ? Math.PI / 2 : -Math.PI / 2));
    }
  }

  /** Build the whole street network. `ctx.lamps` collects lamp-head positions. */
  function build(B, ctx) {
    const L = ctx.L;
    carriageways(B, L);
    sidewalks(B, L);
    laneLines(B, L);
    L.crossings.forEach((c) => crossing(B, L, c, ctx.colliders));
    lamps(B, L, ctx.lamps, ctx.colliders);
  }

  P.Roads = { build, lamp, beacon, reach, crossing };
})((window.KQ = window.KQ || {}));
