/* ============================================================================
 * FILE: visit-stage.js
 * PURPOSE: Moving about on a visit (G.VisitStage): the hero walks to a place round the furniture, turns to it or sits down
 *          there, and the camera comes close to what is looked at or held. Shared by the shops and the clinic.
 * BUSINESS CONTEXT: PLAY-033 ("look at things", "go through the experience"). A tap on Next never has to wait for the
 *   walk: the next place simply takes over.
 * DEPENDENCIES: home-route.js (the way round things), home-seq.js (the walk), camera.js, crowd-zones.js (`clear`).
 * HOW TO TEST: tests/kampung-quest-visits.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  /** The window of home-route.js, its middle in its own axes; walls further off do not matter. */
  const MIDDLE = { x: 8, z: -5.1 };
  const REACH = 7.5;
  /** Other places to stand when somebody or something is in the way: steps to the side and back (m). */
  const ASIDE = [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.3], [0.6, 0.1], [-0.6, 0.1], [0.4, 0.4], [-0.4, 0.4], [0.9, 0.2], [-0.9, 0.2]]; // prettier-ignore
  /** How the camera frames what is held: height above the feet, distance (m), pitch, turn to the side. */
  const FRAME = {
    tray: { lift: 1.0, dist: 1.42, pitch: 0.34, side: 0.16 },
    hang: { lift: 0.86, dist: 1.75, pitch: 0.12, side: 0.2 },
    board: { lift: 0.96, dist: 1.6, pitch: 0.16, side: 0.18 },
    hands: { lift: 1.05, dist: 1.6, pitch: 0.12, side: 0.24 },
    floor: { lift: 0.6, dist: 2.2, pitch: 0.24, side: 0.4 },
    card: { lift: 0.88, dist: 1.75, pitch: 0.12, side: 0.2 },
    chest: { lift: 0.88, dist: 1.75, pitch: 0.08, side: 0.26 },
    pair: { lift: 0.84, dist: 2.35, pitch: 0.12, side: 0.16 },
    worn: { lift: 0.9, dist: 2.2, pitch: 0.14, side: 0.3 },
    tall: { lift: 0.92, dist: 2.9, pitch: 0.05, side: 0.36 },
    none: { lift: 0.95, dist: 2.1, pitch: 0.16, side: 0.3 },
  };

  /** What the shot of now is on, for the people who would stand before it. */
  let sight = null;
  /** More that blocks the view in the shop one visits: { minX, maxX, minZ, maxZ } (shop-spots.js). */
  let screens = [];
  /** The seat the hero is on (or on the way down to, or up from), or null. */
  let seated = null;
  /** Is a visit on? Its places are chosen (on the plate of the scale, on a chair), so nothing pushes the hero off them. */
  let held = false;

  /** The things round a place that a walker must go round. */
  function roomAt(p) {
    const near = (c) => p.x > c.minX - REACH && p.x < c.maxX + REACH && p.z > c.minZ - REACH && p.z < c.maxZ + REACH; // prettier-ignore
    return {
      origin: { x: p.x - MIDDLE.x, z: p.z - MIDDLE.z },
      colliders: S().world.colliders.filter(near),
    };
  }

  /** Is a body free to stand at a point: no furniture, and nobody of the crowd or the cast there? */
  function free(x, z) {
    if (!G.CrowdZones.clear(S().world, x, z, 0.3)) return false;
    const { members } = S().crowd;
    const near = (p) => U.dist(p.x, p.z, x, z) < 0.5;
    if (S().npcs.agents.some((A) => !A.hidden && near(A))) return false;
    return !members.some((m) => !m.leaving && near(m));
  }

  /** The same seat in the list everybody chooses from (seats.js): who has it? */
  const listed = (seat) => S().npcs.seats.find((s) => U.dist(s.x, s.z, seat.x, seat.z) < 0.05);

  /** Where the hero sits down: the first free seat of a place, and how this body fits on it. */
  function sitting(spot) {
    const free = (s) => {
      const twin = listed(s);
      const held = twin && twin.taken && twin.taken !== "hero";
      return !held && !S().crowd.members.some((m) => !m.leaving && U.dist(m.x, m.z, s.x, s.z) < 0.4); // prettier-ignore
    };
    const seat = spot.seats.indexOf(seated) !== -1 ? seated : spot.seats.find(free) || spot.seats[0]; // prettier-ignore
    const fit = KQ.Figures.SeatFit.at(S().player.rig, seat, "sit");
    return { ...fit, look: spot.look, seat };
  }

  /** The place itself, or the nearest free one beside or behind it, turned to the same thing. */
  function standing(spot) {
    if (spot.seats) return sitting(spot);
    const [fx, fz] = [Math.sin(spot.heading), Math.cos(spot.heading)];
    const at = ([side, back]) => ({ x: spot.x + fz * side - fx * back, z: spot.z - fx * side - fz * back }); // prettier-ignore
    const p = ASIDE.map(at).find((q) => free(q.x, q.z)) || at([0, 0]);
    const heading = Math.atan2(spot.look.x - p.x, spot.look.z - p.z);
    return { ...p, heading, look: spot.look };
  }

  /** A step of the walk that keeps the feet on the floor, also where there is a small step up (the scale). */
  function onFloor(step) {
    const { tick } = step;
    step.tick = function (k) {
      tick(k);
      const P = S().player;
      P.pos.y = P.base = S().world.heightAt(P.pos.x, P.pos.z);
    };
    return step;
  }

  /** Move the body in one smooth go, down onto a seat or up from it, in a pose. */
  function ease(to, pose, dur, start, end) {
    let from = null;
    return {
      dur,
      start() {
        const P = S().player;
        from = { x: P.pos.x, y: P.pos.y, z: P.pos.z };
        G.Player.lock(P, null, pose);
        start();
      },
      tick(k) {
        const P = S().player;
        const e = k * k * (3 - 2 * k);
        P.pos.set(U.lerp(from.x, to.x, e), U.lerp(from.y, to.y, e), U.lerp(from.z, to.z, e));
        P.base = P.pos.y;
        G.Player.sync(P);
      },
      end,
    };
  }

  /** Down onto the seat of a spot (its record is held for the hero until `rise`). */
  function lower(spot) {
    const start = () => {
      seated = spot.seat;
      const twin = listed(seated);
      if (twin) twin.taken = "hero";
      if (seated.bare) S().player.rig.hatOff = "chair"; // nobody cuts hair under a hat
    };
    return ease(spot, "sit", 0.55, start, () => G.Audio.play("sit"));
  }

  /** Up from the seat, to where one stands before it. */
  function rise() {
    const at = seated.approach;
    const to = { x: at.x, y: S().world.heightAt(at.x, at.z), z: at.z };
    const end = () => {
      seated = null;
      S().player.rig.hatOff = false;
      G.Seats.release(S().npcs.seats, "hero");
    };
    return ease(to, "idle", 0.45, () => undefined, end);
  }

  /**
   * Walk to a spot and turn to it, or sit down there; `done()` on arrival. Up from a seat first. A new walk takes over
   * from one that is still going.
   */
  function go(room, spot, done) {
    const same = seated && seated === spot.seat;
    const from = seated ? seated.approach : { x: S().player.pos.x, z: S().player.pos.z };
    const to = spot.seat ? spot.seat.approach : spot;
    const here = same || U.dist(from.x, from.z, to.x, to.z) < 0.12;
    const way = here ? [] : G.HomeRoute.path(room, from, to);
    const last = way[way.length - 1];
    // The way ends in the last free square of its grid; the place itself may be closer to a thing than that.
    if (last && U.dist(last.x, last.z, to.x, to.z) < 0.6) way.push({ x: to.x, z: to.z });
    const legs = seated && !same ? [rise()] : [];
    legs.push(...way.map((p) => onFloor(G.HomeSeq.walk(p))));
    if (!same) legs.push(G.HomeSeq.turn(spot.heading, 0.28));
    if (spot.seat) legs.push(lower(spot));
    G.HomeSeq.play(legs, done, "visit");
  }

  /** Is there room for the camera at a point? */
  const open = (x, z) => G.CrowdZones.clear(S().world, x, z, 0.12);

  /** How far a point is from the line of sight a -> b (m); far off when it is behind the thing or the camera. */
  function offLine(p, a, b) {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const k = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz);
    return k < -0.1 || k > 0.9 ? 9 : U.dist(p.x, p.z, a.x + dx * k, a.z + dz * k);
  }

  /** How many people stand between a camera and what it shows. */
  function inWay(cam, to) {
    const cast = S().npcs.agents.filter((A) => !A.hidden);
    return S()
      .crowd.members.concat(cast)
      .filter((m) => offLine(m, cam, to) < 0.45).length;
  }

  /** Does the line of sight a -> b go through a box (its last tenth apart: that is the thing itself)? */
  function through(c, a, b) {
    for (let k = 0; k < 0.9; k += 0.06) {
      const [x, z] = [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k];
      if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ) return true;
    }
    return false;
  }

  /**
   * How much of the picture furniture and walls take: each one in the line of sight counts 1, and 0.3 for one that
   * covers what is a step to a side of the thing.
   */
  function things(cam, to) {
    const boxes = roomAt(to).colliders.concat(screens);
    const far = U.dist(cam.x, cam.z, to.x, to.z) || 1;
    const [sx, sz] = [(to.z - cam.z) / far, (cam.x - to.x) / far];
    const at = (by) => ({ x: to.x + sx * by, z: to.z + sz * by });
    const hit = (p) => boxes.filter((c) => through(c, cam, p)).length;
    return [0.45, -0.45, 0.9, -0.9].reduce((sum, by) => sum + 0.3 * hit(at(by)), hit(to));
  }

  /**
   * The first of some shots { dist, yaw } on `to` with room for the camera and nothing and nobody in the way, or else
   * the one with the least: a wall at the camera is worst, then furniture, then people (they are not drawn, below).
   */
  function best(tries, to) {
    const rated = tries.map(function (t, i) {
      const cam = { x: to.x - Math.sin(t.yaw) * t.dist, z: to.z - Math.cos(t.yaw) * t.dist };
      const room = open(cam.x, cam.z) ? 0 : 200;
      return { t, bad: room + things(cam, to) * 30 + inWay(cam, to) * 10 + i };
    });
    return rated.reduce((a, b) => (b.bad < a.bad ? b : a)).t;
  }

  /** Is the screen a phone held upright? */
  const narrow = () => S().camera.aspect < 0.8;

  /** The camera over the hero's shoulder, on the thing he or she looks at. */
  function filmThing(spot) {
    const { x, y, z } = spot.look;
    const near = narrow() ? 0.45 : 0.3; // a narrow screen: a step back, and the hero's shoulder nearer the middle
    const to = { x: x + (spot.x - x) * near, y: 0, z: z + (spot.z - z) * near };
    const tries = [];
    (narrow() ? [3.3, 2.9, 2.5, 2.1] : [3, 2.6, 2.2, 1.8]).forEach((dist) => [0.62, -0.62, 0.95, -0.95, 0.3, -0.3].forEach((side) => tries.push({ dist, yaw: spot.heading + side }))); // prettier-ignore
    const lift = U.clamp(y * 0.7 + 0.35, 0.8, 1.9);
    shoot({ target: to, ...best(tries, to), pitch: y > 2 ? -0.2 : 0.14, lift });
  }

  /** The camera before the hero, on what he or she holds (`hold` of visit-show.js, or a frame a step asks for). */
  function filmHero(spot, hold) {
    const f = FRAME[hold] || FRAME.none;
    const y = spot.seat ? spot.y : S().world.heightAt(spot.x, spot.z);
    const out = [Math.sin(spot.heading), Math.cos(spot.heading)];
    const target = { x: spot.x + out[0] * 0.2, y, z: spot.z + out[1] * 0.2 };
    const tall = narrow() ? 1.25 : 1; // a narrow screen needs a step back
    const yaw = spot.heading + Math.PI;
    const tries = [f.side, -f.side, 0, f.side * 2.2, -f.side * 2.2].map((s) => ({ dist: f.dist * tall, yaw: yaw + s })); // prettier-ignore
    shoot({ target, ...best(tries, target), pitch: f.pitch, lift: f.lift });
  }

  /** A shot in real metres (camera.js counts in figures of one metre). */
  function shoot(o) {
    const k = G.Camera.FIG;
    sight = o.target;
    G.Camera.shot({
      ...o,
      dist: o.dist / k,
      lift: o.lift / k,
      minDist: 1.2,
      rate: 3.4,
      open: true,
    });
  }

  /** A visit begins: the room to walk in. */
  function begin(rec) {
    screens = rec.screens || [];
    held = true;
    return roomAt(rec.middle || rec.make);
  }

  /** Be there at once: somebody taps faster than the hero walks. */
  function hurry() {
    G.HomeSeq.skip();
  }

  /** The visit is over: stop a walk that is still going, let everybody be seen again, get up; then `done()`. */
  function halt(done) {
    sight = null;
    const end = () => {
      held = false;
      done();
    };
    G.HomeSeq.play(seated ? [rise()] : [], end, "visit");
  }

  /** Is a person of the crowd in the way of the shot? (Not drawn while he or she is: crowd.js.) */
  const veils = (m) => Boolean(sight) && offLine(m, S().camera.position, sight) < 0.42;

  G.VisitStage = { begin, hurry, standing, go, filmThing, filmHero, shoot, halt, veils, holding: () => held }; // prettier-ignore
})((window.KQ = window.KQ || {}));
