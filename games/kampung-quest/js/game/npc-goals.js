/* ============================================================================
 * FILE: npc-goals.js
 * PURPOSE: Turns a schedule routine ({poi, activity, indoors}) into a concrete NPC goal:
 *          a standing spot, a seat, a prayer-row slot, a cook spot behind a stall counter,
 *          a wander area, or "indoors" (hidden unless the hero is near the door).
 * BUSINESS CONTEXT: AC-5 and business rule 5 (Muslim NPCs pray in a row facing the qibla;
 *   the imam stands in front). Hall geometry from the world: qibla is -X, columns at
 *   (-46|-38, -40|-26), mihrab on the west wall.
 * DEPENDENCIES: collide.js, seats.js, util.js, KQ.Sim.Schedule output.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const HERO_SPOT = { x: -45, z: -33 };
  /** The girl hero's place in the women's section (front rows, behind the screen); no NPC slot sits on it. */
  const HERO_SPOT_WOMEN = { x: -44.2, z: -22.7 };
  const SEAT_RANGE = 14;
  /** A standing agent turns away from a wall closer than this, and a walker needs this much room. */
  const LOOK_REACH = 0.9;
  const WALK_CLEAR = 0.4;
  /** A wanderer picks a spot at least this far (m) from where it stands. */
  const MIN_HOP = 2.5;

  const IMAM_SPOT_X = -49.2;
  /** The first places of the women's part belong to the cast, the rest to the crowd. */
  const WOMEN_KEPT = 9;
  const WOMEN = [
    "nenek",
    "makcik_siti",
    "hawker_aminah",
    "dr_nurul",
    "librarian_farah",
    "kid_aisyah",
  ];

  /** Does this neighbour pray in the women's section? */
  const isWoman = (id) => WOMEN.indexOf(id) !== -1 || Boolean(KQ.Sim.NPC_PROFILE[id].female);

  /**
   * Prayer slots. Men: the first saf (x = -45, the hero's own), shoulder to shoulder, imam alone in front,
   * all north of the hero so the camera side stays clear; the rows behind it are the crowd's (crowd-mosque.js).
   * Women: columns of three in the women's section behind the screen. Everyone faces the qibla (-X).
   */
  function buildSlots(world) {
    const men = [];
    for (let k = 0; k < 14; k += 1) {
      const z = HERO_SPOT.z - 1.6 - k * 0.8;
      if (!G.Collide.blockedAt(world.colliders, HERO_SPOT.x, z, 0.6))
        men.push({ x: HERO_SPOT.x, z, taken: null });
    }
    const women = [];
    for (let x = -37; x >= -49; x -= 2.4) {
      [-24, -22.7, -21.4].forEach(function (z) {
        const hers = U.dist(x, z, HERO_SPOT_WOMEN.x, HERO_SPOT_WOMEN.z) < 1.2;
        if (!hers && !G.Collide.blockedAt(world.colliders, x, z, 0.6))
          women.push({ x, z, taken: null });
      });
    }
    return { men, women };
  }

  /**
   * Claim a free prayer-row slot for an NPC (the imam has his own spot, women use the women's
   * rows); null when full.
   */
  function claimSlot(M, A) {
    if (A.id === "imam_hakim") return { x: IMAM_SPOT_X, z: HERO_SPOT.z };
    const list = isWoman(A.id) ? M.slots.women : M.slots.men;
    const free = list.find((s) => !s.taken || s.taken === A.id);
    if (!free) return null;
    free.taken = A.id;
    return free;
  }

  /** Free any prayer-row slot held by an NPC. */
  function releaseSlot(M, A) {
    M.slots.men.concat(M.slots.women).forEach(function (s) {
      if (s.taken === A.id) s.taken = null;
    });
  }

  /** Where a neighbour who runs a stall stands: behind the counter at the till (the cook has the stove). */
  function stallCook(id, poi) {
    const c = KQ.Counters.get(id);
    return c ? G.ServicePlan.staff(c).till : { x: poi.pos.x, z: poi.pos.z - 2.1 };
  }

  /** A personal standing spot near the POI so figures do not stack on one point. */
  function standSpot(M, A, poi) {
    const a = (U.hash(A.id) % 628) / 100;
    const r = 0.8 + (U.hash(A.id + "r") % 80) / 100;
    return G.Collide.freeSpot(
      M.world.colliders,
      poi.pos.x + Math.cos(a) * r,
      poi.pos.z + Math.sin(a) * r,
      0.4,
    );
  }

  /** A goal to sit at a free seat near a place, or null if every seat is taken. */
  function sitGoal(M, A, poi, r) {
    const seat = G.Seats.claim(
      M.seats,
      poi.pos.x,
      poi.pos.z,
      Math.max(poi.radius, SEAT_RANGE),
      A.id,
    );
    if (!seat) return null;
    A.seat = seat;
    const fit = KQ.Figures.SeatFit.at(A.rig, seat, "sit");
    return {
      kind: "sit",
      activity: r.activity,
      x: fit.x,
      z: fit.z,
      y: seat.y,
      fitY: fit.y,
      heading: seat.heading,
      ghostLeg: true,
    };
  }

  /**
   * A goal to pray in a free row spot facing the qibla, or simply stand at the mosque when the rows
   * are full.
   */
  function prayGoal(M, A, poi) {
    const slot = claimSlot(M, A);
    if (!slot) {
      const heading = lookOpen(M, poi.pos.x, poi.pos.z, poi.facing);
      return { kind: "stand", x: poi.pos.x, z: poi.pos.z, heading };
    }
    A.slot = slot;
    const women = isWoman(A.id);
    return {
      kind: "pray",
      x: slot.x,
      z: slot.z,
      heading: -Math.PI / 2,
      ghostLeg: true,
      pathPoi: women ? "mosque_hall_women" : "mosque_hall",
    };
  }

  /** A heading near `want` that looks at open space, not at a wall a step or two ahead. */
  function lookOpen(M, x, z, want) {
    return G.Collide.openHeading(M.world.colliders, x, z, want, LOOK_REACH);
  }

  /** Build the goal for a routine. Releases whatever the agent held before. */
  function goalFor(M, A, r) {
    G.Seats.release(M.seats, A.id);
    releaseSlot(M, A);
    A.seat = A.slot = null;
    const poi = M.world.pois[r.poi] || M.world.pois.park;
    if (r.indoors) {
      const heading = lookOpen(M, poi.pos.x, poi.pos.z, poi.facing);
      return { kind: "hide", x: poi.pos.x, z: poi.pos.z, heading, home: r.poi };
    }
    if (r.activity === "pray") return prayGoal(M, A, poi);
    if (r.activity === "sit" || r.activity === "eat") {
      const g = sitGoal(M, A, poi, r);
      if (g) return g;
    }
    if (r.activity === "walk" || r.activity === "play") {
      const free = r.activity === "play";
      const at = G.Collide.freeSpot(M.world.colliders, poi.pos.x, poi.pos.z, WALK_CLEAR);
      return { kind: "wander", x: at.x, z: at.z, heading: poi.facing, free, poi: r.poi };
    }
    if (r.poi.indexOf("stall_") === 0) {
      const cook = stallCook(r.poi, poi);
      return {
        kind: "stand",
        x: poi.pos.x,
        z: poi.pos.z,
        heading: 0,
        cookSpot: cook,
        stall: r.poi,
      };
    }
    const s = standSpot(M, A, poi);
    const heading = lookOpen(M, poi.pos.x, poi.pos.z, poi.facing);
    return { kind: "stand", x: s.x, z: s.z, heading, ghostLeg: false };
  }

  /** A random nearby place for a strolling / playing NPC, or null. */
  function pickWander(M, A) {
    const g = A.goal;
    const poi = M.world.pois[g.poi];
    if (g.free) {
      const a = A.rng() * Math.PI * 2;
      const r = 1 + A.rng() * Math.min(5, poi.radius * 0.7);
      return G.Collide.freeSpot(
        M.world.colliders,
        poi.pos.x + Math.cos(a) * r,
        poi.pos.z + Math.sin(a) * r,
        0.4,
      );
    }
    const nodes = G.Path.nodesNear(M.pathP, poi.pos.x, poi.pos.z, Math.min(24, poi.radius + 16));
    return strollTo(M, A, nodes);
  }

  /** The way to one of these corners that the stroller has not been at lately (no pacing between two), or null. */
  function strollTo(M, A, corners) {
    const nodes = corners.filter((n) => !G.Shoes.inHall(n));
    const seen = A.seen || (A.seen = []);
    const far = nodes.filter((n) => U.dist(n.x, n.z, A.x, A.z) > MIN_HOP); // a new spot, not a step on the spot
    const fresh = far.filter((n) => seen.every((p) => U.dist(n.x, n.z, p.x, p.z) > MIN_HOP));
    const pool = fresh.length ? fresh : far.length ? far : nodes;
    const n = pool[Math.floor(A.rng() * pool.length)];
    if (!n) return null;
    seen.push({ x: n.x, z: n.z });
    if (seen.length > 4) seen.shift();
    const way = G.Path.toNode(M.pathP, A.x, A.z, n.id);
    return { x: n.x, z: n.z, way: way && way.length ? way : null };
  }

  G.NpcGoals = {
    WOMEN_KEPT,
    buildSlots,
    goalFor,
    pickWander,
    releaseSlot,
    HERO_SPOT,
    HERO_SPOT_WOMEN,
  };
})((window.KQ = window.KQ || {}));
