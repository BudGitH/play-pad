/* ============================================================================
 * FILE: visit-staff.js
 * PURPOSE: The people and the moving parts of a visit where somebody comes to the visitor (G.VisitStaff): who speaks, the
 *          helper (the doctor, the barber) who comes to the place of the card that is on, and at the clinic the bar of the
 *          height rod that slides down onto the hero's head.
 * BUSINESS CONTEXT: PLAY-033 ("a clinic with doctor visits", "every shop has an experience"): a check-up or a haircut is
 *   with somebody, not with a card. The helper is the neighbour of the cast (Dr Nurul, Barber Raju) while he or she is in
 *   the room; when the day's routine is elsewhere, the one on duty (crowd-stores.js) steps in.
 * DEPENDENCIES: KQ.ShopSpots records with `crew` { duty, cast, room, desk } and `beside` (world/clinic.js,
 *   corner-shops.js), `rod`; npc-agent.js (a goal with a pose), crowd members, visit-show.js (`model`), greetings.js.
 * HOW TO TEST: tests/kampung-quest-clinic.spec.mjs, tests/kampung-quest-visits.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  /** How near the neighbour must be to count as in the room (m), and how fast the one on duty walks (m/s). */
  const NEAR = 3.2;
  const PACE = 1.1;
  /** The bar at rest, and its speed (m/s). */
  const BAR_UP = 1.78;
  const BAR_SPEED = 0.9;

  /** The visit that is on: { rec, bar, y (its height), down (where it is to stop), where, next (the place the
   * helper goes to once the hero is there, so that the two do not bump into each other), measured }. */
  let on = null;
  /** The one on duty while away from the usual place: { m, home, to }. */
  let duty = null;

  /** The crowd member who stands nearest to a point, within `max` metres. */
  function memberAt(p, max) {
    let best = null;
    S().crowd.members.forEach(function (m) {
      const d = m.leaving ? Infinity : U.dist(m.x, m.z, p.x, p.z);
      if (d < max && (!best || d < best.d)) best = { m, d };
    });
    return best && best.m;
  }

  /** The neighbour who works here (Dr Nurul, Barber Raju), when in the room. */
  function cast() {
    const { cast: id, room: at } = on.rec.crew;
    const A = G.Npcs.get(S().npcs, id);
    return A && !A.hidden && !A.talking && U.dist(A.x, A.z, at.x, at.z) < NEAR ? A : null;
  }

  /** The one on duty in the same room, wherever the visit has taken him or her. */
  const other = () => (duty ? duty.m : memberAt(on.rec.crew.duty, 0.9));

  /** The id of who speaks: "desk" (the nurse), otherwise the helper; null when nobody is there. */
  function who(part) {
    if (part === "desk" && on.rec.crew.desk) {
      const m = memberAt(on.rec.crew.desk, 1);
      return m && m.id;
    }
    const A = cast();
    const m = A ? null : other();
    return A ? A.id : m && m.id;
  }

  /** The place where the helper stands: the neighbour may have one of his or her own (`cast`: the other side). */
  const placeFor = (spot) => (spot && spot.cast && cast() ? spot.cast : spot);

  /** Send the helper to a place of the visit; there he or she turns to the hero and works. */
  function send(to) {
    const A = cast();
    const spot = placeFor(to);
    if (A) {
      const goal = { kind: "stand", x: spot.x, z: spot.z, heading: spot.heading, pose: spot.pose };
      A.goal = goal;
      return G.NpcAgent.setPath(A, [{ x: A.x, z: A.z }, goal], goal);
    }
    const m = other();
    if (m && !duty) duty = { m, home: { x: m.bx, z: m.bz, heading: m.slot.heading }, to: null };
    if (duty) duty.to = spot;
    return undefined;
  }

  /** The one on duty walks to the place asked for, or back home when the visit is over. */
  function walkDuty(dt) {
    const { m, home, to } = duty;
    const goal = to || home;
    const [dx, dz] = [goal.x - m.bx, goal.z - m.bz];
    const d = Math.hypot(dx, dz);
    if (m.leaving || (d < 0.03 && !to)) {
      m.slot.heading = home.heading;
      duty = null;
      return;
    }
    if (d < 0.03) {
      m.slot.heading = goal.heading;
      if (goal.pose) m.pose = goal.pose;
      return;
    }
    const k = Math.min(1, (PACE * dt) / d);
    m.bx += dx * k;
    m.bz += dz * k;
    m.slot.heading = Math.atan2(dx, dz);
    m.pose = "walk";
  }

  /** Put the bar of the height rod up. */
  function rod() {
    const { rod: at } = on.rec;
    const bar = G.VisitShow.model("clinic_scale_bar");
    bar.position.set(at.x, at.y + BAR_UP, at.z);
    bar.rotation.y = at.turn;
    S().scene.add(bar);
    Object.assign(on, { bar, y: BAR_UP });
  }

  /** The top of the hero's head above the plate (m), hair and hat included. */
  function crown() {
    const box = new THREE.Box3().setFromObject(S().player.group);
    return Math.min(BAR_UP, box.max.y - on.rec.rod.y + 0.01);
  }

  /** The visit begins. */
  function begin(rec) {
    end();
    on = { rec, bar: null, y: BAR_UP, down: 0, where: null, next: null, measured: false };
    if (rec.rod) rod();
  }

  /** The card that is on now: the helper follows to its place, and the bar is to come down once one stands tall. */
  function follow(c) {
    if (!on) return;
    if (on.where !== c.where) on.next = on.rec.beside[c.where] || null;
    on.where = c.where;
    on.measured = c.where === "scale" && c.count > 0;
    if (!on.measured) on.down = 0;
  }

  /** Once a frame, also after a visit until the one on duty is back in place. `ready` = the hero stands where the card is. */
  function update(dt, ready) {
    if (duty) walkDuty(dt);
    if (!on) return;
    if (ready && on.next) {
      send(on.next);
      on.next = null;
    }
    if (!on.bar) return;
    if (on.measured && ready && !on.down) on.down = crown();
    const want = on.down || BAR_UP;
    on.y += U.clamp(want - on.y, -BAR_SPEED * dt, BAR_SPEED * dt);
    on.bar.position.y = on.rec.rod.y + on.y;
  }

  /** The visit is over: the rod's bar goes, the helper returns to the day's routine. */
  function end() {
    if (!on) return;
    G.VisitShow.free(on.bar);
    const A = G.Npcs.get(S().npcs, on.rec.crew.cast);
    if (A && A.goal && A.goal.pose) {
      A.routineKey = "";
      G.Npcs.invalidate(S().npcs);
    }
    if (duty) duty.to = null;
    on = null;
  }

  /** For the tests: who the helper is and where, where he or she is wanted, the height of the bar in the world. */
  function debug() {
    if (!on) return null;
    const A = cast() || other();
    return {
      helper: A && { id: A.id, x: A.x, z: A.z },
      wanted: placeFor(on.rec.beside[on.where]) || null,
      nurse: who("desk"),
      bar: on.bar ? on.bar.position.y : null,
    };
  }

  G.VisitStaff = { begin, follow, update, end, who, debug };
})((window.KQ = window.KQ || {}));
