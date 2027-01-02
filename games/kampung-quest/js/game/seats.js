/* ============================================================================
 * FILE: seats.js
 * PURPOSE: Finds the places a figure can really sit (hawker stools, park benches, the bus
 *          stop bench) from the world colliders, and hands them out to NPCs.
 * BUSINESS CONTEXT: AC-5 (NPCs sit and eat). Heights follow the world builders: table sets
 *   have four stools (top 0.60 m, 1.12 m from the centre), benches have a 0.50 m seat.
 *   Every seat is checked once (PLAY-018 AC6): a seat whose spot, knees or feet are over a shrub, a hedge, a planter,
 *   a tree bed or a bush is turned round when that fixes it (a bench facing a hedge) or dropped, so nobody (NPC,
 *   crowd extra or the hero) ever sits "in a bush"; `rejected` lists what was dropped and why.
 * DEPENDENCIES: world.colliders (kind "table" | "bench" | "bus-bench" | "bus-bench-n"), world.heightAt, world.group (the
 *   foliage meshes), KQ.Figures.seatDrop (applied by the caller).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const STOOL_TOP = 0.6;
  const BENCH_TOP = 0.5;
  /** Seat edge in front of a seat's centre: a bench is 0.5 m deep; a stone stool is round, 0.2 m from its middle to its rim. */
  const STOOL_ROUND = 0.2;
  /** Each leg hangs this far beside the middle of a round stool, where the rim is nearer. */
  const LEG_SIDE = 0.1;
  const BENCH_FRONT = 0.25;
  /** Table top height (a table is drawn 0.86 m up with a 0.035 m thick top, world/trees.js). */
  const TABLE_TOP = 0.895;
  /** A hawker table is a disc this wide (world/trees.js): a seated person's knees must stay out of it. */
  const TABLE_R = 0.62;
  /** A stool's centre is this far from the table's centre (world/trees.js and hawker-dress.js draw it there). */
  const STOOL_R = KQ.WorldParts.STOOL_R;

  // ------------------------------------------------------------------ foliage: where nobody may sit
  /** Meshes of the world that are plants, planting beds or trunks (the "batch:" ones hold world-space triangles). */
  const FOLIAGE_MESH = /^batch:(hedge|leaf|soil)(@|$)/; // heavy buckets are chunked as `batch:<key>@<cell>`
  const ROUND_MESH = /^(shrubs|treeTrunks|treeTrunksStreet)$/;
  const CELL = 2;
  /** The plants' footprint (discs for shrubs and trunks, triangles for hedges and beds), once per world. */
  const indexes = new WeakMap();

  const cellKey = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);

  /** Add `item` to every grid cell its box (x0..x1, z0..z1) touches. */
  function bin(grid, item, x0, x1, z0, z1) {
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx += 1)
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz += 1) {
        const k = cx * 100003 + cz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(item);
      }
  }

  /** Shrubs and trunks are instanced: one disc per instance (radius from the instance's own scale). */
  function addRound(idx, mesh) {
    const m = new THREE.Matrix4();
    const trunk = mesh.name !== "shrubs";
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, m);
      const e = m.elements;
      const sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[8], e[9], e[10]));
      const r = trunk ? 0.5 * sc : 0.95 * sc;
      bin(idx, { x: e[12], z: e[14], r }, e[12] - r, e[12] + r, e[14] - r, e[14] + r);
    }
  }

  /** Hedge, leaf and bed meshes are merged world-space triangles: keep each one's footprint on the ground. */
  function addTriangles(idx, mesh) {
    const p = mesh.geometry.attributes.position;
    const ix = mesh.geometry.index;
    const n = ix ? ix.count : p.count;
    const corner = function (k) {
      const i = ix ? ix.getX(k) : k;
      return { x: p.getX(i), z: p.getZ(i) };
    };
    for (let t = 0; t + 2 < n; t += 3) {
      const [a, b, c] = [corner(t), corner(t + 1), corner(t + 2)];
      const [x0, x1] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x)];
      bin(idx, { tri: [a, b, c] }, x0, x1, Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z));
    }
  }

  /** Look through the plants of a world, one mesh a step (a generator); the index is used once all are in it. */
  function* indexPlants(world) {
    const idx = new Map();
    const plants = [];
    if (world.group) {
      world.group.updateMatrixWorld(true);
      world.group.traverse(function (o) {
        if (!o.isMesh) return;
        if (ROUND_MESH.test(o.name) && o.isInstancedMesh) plants.push(() => addRound(idx, o));
        else if (FOLIAGE_MESH.test(o.name)) plants.push(() => addTriangles(idx, o));
      });
    }
    for (const add of plants) {
      add();
      yield;
    }
    indexes.set(world, idx);
  }

  /** The plants' footprint index of a world (empty for a world without a scene group, e.g. a test stub). */
  function foliageIndex(world) {
    if (!indexes.has(world)) for (const step of indexPlants(world)) void step;
    return indexes.get(world);
  }

  /** Is (x, z) inside the triangle (a 15 cm margin each way counts as inside)? */
  function inTriangle(t, x, z) {
    const [a, b, c] = t;
    const d = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (Math.abs(d) < 1e-9) return false;
    const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / d;
    const v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / d;
    const m = 0.15 / Math.sqrt(Math.abs(d));
    return u > -m && v > -m && u + v < 1 + m;
  }

  /** Is the spot (x, z) over a shrub, a hedge, a planting bed or a trunk? */
  function onFoliage(world, x, z) {
    const list = foliageIndex(world).get(cellKey(x, z)) || [];
    return list.some((f) => (f.tri ? inTriangle(f.tri, x, z) : Math.hypot(x - f.x, z - f.z) < f.r));
  }

  /** Does a person sitting at the seat touch a plant: the hips, the knees or the feet? */
  function seatInFoliage(world, s) {
    const dx = Math.sin(s.heading || 0);
    const dz = Math.cos(s.heading || 0);
    const reach = [0, (s.front || 0.25) + 0.1, (s.front || 0.25) + 0.45];
    return reach.some((d) => onFoliage(world, s.x + dx * d, s.z + dz * d));
  }

  /** Why the seat is no good ("in foliage"), or null. Benches are tried the other way round first. */
  function check(world, s) {
    if (!seatInFoliage(world, s)) return null;
    if (s.kind === "bench") {
      const turned = Object.assign({}, s, { heading: s.heading + Math.PI });
      if (!seatInFoliage(world, turned)) {
        s.heading = turned.heading;
        return null;
      }
    }
    return "in foliage";
  }

  /** The seats that are left once those over plants are dropped; `Seats.rejected` says which and why. */
  function validated(world, seats) {
    const kept = [];
    seats.forEach(function (s) {
      const why = check(world, s);
      if (why) G.Seats.rejected.push({ x: s.x, z: s.z, kind: s.kind, why });
      else kept.push(s);
    });
    return kept;
  }

  /** The middle point of a collider box. */
  function centre(c) {
    return { x: (c.minX + c.maxX) / 2, z: (c.minZ + c.maxZ) / 2 };
  }

  /** Four stool seats around a table, each facing the table. */
  function stools(c) {
    const m = centre(c);
    const round = c.stool || STOOL_ROUND;
    const out = [];
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const x = m.x + Math.cos(a) * STOOL_R;
      const z = m.z + Math.sin(a) * STOOL_R;
      out.push({
        x,
        z,
        y: STOOL_TOP, // the stool meshes sit at absolute heights (world/trees.js), not on the terrain
        heading: Math.atan2(m.x - x, m.z - z),
        kind: "stool",
        front: Math.sqrt(round * round - LEG_SIDE * LEG_SIDE),
        round,
        table: { x: m.x, z: m.z, top: TABLE_TOP, r: TABLE_R },
      });
    }
    return out;
  }

  /**
   * Two seats side by side on a bench, along its long side and facing out across it (`heading` is the facing for a
   * bench that runs along x; one that runs along z faces +x / -x). `zc` overrides the slab's centre line.
   */
  function benchSeats(c, heading, top, zc) {
    const m = centre(c);
    const alongZ = c.maxZ - c.minZ > c.maxX - c.minX && zc === undefined;
    const face = heading === 0 ? Math.PI / 2 : -Math.PI / 2;
    return [-0.45, 0.45].map((d) => ({
      x: alongZ ? m.x : m.x + d,
      z: alongZ ? m.z + d : zc === undefined ? m.z : zc,
      y: top,
      heading: alongZ ? face : heading,
      kind: "bench",
      front: BENCH_FRONT,
    }));
  }

  /** How far in front of a bench's edge a hedge or wall must be to leave room for a sitter's legs. */
  const LEGROOM = 0.75;

  /**
   * The way a free-standing bench faces: `want` (alternating along the row) unless something solid (a hedge, a
   * wall, a planter) stands within a leg's length in front of it, then the other way, so nobody sits with their
   * knees in a hedge. A bench with no clear side keeps `want`.
   */
  function benchFacing(world, c, want) {
    const blocked = (heading) => {
      const dz = heading === 0 ? 1 : -1;
      const near = dz > 0 ? c.maxZ : c.minZ;
      const z0 = dz > 0 ? near : near - LEGROOM;
      const z1 = dz > 0 ? near + LEGROOM : near;
      return world.colliders.some(
        (o) =>
          o !== c &&
          o.kind !== "bench" &&
          o.maxX > c.minX &&
          o.minX < c.maxX &&
          o.maxZ > z0 &&
          o.minZ < z1,
      );
    };
    if (!blocked(want)) return want;
    return blocked(want === 0 ? Math.PI : 0) ? want : want === 0 ? Math.PI : 0;
  }

  /** Only a hawker / void-deck table set (a 1.5 m square collider, world/trees.js) has stools; a shop's coffee table has none. */
  function isTableSet(c) {
    const w = c.maxX - c.minX;
    const d = c.maxZ - c.minZ;
    return w > 1.4 && w < 1.6 && d > 1.4 && d < 1.6;
  }

  /** How far behind a stool one steps up to it, a body's radius, and how far from the table's middle a sitter comes in by the side (m). */
  const STEP_UP = 0.7;
  const BODY_R = 0.28;
  const SIDE_R = 1.25;

  /** A stool with something behind it (the back rail of a stone table) is sat on from its side. */
  function sideEntry(world, s) {
    const bx = s.x - Math.sin(s.heading) * STEP_UP;
    const bz = s.z - Math.cos(s.heading) * STEP_UP;
    if (!G.Collide || !G.Collide.blockedAt(world.colliders, bx, bz, BODY_R)) return;
    const a = Math.atan2(s.z - s.table.z, s.x - s.table.x) + Math.PI / 4; // between two stools
    s.approach = { x: s.table.x + Math.cos(a) * SIDE_R, z: s.table.z + Math.sin(a) * SIDE_R };
  }

  /** All seats in the world: [{ x, z, y, heading, taken }]. */
  function build(world) {
    const seats = [];
    world.colliders.forEach(function (c, i) {
      if (c.away || c.lv === "high") return; // a MRT platform bench is parked far away while the hero is down: no seat
      if (c.kind === "table") seats.push(...(isTableSet(c) ? stools(c) : []));
      else if (c.kind === "bench")
        seats.push(...benchSeats(c, benchFacing(world, c, i % 2 ? 0 : Math.PI), BENCH_TOP));
      else if (c.kind === "bus-bench")
        seats.push(...benchSeats(c, Math.PI, BENCH_TOP, c.maxZ - 0.77)); // the slab is 0.5 m deep, 0.5 to 1.0 m in from the shelter's back
      else if (c.kind === "bus-bench-n") seats.push(...benchSeats(c, 0, BENCH_TOP, c.minZ + 0.77)); // the north-side shelter is the mirror: back at z0, facing +z
    });
    (world.seatSpots || []).forEach((s) => seats.push(Object.assign({ kind: "chair" }, s)));
    G.Seats.rejected.length = 0;
    // while the town streams most of its hedges are still to come: `recheck` looks when all of them stand
    const real = KQ.WorldParts && KQ.WorldParts.Stream.pending() ? seats : validated(world, seats);
    real.forEach(function (s) {
      s.taken = null;
      if (s.kind === "stool") sideEntry(world, s);
    });
    return real;
  }

  /**
   * Try the seats again once the whole town is there (hedges far from the start are made after it, boot-stream.js):
   * takes those in plants out of the list and returns them. In steps (a generator).
   */
  function* recheck(world, seats) {
    yield* indexPlants(world);
    const good = new Set(validated(world, seats));
    const gone = seats.filter((s) => !good.has(s));
    if (gone.length) seats.splice(0, seats.length, ...good);
    return gone;
  }

  /** Claim the free seat nearest to (x, z) within maxDist for `who`, or null. */
  function claim(seats, x, z, maxDist, who) {
    let best = null;
    seats.forEach(function (s) {
      if (s.taken && s.taken !== who) return;
      const d = U.dist(x, z, s.x, s.z);
      if (d <= maxDist && (!best || d < best.d)) best = { s, d };
    });
    if (!best) return null;
    best.s.taken = who;
    return best.s;
  }

  /** Free every seat held by someone. */
  function release(seats, who) {
    seats.forEach(function (s) {
      if (s.taken === who) s.taken = null;
    });
  }

  G.Seats = { build, recheck, claim, release, onFoliage, seatInFoliage, rejected: [] };
})((window.KQ = window.KQ || {}));
