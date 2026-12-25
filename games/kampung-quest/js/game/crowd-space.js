/* ============================================================================
 * FILE: crowd-space.js
 * PURPOSE: Room between people (G.CrowdSpace): walkers step round each other and round whoever stands on the
 *          pavement instead of walking through them, somebody who stops steps out of the way first, and no two
 *          fixed spots of the crowd are on top of each other.
 * BUSINESS CONTEXT: PLAY-044: no groups of people stuck together.
 * HOW IT WORKS: once a frame everybody on their feet is sorted into squares of CELL metres, so a walker only looks
 *   at the few people around. Rules only, nothing is drawn here.
 * DEPENDENCIES: crowd-zones.js (free ground), util.js. Used by crowd.js and crowd-walkers.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  /** Walkers keep this far (m) from each other, middle to middle; the square of the sorting grid. */
  const ROOM = 0.72;
  const CELL = 1.5;
  /** How fast (m/s) they step aside at most: a side step, not a jump. */
  const ASIDE = 0.9;
  /** Never more than this share of their own pace: a slow walker would be held for good in front of somebody. */
  const OWN = 0.6;
  /** Two standing spots closer than this are one too many. */
  const SPOT_ROOM = 0.6;

  const keyOf = (ix, iz) => ix * 73856093 + iz * 19349663;

  /** Sort everybody who stands or walks into squares (once a frame). */
  function sort(C) {
    const grid = C.grid || (C.grid = new Map());
    grid.clear();
    C.members.forEach(function (m) {
      if (m.show < 0.3 || m.slot.sit || m.mode === "ride") return;
      const k = keyOf(Math.floor(m.x / CELL), Math.floor(m.z / CELL));
      const list = grid.get(k);
      if (list) list.push(m);
      else grid.set(k, [m]);
    });
  }

  /** Everybody in the nine squares round (x, z). */
  function around(C, x, z, each) {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    for (let i = cx - 1; i <= cx + 1; i += 1) {
      for (let j = cz - 1; j <= cz + 1; j += 1) (C.grid.get(keyOf(i, j)) || []).forEach(each);
    }
  }

  /** The push (x, z) that walker m feels from the people round them; exactly on top of each other, the ids decide. */
  function push(C, m) {
    const p = { x: 0, z: 0 };
    around(C, m.x, m.z, function (o) {
      if (o === m) return;
      let dx = m.x - o.x;
      let dz = m.z - o.z;
      let d = Math.hypot(dx, dz);
      if (d >= ROOM) return;
      if (d < 0.02) {
        const a = (U.hash(m.id) % 628) / 100;
        dx = Math.cos(a);
        dz = Math.sin(a);
        d = 1;
      }
      // straight in front: pass on the left, so that two who meet do not push each other to a stop
      const ahead = -(dx * Math.sin(m.heading) + dz * Math.cos(m.heading)) / d;
      const side = ahead > 0.5 ? 0.8 : 0;
      const k = 1 - Math.min(d, ROOM) / ROOM + 0.15;
      p.x += (dx / d + side * Math.cos(m.heading)) * k;
      p.z += (dz / d - side * Math.sin(m.heading)) * k;
    });
    return p;
  }

  /** Step a walker clear of the people round them, never into a wall. */
  function apart(C, m, dt) {
    if (!C.grid || m.kind === "cyclist" || m.wtype === "cyclist") return;
    const p = push(C, m);
    const len = Math.hypot(p.x, p.z);
    if (len < 1e-3) return;
    const s = Math.min(1, len * 1.6) * Math.min(ASIDE, m.speed * OWN) * dt;
    const x = m.x + (p.x / len) * s;
    const z = m.z + (p.z / len) * s;
    if (!G.CrowdZones.clear(C.world, x, z, 0.28)) return;
    m.x = x;
    m.z = z;
  }

  /** Is anybody standing within r metres of (x, z)? */
  function anyone(C, m, x, z, r) {
    let found = false;
    if (C.grid)
      around(C, x, z, (o) => {
        if (o !== m && U.dist(o.x, o.z, x, z) < r) found = true;
      });
    return found;
  }

  /** A place beside the way where somebody can stop without standing in a crowd, or null. */
  function layBy(C, m) {
    for (let i = 0; i < 6; i += 1) {
      const a = m.draw() * Math.PI * 2;
      const r = 1.2 + m.draw() * 0.9;
      const p = { x: m.x + Math.cos(a) * r, z: m.z + Math.sin(a) * r };
      const free = G.CrowdZones.segmentClear(C.world, m.x, m.z, p.x, p.z, 0.4);
      if (free && !anyone(C, m, p.x, p.z, 1.4)) return p;
    }
    return null;
  }

  /** Does somebody stand still at this spot (not on a seat, a ride, a round or a line)? */
  const stands = (s) => !(s.sit || s.ride || s.roam || s.line || s.holy || s.mosque);

  /** Leave out the standing spots that are on top of another one; people at work keep theirs. */
  function thin(slots) {
    const kept = slots.filter((s) => stands(s) && (s.serve || s.store));
    return slots.filter(function (s) {
      if (!stands(s) || s.serve || s.store) return true;
      if (kept.some((o) => U.dist(o.x, o.z, s.x, s.z) < SPOT_ROOM)) return false;
      kept.push(s);
      return true;
    });
  }

  G.CrowdSpace = { sort, apart, layBy, thin, ROOM };
})((window.KQ = window.KQ || {}));
