/* ============================================================================
 * FILE: ride-fit.js
 * PURPOSE: Puts the rider's hands and feet where the machine says they go: both hands on the bicycle's grips
 *          (they turn with the bar), both feet on the pedals (they follow the crank), a lean into the turn and a
 *          soft bob. The reach is solved from the rider's own arms and legs (KQ.Figures.Reach), so every hero fits
 *          the same bike. Cars, the lorry, the bus and the motorcycle are fitted by drive-fit.js.
 * BUSINESS CONTEXT: "Improve the interactions of ... bicycle, car ..." (features/kampung-quest-homes/
 *   notes-interactions.md). Runs as the rig's after-pose hook (rig.post), installed while mounted.
 * DEPENDENCIES: vehicles.js (calls install / remove), drive-fit.js, figures/reach.js, the bicycle's mesh (pivots,
 *   crank).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  /** Grip centre in the fork's own frame (x = +-, y, z) and the pedal geometry about the bottom bracket. */
  const GRIP = { x: 0.26, y: 0.69, z: -0.15 };
  const PEDAL = { x: 0.185, r: 0.155, bbY: 0.21, bbZ: 0 };
  const A = { p: new THREE.Vector3(), q: new THREE.Vector3(), lean: 0 };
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

  /** The fitter for one mounted vehicle, or null for a kind with no fitting. */
  function fitterFor(v) {
    if (v.kind === "bike") return bike;
    return v.mesh.spec ? G.DriveFit.fit : null;
  }

  /** The two grips in world space (they turn with the fork); `own` = on a handlebar changed for its rider (block-ride.js). */
  function grips(m, side, out, own) {
    if (m.fit) return m.front3.localToWorld(out.fromArray(m.fit.grip).setX(side * m.fit.grip[0]));
    out.set(side * GRIP.x * (own ? own.wide : 1), GRIP.y + (own ? own.bars : 0), GRIP.z);
    return m.pivots[0].localToWorld(out);
  }

  /** The pedal of a side in world space, from the crank angle (the crank turns about its x axis). */
  function pedal(m, side, phase, out) {
    const { x, r, bbY, bbZ } = m.fit ? m.fit.pedal : PEDAL;
    out.set(side * x, bbY - side * r * Math.cos(phase), bbZ - side * r * Math.sin(phase));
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

  /** Whose settings an e-bike takes (figures/vehicle-ebike.js). */
  const riderOf = (rig) =>
    KQ.Figures.isBlock(rig) ? "block" : isDani(rig) ? "dani" : "child"; // prettier-ignore

  /**
   * The size of a bicycle for its rider, eased while he gets on. It keeps its size when he gets off (it is his
   * bicycle now) and grows back for the next hero.
   */
  function resize(v, rig, dt) {
    if (v.kind !== "bike") return;
    const g = v.mesh.group;
    if (v.mesh.fitTo) {
      const fit = v.mesh.fitTo(riderOf(rig));
      g.scale.setScalar(U.damp(g.scale.x, fit.size, 9, dt));
      return;
    }
    const own = KQ.Figures.isBlock(rig) ? G.BlockRide.BIKE : isDani(rig) && DANI;
    g.scale.setScalar(U.damp(g.scale.x, own ? own.bike : 1, 9, dt));
    G.BlockRide.raiseBars(v.mesh, KQ.Figures.isBlock(rig));
    const short = own ? own.crank : 1;
    if (v.mesh.crank) v.mesh.crank.scale.set(1, short, short);
  }

  /** Move the whole rig so that the hip joints are over the saddle. */
  function sitOnSaddle(rig, m) {
    const [y, z] = m.fit ? m.fit.hip : DANI.hip;
    const to = m.group.localToWorld(A.p.set(0, y, z));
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
    const { x, r, bbY, bbZ } = m.fit
      ? m.fit.pedal
      : { x: DANI.pedalX, r: PEDAL.r * DANI.crank, bbY: PEDAL.bbY, bbZ: 0 };
    const [up, back] = [DANI.ankle[0] / k, DANI.ankle[1] / k];
    A.p.set(
      side * x,
      bbY - r * Math.cos(turn) + up * Math.cos(tip) + back * Math.sin(tip),
      bbZ - r * Math.sin(turn) + up * Math.sin(tip) - back * Math.cos(tip),
    );
    KQ.Figures.Reach.foot(rig, name, m.group.localToWorld(A.p), 1);
    const knee = rig["knee" + name];
    knee.updateWorldMatrix(true, false);
    knee.getWorldQuaternion(A.knee).invert();
    m.group.getWorldQuaternion(A.sole).multiply(A.tip.setFromAxisAngle(A.x, tip));
    rig["foot" + name].quaternion.copy(A.knee.multiply(A.sole));
  }

  /**
   * One hand of Dani's on a handlebar grip: the palm lies on the bar with the fingers over it, and the arm comes to
   * where that leaves the wrist. Returns how far (m) the wrist is out of his reach.
   * @param {object} rig @param {number} side 1 left, -1 right @param {THREE.Vector3} grip the grip's middle in the
   *   world (it is changed) @param {THREE.Object3D} machine what the bar belongs to (x = left, z = ahead)
   */
  function daniHand(rig, side, grip, machine) {
    const name = side > 0 ? "L" : "R";
    const hand = rig["hand" + name];
    A.y.set(-side * 0.25, 0.5, -0.83).normalize(); // back along the fingers
    A.x2.set(0.6, side * 0.8, 0); // away from the palm, which faces down and in
    A.x2.addScaledVector(A.y, -A.x2.dot(A.y)).normalize();
    A.z.crossVectors(A.x2, A.y);
    A.sole.setFromRotationMatrix(A.m.makeBasis(A.x2, A.y, A.z));
    machine.getWorldQuaternion(A.tip).multiply(A.sole);
    A.q.set(0, -DANI.palm[0], 0).applyQuaternion(A.tip);
    A.x2.set(-side * DANI.palm[1], 0, 0).applyQuaternion(A.tip); // the bar's half thickness under the palm
    const short = KQ.Figures.Reach.wrist(rig, name, grip.sub(A.q).sub(A.x2), 1);
    hand.parent.updateWorldMatrix(true, false);
    hand.quaternion.copy(hand.parent.getWorldQuaternion(A.knee).invert().multiply(A.tip));
    return short;
  }

  /** Dani on his bicycle: on the saddle, hands on the grips, the balls of his feet on the pedals. */
  function daniBike(rig, v, dt) {
    const m = v.mesh;
    m.group.updateMatrixWorld(true);
    body(rig, v, dt, 1);
    rig.group.updateMatrixWorld(true);
    sitOnSaddle(rig, m);
    A.short = [1, -1].map(function (side) {
      daniFoot(rig, m, side, m.rolled * 0.55);
      return daniHand(rig, side, grips(m, side, A.p), m.group);
    });
  }

  /** The top of a pedal on the block hero's bicycle, in the world. */
  function blockPedal(m, side, out) {
    const turn = m.rolled * 0.55 + (side > 0 ? 0 : Math.PI);
    const { x, r, bbY, bbZ } = m.fit
      ? m.fit.pedal
      : Object.assign({}, PEDAL, { r: PEDAL.r * G.BlockRide.BIKE.crank });
    out.set(side * x, bbY - r * Math.cos(turn) + 0.02, bbZ - r * Math.sin(turn));
    return m.group.localToWorld(out);
  }

  /** The block hero on his bicycle (block-ride.js). */
  function blockBike(rig, v, dt) {
    v.mesh.group.updateMatrixWorld(true);
    body(rig, v, dt, 1);
    A.short = G.BlockRide.bike(rig, v, { grips, pedal: blockPedal });
  }

  /** Bicycle: hands on the grips, feet on the pedals. */
  function bike(rig, v, dt) {
    if (KQ.Figures.isBlock(rig)) return blockBike(rig, v, dt);
    if (isDani(rig)) return daniBike(rig, v, dt);
    const m = v.mesh;
    m.group.updateMatrixWorld(true);
    rig.group.updateMatrixWorld(true);
    body(rig, v, dt, 1);
    rig.group.updateMatrixWorld(true);
    if (m.fit) sitOnSaddle(rig, m);
    const R = KQ.Figures.Reach;
    const phase = m.rolled * 0.55;
    A.short = [1, -1].map(function (side) {
      const name = side > 0 ? "L" : "R";
      const short = R.hand(rig, name, grips(m, side, A.p), 1);
      const ankle = pedal(m, side, phase, A.q);
      ankle.y += rig.dims.footH * rig.dims.scale + 0.03;
      R.foot(rig, name, ankle, 1);
      return short;
    });
  }

  /** Start fitting the hero to a mounted vehicle (no-op for kinds without a fitter). */
  function install(P, v) {
    const fit = fitterFor(v);
    if (!fit || !P.rig || !KQ.Figures.Reach) return;
    P.rig.post = (dt) => fit(P.rig, v, dt);
    A.lean = 0;
    G.DriveFit.start(P.rig);
  }

  /** Stop fitting (the hero got off). */
  function remove(P) {
    if (!P.rig || !P.rig.post) return;
    P.rig.post = KQ.Figures.isBlock(P.rig) ? G.BlockRide.grow(P.rig) : null;
    G.DriveFit.stop(P.rig);
    if (P.rig.footL)
      ["footL", "footR", "handL", "handR"].forEach((f) => P.rig[f].rotation.set(0, 0, 0));
  }

  G.RideFit = { install, remove, resize, isDani, daniHand, debug: () => A.short };
})((window.KQ = window.KQ || {}));
