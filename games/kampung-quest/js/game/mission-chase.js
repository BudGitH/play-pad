/* ============================================================================
 * FILE: mission-chase.js
 * PURPOSE: The "chase" step: something runs ahead of the hero. A runaway trolley is to be caught (it gets slower and
 *          slower), Mimi the cat is to be followed (she waits when the hero falls behind).
 * BUSINESS CONTEXT: PLAY-035. It cannot be lost: the arrow follows it, a trolley always ends up standing still.
 * DEPENDENCIES: KQ.Sim.Course (runaway, flee), course-look.js (the trolley), collectibles.js (Mimi), greetings.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const NAME = "go_chased";
  const CALL_EVERY = 7;
  const C = { id: null, run: null, at: null, cat: null, callT: 0, t: 0 };

  /** Mimi's own figure for the walk (made on first use). */
  function catFigure() {
    if (C.cat && C.cat.parent === S().scene) return C.cat;
    C.cat = G.Collectibles.catMesh();
    S().scene.add(C.cat);
    return C.cat;
  }

  /** Start the chase from the beginning of its way. */
  function begin(id) {
    C.id = id;
    C.run = KQ.Sim.Course.runaway(KQ.Sim.COURSES[id]);
    C.at = KQ.Sim.Course.along(C.run.def.at, 0);
    C.callT = 1;
    G.Greetings.setActor(NAME, () => C.at && { x: C.at.x, y: S().world.heightAt(C.at.x, C.at.z), z: C.at.z, head: 0.5 }); // prettier-ignore
  }

  /** The chase is over or was put away. */
  function end() {
    if (!C.id) return;
    if (C.cat) C.cat.visible = false;
    G.CourseLook.hide();
    G.Greetings.setActor(NAME, null);
    C.id = C.run = C.at = null;
  }

  /** Stand Mimi or the trolley where the run is now, turning smoothly. */
  function draw(dt) {
    const chase = C.run.def.lead.chase;
    C.yaw = U.dampAngle(C.yaw === undefined ? C.at.yaw : C.yaw, C.at.yaw, 9, dt);
    if (chase) return void G.CourseLook.trolley(C.at, C.yaw);
    const m = catFigure();
    m.visible = true;
    const hop = C.at.moving && !G.Settings.reduced() ? Math.abs(Math.sin(C.t * 11)) * 0.05 : 0;
    m.position.set(C.at.x, S().world.heightAt(C.at.x, C.at.z) + hop, C.at.z);
    m.rotation.y = C.yaw;
    m.userData.tail.rotation.z = Math.sin(C.t * 5) * 0.4;
  }

  /** A word now and then: Mimi calls when she waits, the trolley rattles. */
  function call(dt, near) {
    C.callT -= dt;
    if (C.callT > 0 || near > 30) return;
    C.callT = CALL_EVERY;
    const chase = C.run.def.lead.chase;
    if (chase) G.Greetings.say(NAME, "Rattle, rattle!", 0, 1.8);
    else if (!C.at.moving) G.Greetings.say(NAME, "Meow?", 0, 2.2);
  }

  /** Per frame, with the tracker's progress (or null). */
  function update(p, dt) {
    const o = p ? p.options.find((x) => x.type === "chase") : null;
    if (!o) return end();
    if (p.paused) return;
    if (C.id !== o.target) begin(o.target);
    C.t += dt;
    const h = S().player.pos;
    const near = U.dist(h.x, h.z, C.at.x, C.at.z);
    C.at = KQ.Sim.Course.flee(C.run, dt, near);
    draw(dt);
    call(dt, near);
    if (!C.run.caught) return;
    G.CourseLook.burst(C.at.x, C.at.z, 1.6);
    G.Party.pop(C.run.def.lead.chase ? "Got it!" : "She has a friend!");
    G.MissionFlow.notify({ type: "chase", target: o.target });
  }

  /** Where it is now, for the map and the arrows. */
  const target = () => (C.at ? { x: C.at.x, z: C.at.z } : null);

  G.MissionChase = {
    update,
    target,
    debug: () => (C.id ? { id: C.id, x: C.at.x, z: C.at.z, speed: C.run.speed } : null),
  };
})((window.KQ = window.KQ || {}));
