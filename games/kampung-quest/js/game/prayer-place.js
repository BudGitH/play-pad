/* ============================================================================
 * FILE: prayer-place.js
 * PURPOSE: Where a prayer happens and from where it is filmed (G.PrayerPlace): a free piece of floor for the hero and
 *          his mat, as near as can be to where he stands, and a camera angle nothing stands in front of.
 * BUSINESS CONTEXT: PLAY-048. A prayer used to start exactly where the hero stood: nose to the wall, so he bowed down
 *   into it, or between two people of a row, and the front view looked out from inside the wall or a neighbour.
 * HOW IT WORKS: rings of spots round the hero; a spot is free when the floor from the step onto the mat to the
 *   forehead in sujud is clear of walls and of people who stand or sit. With no free spot near (a small bedroom) the
 *   hero stays where he is.
 * DEPENDENCIES: collide.js, crowd-zones.js (clear ground), camera.js (how far the camera gets), util.js.
 * HOW TO TEST: tests/kampung-quest-prayer-place.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;

  /** The floor a prayer needs, in metres along the qibla: from the step onto the mat to the forehead in sujud. */
  const BACK = -0.55;
  const FRONT = 1.05;
  /** Half the width of that floor, and how near (m) its middle line comes to somebody else. */
  const BODY = 0.34;
  const ROOM = 0.72;
  /** The rings round the hero: this far apart, up to this far away (m), with this many spots on each. */
  const RING = 0.4;
  const FAR = 6;
  const SPOTS = 16;
  /** A floor that differs more than this (m) is a step, not the same floor. */
  const STEP_M = 0.12;
  /** A camera angle is good with this share of its arm free, and with people this far (m) off its line. */
  const OPEN = 0.85;
  const CLEAR = 0.5;

  /** Somebody in the way counts as half the arm lost; people further than this (m) from the hero are not looked at. */
  const IN_THE_WAY = 0.5;
  const AROUND = 4;

  /** Everybody near who stands or sits in one place (people who walk by do not count). */
  function people(x, z, r) {
    const crowd = S().crowd ? S().crowd.members : [];
    const still = crowd.filter((m) => m.show > 0.3 && !(m.walker && m.path.length));
    const cast = S().npcs.agents.filter((A) => !A.hidden && A.pose !== "walk");
    return still.concat(cast).filter((p) => U.dist(p.x, p.z, x, z) < r);
  }

  /** How far (m) a point is from the line a-b. */
  function fromLine(p, ax, az, bx, bz) {
    const [dx, dz] = [bx - ax, bz - az];
    const t = U.clamp(((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    return U.dist(p.x, p.z, ax + dx * t, az + dz * t);
  }

  /** The point `d` metres ahead of a spot, toward the qibla. */
  const ahead = (at, d) => ({
    x: at.x + Math.sin(at.heading) * d,
    z: at.z + Math.cos(at.heading) * d,
  });

  /** Is the floor of a prayer at `at` free: no wall, no step, nobody on it? */
  function free(at, others) {
    const world = S().world;
    const a = ahead(at, BACK);
    const b = ahead(at, FRONT);
    if (!G.CrowdZones.segmentClear(world, a.x, a.z, b.x, b.z, BODY)) return false;
    const level = (p) => Math.abs(world.heightAt(p.x, p.z) - at.y) < STEP_M;
    if (![a, at, b].every(level)) return false;
    return others.every((p) => fromLine(p, at.x, at.z, b.x, b.z) >= ROOM);
  }

  /** The free spot nearest to `here` ({x, y, z, heading}) that can be reached in a straight line, else `here`. */
  function near(here) {
    const others = people(here.x, here.z, FAR + 2);
    if (free(here, others)) return here;
    for (let r = RING; r <= FAR; r += RING) {
      for (let i = 0; i < SPOTS; i += 1) {
        // the first spot of a ring is straight back from the wall the hero may be standing at
        const turn = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * ((Math.PI * 2) / SPOTS);
        const a = here.heading + Math.PI + turn;
        const at = { x: here.x + Math.sin(a) * r, z: here.z + Math.cos(a) * r };
        Object.assign(at, { y: here.y, heading: here.heading });
        if (!free(at, others)) continue;
        if (G.CrowdZones.segmentClear(S().world, here.x, here.z, at.x, at.z, 0.2)) return at;
      }
    }
    return here;
  }

  /** Does somebody stand between the camera of this frame and the hero, or right at the camera? */
  function crowded(frame, others) {
    const t = frame.target;
    const d = frame.dist * G.Camera.FIG * Math.cos(frame.pitch);
    const [cx, cz] = [t.x - Math.sin(frame.yaw) * d, t.z - Math.cos(frame.yaw) * d];
    return others.some((p) => fromLine(p, t.x, t.z, cx, cz) < CLEAR);
  }

  /** The same angle from the hero's other side. */
  const mirrored = (o, heading) => ({
    view: o.view,
    frame: Object.assign({}, o.frame, { yaw: 2 * heading - o.frame.yaw }),
  });

  /**
   * The first of a list of frames (each {view, frame}) that films the hero freely, from either side of him. With
   * every one blocked, the one with the most room, and rather a short arm than somebody's back in the picture.
   */
  function filmed(list, heading) {
    const t = list[0].frame.target;
    const others = people(t.x, t.z, AROUND);
    let best = null;
    for (const o of list.flatMap((v) => [v, mirrored(v, heading)])) {
      const room =
        Math.min(1, G.Camera.share(o.frame)) - (crowded(o.frame, others) ? IN_THE_WAY : 0);
      if (room >= OPEN) return o;
      if (!best || room > best.room) best = { o, room };
    }
    return best.o;
  }

  // `free` is for the tests
  G.PrayerPlace = { near, free: (at) => free(at, people(at.x, at.z, AROUND)), filmed };
})((window.KQ = window.KQ || {}));
