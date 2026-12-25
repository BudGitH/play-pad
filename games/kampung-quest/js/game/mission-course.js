/* ============================================================================
 * FILE: mission-course.js
 * PURPOSE: Runs a course (KQ.Sim.Course) in the world: which checkpoint is next, the "ding" and the count when one is
 *          passed, the clock with its stars, a friendly rival, children who hide; and the "get on a ride" step.
 * BUSINESS CONTEXT: PLAY-035, the owner's "you need to ride the vehicles, you go from checkpoint to checkpoints". The
 *   way there must always be right: without the ride a course needs, the arrow points to the nearest one.
 * HOW IT FITS: mission-steps.js calls update(progress, dt) every frame; mission-flow.js asks target(option) for the
 *   map, the radar and the arrows on the ground.
 * DEPENDENCIES: KQ.Sim.Course, course-look.js, mission-party.js (pop), event-actors.js, greetings.js, vehicles.js,
 *   mount-ride.js, life-chip.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const Course = () => KQ.Sim.Course;
  /** The children who hide, one for each place. */
  const HIDERS = ["go_kid_a", "go_kid_b", "go_kid_c", "go_kid_d"];
  /** Nearer than this (m) the arrow stops helping and the giggles do. */
  const WARM = 24;
  const GIGGLE_EVERY = 4.5;
  const GIGGLES = ["Hihihi!", "You can't see me!", "Shhh...", "Hehe!"];
  const FOUND = ["You found me!", "Aww! How did you know?", "Hehe, you are good!", "OK, OK, I'm coming!"]; // prettier-ignore
  const R = {
    id: null,
    run: null,
    t: 0,
    giggleT: 0,
    wrongT: 0,
    rival: null,
    kids: [],
    leaving: [],
    first: null,
  };

  /* ------------------------------ rides ------------------------------ */

  /** What the hero rides now: "car", "bike", "camel" ... or null on foot. */
  function rideNow() {
    const animal = G.MountRide.current();
    return G.Vehicles.kind() || (animal ? animal.kind : null);
  }

  /** The nearest ride of these kinds that stands somewhere: { x, z } or null. */
  function nearestRide(kinds) {
    const h = S().player.pos;
    const far = (r) => Math.hypot(r.sim.x - h.x, r.sim.z - h.z);
    const all = G.Vehicles.all().concat(G.Mounts.list());
    const fit = all.filter((r) => kinds.indexOf(r.kind) !== -1).sort((a, b) => far(a) - far(b));
    return fit[0] ? { x: fit[0].sim.x, z: fit[0].sim.z } : null;
  }

  /** The "get on a ride" step is done as soon as the hero sits on a fitting one. */
  function checkMount(p) {
    const o = p.options.find((x) => x.type === "mount");
    if (o && o.ride.indexOf(rideNow()) !== -1)
      G.MissionFlow.notify({ type: "mount", target: o.target });
  }

  /* ------------------------------ the course ------------------------------ */

  /** Start (or go on with) a course that has the `passed` checkpoints (indexes) behind it. */
  function begin(id, passed) {
    end();
    R.id = id;
    R.run = Course().create(KQ.Sim.COURSES[id], passed);
    R.giggleT = 1;
    if (R.run.def.rival) beginRival(passed.length);
    if (R.run.def.look === "kid") beginHiders();
  }

  /** The course is over or was put away: clear its things off the street. */
  function end() {
    if (!R.id) return;
    G.CourseLook.hide();
    G.LifeChip.clear("run");
    R.kids
      .concat(R.rival || [])
      .filter((a) => a.busy && a.want)
      .forEach((a) => G.Actors.leave(a));
    R.leaving = R.leaving.concat(R.kids, R.rival || []);
    R.kids = [];
    R.id = R.run = R.rival = null;
  }

  /** A checkpoint was passed: a rising note, a burst, the count, and the word to the tracker. */
  function passed(i, p) {
    const at = R.run.def.at[i];
    const done = R.run.done.filter(Boolean).length;
    const total = R.run.done.length;
    G.CourseLook.burst(at[0], at[1], R.run.def.r);
    G.Audio.play("gate" + Math.min(7, Math.floor(((done - 1) / Math.max(1, total - 1)) * 7)));
    G.Party.pop(done + " / " + total);
    if (R.run.def.look === "kid") foundHider(i);
    if (done === total) R.first = R.rival ? !R.run.rivalHome : null;
    G.MissionFlow.notify({ type: "course", target: p.target, who: i });
  }

  /** Riding through on the wrong ride (or on foot) counts for nothing: say what is missing, now and then. */
  function wrongRide(kind, dt) {
    const def = R.run.def;
    const h = S().player.pos;
    R.wrongT = Math.max(0, R.wrongT - dt);
    if (R.wrongT || Course().suits(def, kind)) return;
    const near = Course()
      .live(R.run)
      .some((i) => U.dist(h.x, h.z, def.at[i][0], def.at[i][1]) <= def.r);
    if (!near) return;
    R.wrongT = 8;
    const need = def.ride ? KQ.Sim.RIDE_WORD[def.ride[0]] : null;
    G.UI.toast(need ? "This one is for " + need + "!" : "This one is on foot!", "hint", 2600);
  }

  /** Draw what is left of the course. */
  function draw() {
    const def = R.run.def;
    const left = Course().live(R.run);
    if (def.look === "kid") return;
    if (def.mode === "gates") G.CourseLook.gates(def.at, left[0], def.r, R.t);
    if (def.look !== "gate") G.CourseLook.things(def.look, def.at, left, def.r, R.t);
  }

  /** The clock and the stars one still has: "0:23 · 3 stars until 0:41". */
  function chip() {
    const c = S().sim.missions.runClock();
    if (!c) return G.LifeChip.clear("run");
    const clock = (s) => Math.floor(s / 60) + ":" + U.pad2(Math.floor(s % 60));
    const goal = c.secs <= c.three ? "★★★ until " + clock(c.three) : c.secs <= c.two ? "★★ until " + clock(c.two) : "★ take your time"; // prettier-ignore
    G.LifeChip.set("run", clock(c.secs) + "   " + goal);
  }

  /* ------------------------------ the rival ------------------------------ */

  /** The rival stands at the first gate and waits for the hero. */
  function beginRival(count) {
    const def = R.run.def;
    const a = G.Actors.get(def.rival.actor);
    const [p, q] = def.at;
    R.first = null;
    R.run.rival = count ? Course().placeOn(def.at, def.at[count - 1][0], def.at[count - 1][1]) : 0;
    const at = Course().along(def.at, R.run.rival);
    G.Actors.place(a, at.x + 1, at.z + 0.6, Math.atan2(q[0] - p[0], q[1] - p[1]));
    G.Actors.stand(a, "idle");
    R.rival = a;
    G.Greetings.say(a.id, "I'm faster than you!", 1, 3.5);
  }

  /** The rival runs once the hero has gone through the first gate; home first, they wave. */
  function stepRival(dt) {
    const a = R.rival;
    if (!a) return;
    const h = S().player.pos;
    if (R.run.done[0] && !R.run.rivalHome) {
      const p = Course().runRival(R.run, dt, h.x, h.z);
      const side = p.end ? 1.6 : 0.8;
      G.Actors.walkTo(a, p.x + Math.cos(p.yaw) * side, p.z - Math.sin(p.yaw) * side, R.run.def.rival.speed * 1.2); // prettier-ignore
      if (p.end) {
        a.waveT = 6;
        G.Greetings.say(a.id, "I'm here! Come on, run!", 0, 3);
      }
    } else if (G.Actors.arrived(a)) G.Actors.face(a, h.x, h.z, dt);
  }

  /* ------------------------------ hide and seek ------------------------------ */

  /** Put a child in every place that is still to be found. */
  function beginHiders() {
    R.run.def.at.forEach(function (p, i) {
      const a = G.Actors.get(HIDERS[i]);
      if (R.run.done[i]) return;
      G.Actors.place(a, p[0], p[1], i * 1.7);
      R.kids[i] = a;
    });
  }

  /** Now and then the nearest hidden child giggles, so that one can hear where to look. */
  function giggle(dt) {
    R.giggleT -= dt;
    if (R.giggleT > 0) return;
    R.giggleT = GIGGLE_EVERY;
    const near = nearestLeft();
    if (!near || near.d > WARM) return;
    G.Greetings.say(HIDERS[near.i], GIGGLES[Math.floor(R.t) % GIGGLES.length], 0, 1.8);
    G.Audio.play("giggle");
  }

  /** A child was found: a wave and a word, then off they go. */
  function foundHider(i) {
    const a = R.kids[i];
    if (!a) return;
    a.waveT = 3;
    G.Greetings.say(a.id, FOUND[i], 0, 2.6);
    S().after(3.2, () => a.busy && G.Actors.leave(a));
  }

  /* ------------------------------ per frame ------------------------------ */

  /** The checkpoint to go to that is nearest: { i, x, z, d } or null. */
  function nearestLeft() {
    if (!R.run) return null;
    const h = S().player.pos;
    let best = null;
    Course()
      .live(R.run)
      .forEach(function (i) {
        const [x, z] = R.run.def.at[i];
        const d = U.dist(h.x, h.z, x, z);
        if (!best || d < best.d) best = { i, x, z, d };
      });
    return best;
  }

  /** One frame of a course under way. */
  function step(p, dt) {
    const h = S().player.pos;
    const kind = rideNow();
    const hit = Course().pass(R.run, h.x, h.z, kind);
    if (hit >= 0) passed(hit, p);
    if (!R.run) return;
    wrongRide(kind, dt);
    stepRival(dt);
    if (R.run.def.look === "kid") giggle(dt);
    draw();
    chip();
  }

  /** Move the rival and the children, and those of a course that is over until they are gone. */
  function stepActors(dt) {
    R.leaving = R.leaving.filter((a) => a.busy && !a.want);
    new Set(R.kids.concat(R.rival || [], R.leaving)).forEach((a) => a && G.Actors.step(a, dt));
  }

  /** Per frame, with the tracker's progress (or null): start, run or put away the course. */
  function update(p, dt) {
    R.t += dt;
    G.CourseLook.update(dt);
    stepActors(dt);
    const o = p ? p.options.find((x) => x.type === "course") : null;
    if (!o) end();
    if (p && p.paused) return G.CourseLook.hide();
    if (p) checkMount(p);
    if (!o) return;
    const fresh = R.id !== o.target || R.run.done.filter(Boolean).length !== p.count;
    if (fresh) begin(o.target, p.passed);
    step(p, dt);
  }

  /** Where to go for a "mount" or a "course" step: { x, z } or null. */
  function target(o) {
    if (o.type === "mount") return nearestRide(o.ride);
    const def = KQ.Sim.COURSES[o.target];
    if (def.ride && !Course().suits(def, rideNow())) return nearestRide(def.ride);
    if (R.id !== o.target) return { x: def.at[0][0], z: def.at[0][1] }; // accepted this very frame
    const near = nearestLeft();
    if (!near || (def.look === "kid" && near.d < WARM)) return null;
    return { x: near.x, z: near.z };
  }

  /** What a test can see. */
  function debug() {
    const left = R.run ? Course().live(R.run) : [];
    return { id: R.id, left, ride: rideNow(), look: G.CourseLook.debug(), first: R.first };
  }

  G.MissionCourse = { update, target, debug, wonRace: () => R.first };
})((window.KQ = window.KQ || {}));
