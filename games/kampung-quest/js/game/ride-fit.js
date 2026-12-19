/* ============================================================================
 * FILE: ride-fit.js
 * PURPOSE: Puts the rider's hands and feet where the machine says they go: both hands on the bicycle's grips
 *          (they turn with the bar), both feet on the pedals (they follow the crank), a lean into the turn and a
 *          soft bob; in a car both hands on the steering wheel at ten and two (they turn with the wheel), a
 *          little body sway with the turn and the throttle. The reach is solved from the rider's own arms and
 *          legs (KQ.Figures.Reach), so the Lego hero, Dani and Iqbal all fit the same bike and wheel.
 * BUSINESS CONTEXT: "Improve the interactions of ... bicycle, car ..." (features/kampung-quest-homes/
 *   notes-interactions.md). Runs as the rig's after-pose hook (rig.post), installed while mounted.
 * DEPENDENCIES: vehicles.js (calls install / remove), figures/reach.js, the vehicle mesh (pivots, crank, steering).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  /** Grip centre in the fork's own frame (x = +-, y, z) and the pedal geometry about the bottom bracket. */
  const GRIP = { x: 0.26, y: 0.69, z: -0.15 };
  const PEDAL = { x: 0.185, r: 0.155, bbY: 0.21 };
  /** The wheel rim's hand points: ten and two o'clock on a 0.13 m ring (the wheel's own frame). */
  const WHEEL = { r: 0.13, a: 0.5 };
  const A = { p: new THREE.Vector3(), q: new THREE.Vector3(), lean: 0, sway: 0, bob: 0, last: 0 };

  /** The fitter for one mounted vehicle, or null for a kind with no fitting (scooter, lorry). */
  function fitterFor(v) {
    if (v.kind === "bike") return bike;
    if (v.kind === "car") return car;
    return null;
  }

  /** The two grips in world space (they turn with the fork). */
  function grips(m, side, out) {
    out.set(side * GRIP.x, GRIP.y, GRIP.z);
    return m.pivots[0].localToWorld(out);
  }

  /** The pedal of a side in world space, from the crank angle (the crank turns about its x axis). */
  function pedal(m, side, phase, out) {
    const c = Math.cos(phase);
    const s = Math.sin(phase);
    const dy = -side * PEDAL.r * c;
    const dz = -side * PEDAL.r * s;
    out.set(side * PEDAL.x, PEDAL.bbY + dy, dz);
    return m.group.localToWorld(out);
  }

  /** Lean into the turn and bob a little with the pedalling. */
  function body(rig, v, dt, k) {
    const m = v.mesh;
    const turn = U.clamp(v.sim.steer || 0, -1, 1) * U.clamp(Math.abs(v.sim.speed) / 3.5, 0, 1);
    A.lean = U.damp(A.lean, turn, 6, dt);
    rig.hips.rotation.z += A.lean * 0.16 * k;
    rig.torso.rotation.z += A.lean * 0.06 * k;
    rig.head.rotation.z += A.lean * 0.1 * k;
    if (v.kind === "bike") rig.root.position.y += Math.sin(m.rolled * 0.55 * 2) * 0.004 * k;
  }

  /** Bicycle: hands on the grips, feet on the pedals. */
  function bike(rig, v, dt) {
    const m = v.mesh;
    m.group.updateMatrixWorld(true);
    rig.group.updateMatrixWorld(true);
    body(rig, v, dt, 1);
    rig.group.updateMatrixWorld(true);
    const R = KQ.Figures.Reach;
    const phase = m.rolled * 0.55;
    [1, -1].forEach(function (side) {
      const name = side > 0 ? "L" : "R";
      R.hand(rig, name, grips(m, side, A.p), 1);
      const ankle = pedal(m, side, phase, A.q);
      ankle.y += rig.dims.footH * rig.dims.scale + 0.03;
      R.foot(rig, name, ankle, 1);
    });
  }

  /** Slide the seated rig toward the wheel when the arms would not reach it (a toy's arms are short). */
  function sitForward(rig, w) {
    rig.armL.getWorldPosition(A.q);
    w.getWorldPosition(A.p);
    const reach = KQ.Figures.Reach.armLength(rig) * rig.dims.scale * 0.6;
    const need = U.clamp(A.p.distanceTo(A.q) - reach, 0, 0.26);
    if (need <= 0) return;
    rig.root.position.z += need;
    rig.group.updateMatrixWorld(true);
  }

  /** Car: both hands on the wheel rim, which turns with the steering. */
  function car(rig, v, dt) {
    const w = v.mesh.steering;
    if (!w) return;
    v.mesh.group.updateMatrixWorld(true);
    const accel = v.life ? v.life.acc || 0 : 0;
    A.sway = U.damp(A.sway, U.clamp(accel, -3, 3), 4, dt);
    rig.torso.rotation.x += -A.sway * 0.012;
    body(rig, v, dt, 0.7);
    rig.torso.rotation.x += 0.12; // lean in to the wheel
    rig.group.updateMatrixWorld(true);
    w.updateWorldMatrix(true, false);
    sitForward(rig, w);
    [1, -1].forEach(function (side) {
      const a = Math.PI / 2 - side * WHEEL.a; // the left hand (+x) takes the ten o'clock point
      A.p.set(Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, 0);
      w.localToWorld(A.p);
      KQ.Figures.Reach.hand(rig, side > 0 ? "L" : "R", A.p, 1);
    });
  }

  /** Start fitting the hero to a mounted vehicle (no-op for kinds without a fitter). */
  function install(P, v) {
    const fit = fitterFor(v);
    if (!fit || !P.rig || !KQ.Figures.Reach) return;
    P.rig.post = (dt) => fit(P.rig, v, dt);
    A.lean = A.sway = 0;
  }

  /** Stop fitting (the hero got off). */
  function remove(P) {
    if (P.rig && P.rig.post) P.rig.post = null;
  }

  G.RideFit = { install, remove };
})((window.KQ = window.KQ || {}));
