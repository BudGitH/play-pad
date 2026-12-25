/* ============================================================================
 * FILE: home-street.js
 * PURPOSE: The street end of the hero's lift (KQ.WorldParts.HomeStreet): the opening in the lobby's wall with the car
 *          behind it (static), the moving doors, the lights, and the spots the trip uses: before the door, at the call
 *          button, inside the car, and where one comes out.
 * BUSINESS CONTEXT: PLAY-016 H1 / H2 / H4, PLAY-037 L1-L3 (call the lift, it comes down, the doors open into the wall).
 * DEPENDENCIES: home-lift.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  /** From a lift's own axes to the world: `s` (+1 / -1 along z) is the side the door looks to. */
  const spot = (o, x, z) => ({ x: o.x + o.s * x, z: o.face + o.s * z });
  const rotOf = (o) => (o.s > 0 ? 0 : Math.PI);

  /**
   * The static part of a lobby lift in the town's batch: the wall's thin skin beside and above the opening (the leaves
   * run behind it), the frame, the car. o: { x, face (z of the wall), s, y, top (height of the shaft), wall: [material, colour] }.
   */
  function shaft(B, o) {
    const D = P.HomeLift.DIM;
    const y = o.y;
    const skin = function (x0, x1, y0, y1) {
      const a = spot(o, x0, -D.skin);
      const b = spot(o, x1, 0);
      const [xa, xb] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
      B.aabb(o.wall[0], xa, y0, Math.min(a.z, b.z), xb, y1, Math.max(a.z, b.z), o.wall[1]);
    };
    skin(-o.half, -D.open, y, o.top);
    skin(D.open, o.half, y, o.top);
    skin(-D.open, D.open, y + D.h, o.top);
    P.HomeLift.fixed(put(B, o));
  }

  /** Puts a model at (x, y, z) of the lift's own axes. */
  function put(B, o) {
    return function (name, x, y, z) {
      const at = spot(o, x, z);
      P.Env.put(B, name, at.x, o.y + y, at.z, rotOf(o));
    };
  }

  /** A lift in the same wall that never opens. */
  const shut = (B, o, w) => P.HomeLift.shut(put(B, o), w);

  /** A name plate beside the door (the flats in Makkah; a HDB block has its number on the wall). */
  function namePlate(scene, o) {
    const Kit = P.HomeKit;
    const base = { w: 256, h: 112, px: 54, edge: "#1f6fb5" };
    const m = Kit.signMesh(Kit.plate(Object.assign(base, o.sign)), 0.62, 0.27);
    const at = spot(o, -1.28, 0.02);
    m.position.set(at.x, o.y + 1.7, at.z);
    m.rotation.y = rotOf(o);
    scene.add(m);
  }

  /**
   * The moving part and the spots. `o`: { x, face, s, y, name (for the display), floors, color of the doors, sign }.
   */
  function create(scene, o) {
    const lift = P.HomeLift.moving(scene, {
      x: o.x,
      y: o.y,
      z: o.face,
      rot: rotOf(o),
      name: o.name,
      floors: o.floors,
      color: o.color,
    });
    if (o.sign) namePlate(scene, o);
    const out = rotOf(o); // out of the building
    const into = out + Math.PI;
    const at = (x, z, heading) => Object.assign(spot(o, x, z), { heading });
    return {
      doors: lift,
      name: o.name,
      floors: o.floors,
      stand: at(0, 0.95, into),
      call: at(P.HomeLift.CALL.x - 0.12, 0.62, into),
      cavity: at(0, -1.0, into),
      out: at(0, 1.3, out),
      s: o.s,
    };
  }

  P.HomeStreet = { create, shaft, shut };
})((window.KQ = window.KQ || {}));
