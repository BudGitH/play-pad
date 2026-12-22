/* ============================================================================
 * FILE: ride-fit.js
 * PURPOSE: Puts the rider's hands and feet where the machine says they go: both hands on the bicycle's grips
 *          (they turn with the bar), both feet on the pedals (they follow the crank), a lean into the turn and a
 *          soft bob; in a car both hands on the steering wheel at ten and two (they turn with the wheel), a
 *          little body sway with the turn and the throttle. The reach is solved from the rider's own arms and
 *          legs (KQ.Figures.Reach), so every hero fits the same bike and wheel.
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
  Object.assign(A, {
    x: new THREE.Vector3(1, 0, 0),
    x2: new THREE.Vector3(),
    y: new THREE.Vector3(),
    z: new THREE.Vector3(),
    m: new THREE.Matrix4(),
    knee: new THREE.Quaternion(),
    sole: new THREE.Quaternion(),
    tip: new THREE.Quaternion(),
  });
  /**
   * Dani's ride. `bike` = the size of his bicycle (his leg is 0.31 m from hip to ankle: on the full-size one
   * his feet hang 0.17 m over the pedals) and `crank` = of its crank arms; `hip` = [y, z] of his hip joints and `pedalX` in the bicycle's own
   * units; `palm` = [wrist to palm, palm to the middle of the bar] (m);
   * `ankle` = [up, back] of the ankle from the pedal under the ball of the foot (m); `toe` = [mean,
   * swing] of the toe-down angle.
   */
  const DANI = {
    bike: 0.78,
    crank: 0.6,
    hip: [0.6, -0.15],
    palm: [0.045, 0.02],
    pedalX: 0.14,
    ankle: [0.1, 0.045],
    toe: [0.12, 0.2],
  };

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

  /** Is this Dani, whose short legs need a bicycle of his size and his own seat on it? */
  const isDani = (rig) => Boolean(rig && rig.dims && rig.dims.proportion === "dani");

  /**
   * The size of a bicycle for its rider, eased while he gets on. It keeps its size when he gets off (it is his
   * bicycle now) and grows back for the next hero.
   */
  function resize(v, rig, dt) {
    if (v.kind !== "bike") return;
    const g = v.mesh.group;
    const his = isDani(rig);
    g.scale.setScalar(U.damp(g.scale.x, his ? DANI.bike : 1, 9, dt));
    const short = his ? DANI.crank : 1;
    if (v.mesh.crank) v.mesh.crank.scale.set(1, short, short);
  }

  /** Move the whole rig so that the hip joints are over the saddle. */
  function sitOnSaddle(rig, m) {
    const to = m.group.localToWorld(A.p.set(0, DANI.hip[0], DANI.hip[1]));
    const root = rig.root;
    root.parent.worldToLocal(to);
    const at = root.parent.worldToLocal(rig.hips.getWorldPosition(A.q));
    root.position.add(to.sub(at));
    rig.group.updateMatrixWorld(true);
  }

  /**
   * One foot of Dani's on its pedal: the ball of the foot on the pedal, the heel a little up through the bottom
   * and down over the top ("ankling"), so the ankle visibly works.
   */
  function daniFoot(rig, m, side, phase) {
    const name = side > 0 ? "L" : "R";
    const turn = side > 0 ? phase : phase + Math.PI; // 0 = this pedal is at the bottom
    const tip = DANI.toe[0] + DANI.toe[1] * Math.cos(turn + 0.6);
    const k = m.group.scale.x;
    const r = PEDAL.r * DANI.crank;
    const [up, back] = [DANI.ankle[0] / k, DANI.ankle[1] / k];
    A.p.set(
      side * DANI.pedalX,
      PEDAL.bbY - r * Math.cos(turn) + up * Math.cos(tip) + back * Math.sin(tip),
      -r * Math.sin(turn) + up * Math.sin(tip) - back * Math.cos(tip),
    );
    KQ.Figures.Reach.foot(rig, name, m.group.localToWorld(A.p), 1);
    const knee = rig["knee" + name];
    knee.updateWorldMatrix(true, false);
    knee.getWorldQuaternion(A.knee).invert();
    m.group.getWorldQuaternion(A.sole).multiply(A.tip.setFromAxisAngle(A.x, tip));
    rig["foot" + name].quaternion.copy(A.knee.multiply(A.sole));
  }

  /**
   * One hand of Dani's on its grip: the palm lies on the bar with the fingers over it, and the arm comes to
   * where that leaves the wrist.
   */
  function daniHand(rig, m, side) {
    const name = side > 0 ? "L" : "R";
    const hand = rig["hand" + name];
    A.y.set(-side * 0.25, 0.5, -0.83).normalize(); // back along the fingers
    A.x2.set(0.6, side * 0.8, 0); // away from the palm, which faces down and in
    A.x2.addScaledVector(A.y, -A.x2.dot(A.y)).normalize();
    A.z.crossVectors(A.x2, A.y);
    A.sole.setFromRotationMatrix(A.m.makeBasis(A.x2, A.y, A.z));
    m.group.getWorldQuaternion(A.tip).multiply(A.sole);
    A.q.set(0, -DANI.palm[0], 0).applyQuaternion(A.tip);
    A.x2.set(-side * DANI.palm[1], 0, 0).applyQuaternion(A.tip); // the bar's half thickness under the palm
    const wrist = grips(m, side, A.p).sub(A.q).sub(A.x2);
    KQ.Figures.Reach.wrist(rig, name, wrist, 1);
    hand.parent.updateWorldMatrix(true, false);
    hand.quaternion.copy(hand.parent.getWorldQuaternion(A.knee).invert().multiply(A.tip));
  }

  /** Dani on his bicycle: on the saddle, hands on the grips, the balls of his feet on the pedals. */
  function daniBike(rig, v, dt) {
    const m = v.mesh;
    m.group.updateMatrixWorld(true);
    body(rig, v, dt, 1);
    rig.group.updateMatrixWorld(true);
    sitOnSaddle(rig, m);
    [1, -1].forEach(function (side) {
      daniHand(rig, m, side);
      daniFoot(rig, m, side, m.rolled * 0.55);
    });
  }

  /** Bicycle: hands on the grips, feet on the pedals. */
  function bike(rig, v, dt) {
    if (isDani(rig)) return daniBike(rig, v, dt);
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

  /** A hero with a big head sits low and back, so that the head clears the windscreen: all three do. */
  const sitsBack = (rig) => Boolean(rig.villager) || isDani(rig);
  /** How low (m) that is, and how far back from the seat's middle: further where the glass slopes back further. */
  const SEAT_LOW = 0.11;
  const SEAT_BACK = { hatch: 0.27, sedan: 0.11, taxi: 0.11 };
  const SEAT_BACK_ELSE = 0.07;
  /** The wheel comes to the hero (the column is adjustable) instead of the driver going to the glass. */
  function wheelToDriver(rig, w, style) {
    const home = (w.userData.home = w.userData.home || w.position.clone());
    w.position.copy(home);
    rig.wheel = w;
    rig.root.position.y -= SEAT_LOW;
    rig.root.position.z -= SEAT_BACK[style] || SEAT_BACK_ELSE;
    rig.group.updateMatrixWorld(true);
    const { y, z } = w.parent.getWorldScale(A.p);
    w.position.y -= SEAT_LOW / y; // it comes down with the seat, or it would stand before his chin
    // it slides straight back while the reach is measured on the slant: a second pass takes up what is left
    for (let i = 0; i < 2; i += 1) {
      w.updateWorldMatrix(true, false);
      w.position.z -= armShort(rig, w, 0.34) / z;
    }
    w.updateWorldMatrix(true, false);
  }

  /** How far (m) the wheel is out of an easy reach, at most `most`. */
  function armShort(rig, w, most) {
    rig.armL.getWorldPosition(A.q);
    w.getWorldPosition(A.p);
    const reach = KQ.Figures.Reach.armLength(rig) * rig.dims.scale * 0.6;
    return U.clamp(A.p.distanceTo(A.q) - reach, 0, most);
  }

  /** Slide the seated rig toward the wheel when the arms would not reach it (a toy's arms are short). */
  function sitForward(rig, w) {
    const need = armShort(rig, w, 0.26);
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
    rig.torso.rotation.x += sitsBack(rig) ? 0 : 0.12; // lean in to the wheel
    rig.group.updateMatrixWorld(true);
    w.updateWorldMatrix(true, false);
    if (sitsBack(rig)) wheelToDriver(rig, w, v.mesh.style);
    else sitForward(rig, w);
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
    if (!P.rig || !P.rig.post) return;
    P.rig.post = null;
    if (P.rig.wheel) P.rig.wheel.position.copy(P.rig.wheel.userData.home);
    P.rig.wheel = null;
    if (P.rig.footL)
      ["footL", "footR", "handL", "handR"].forEach((f) => P.rig[f].rotation.set(0, 0, 0));
  }

  G.RideFit = { install, remove, resize };
})((window.KQ = window.KQ || {}));
