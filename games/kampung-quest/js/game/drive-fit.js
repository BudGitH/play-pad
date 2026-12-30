/* ============================================================================
 * FILE: drive-fit.js
 * PURPOSE: Sits a hero at the wheel of a car, the lorry or the bus, or astride the motorcycle (G.DriveFit): the hip
 *          joints exactly over the seat, the back at the seat's angle, both feet at the pedals or on the pegs, both
 *          hands on the wheel's rim or the grips, turning with them. The whole hero tilts with the vehicle, so
 *          nobody sinks into the seat on a kerb and a rider leans with the machine. The arms and legs are solved from
 *          each hero's own (KQ.Figures.Reach), so Dani, the boy and the girl fit the same seat.
 * BUSINESS CONTEXT: PLAY-032 AC-3 and AC-4 ("ensure that it should not clip the character based on height"). The
 *   numbers per vehicle (hip, lean, feet, hands, knees) are KQ.Figures.VehicleSpecs, tried on all three heroes with
 *   features/kampung-quest-vehicle-models/models/fit.py before the models were packed.
 * HOW IT FITS: ride-fit.js installs fit() as the rig's after-pose hook while the hero is mounted.
 * DEPENDENCIES: figures/reach.js, ride-fit.js (Dani's grip), the vehicle's mesh (spec, seatX, steering, front3).
 * HOW TO TEST: npx playwright test tests/kampung-quest-vehicle-models.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const SIDES = [
    ["L", 1],
    ["R", -1],
  ];
  /** The hands go this far round with the wheel at full lock (radians); beyond it the rim slides through them. */
  const HANDS_TURN = 0.55;
  /** How much the body answers the turn (radians) and the throttle (radians per m/s^2). */
  const BODY = { turn: 0.05, head: 0.09, push: 0.01 };
  /** How quickly the hero settles into the fitted pose after sitting down (1/s). */
  const SETTLE = 14;
  /** A rider's shoulders go this share of the way round with the handlebar, and bend down to it by this much of that. */
  const SHOULDERS = 0.95;
  const BEND_DOWN = 0.9;
  /** A rider whose hands do not reach the grips bends down to them: radians per metre short, and the most. */
  const STOOP = { per: 5, most: 0.22 };
  /** `short` is how far (m) each hand still is from its grip after the last fit. */
  const A = { k: 0, lean: 0, sway: 0, short: { L: 0, R: 0 } };
  Object.assign(A, {
    p: new THREE.Vector3(),
    q: new THREE.Vector3(),
    turn: new THREE.Quaternion(),
    shin: new THREE.Quaternion(),
  });

  /** The hero tilts with the vehicle: his group only knows the heading, the rest goes on the rig's root. */
  function tilt(rig, m) {
    m.group.getWorldQuaternion(A.turn);
    rig.root.parent.updateWorldMatrix(true, false);
    rig.root.quaternion.copy(rig.root.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    rig.root.quaternion.multiply(A.turn);
  }

  /** The back at the seat's angle, the head nearly upright, a little life from the turn and the throttle. */
  function lean(rig, v, dt) {
    const spec = v.mesh.spec;
    const back = THREE.MathUtils.degToRad(spec.lean);
    const speed = Math.abs(v.sim.speed);
    const turn = U.clamp(v.sim.steer || 0, -1, 1) * U.clamp(speed / 4, 0, 1);
    A.lean = U.damp(A.lean, turn, 6, dt);
    A.sway = U.damp(A.sway, U.clamp((v.life && v.life.acc) || 0, -3, 3), 4, dt);
    // a driver is pushed outward by the turn; a rider leans with the machine and keeps the head level
    const out = v.kind === "moto" ? 0 : -A.lean * BODY.turn;
    const level = v.kind === "moto" ? A.lean * -0.14 : A.lean * BODY.head;
    const bars = v.mesh.front3 ? v.mesh.front3.parent.rotation.y * SHOULDERS : 0;
    const down = Math.abs(bars) * BEND_DOWN;
    rig.torso.rotation.set(-back + down - A.sway * BODY.push, bars, out);
    rig.head.rotation.set(back * 0.7, 0, level);
  }

  /** Move the whole rig so that the middle of the hip joints is over the seat. */
  function hipsOver(rig, m, k) {
    rig.group.updateMatrixWorld(true);
    const [, y, z] = m.spec.hip;
    const to = m.group.localToWorld(A.p.set(m.seatX, y, z));
    const at = rig.legL.getWorldPosition(A.q);
    at.add(rig.legR.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
    const { root } = rig;
    root.parent.worldToLocal(to);
    root.parent.worldToLocal(at);
    root.position.addScaledVector(to.sub(at), k);
    rig.group.updateMatrixWorld(true);
  }

  /** The ankle of a side in the world: at the pedals, or on the peg. */
  function ankle(m, side, out) {
    const [, y, z] = m.spec.hip;
    const [fx, fy, fz] = m.spec.feet;
    return m.group.localToWorld(out.set(m.seatX + side * fx, y + fy, z + fz));
  }

  /** The hand's place on the rim in the world: at a quarter to three, turning with the wheel. */
  function onRim(m, side, steer, out) {
    const { hands, wheel } = m.spec;
    const a = -U.clamp(steer, -1, 1) * HANDS_TURN;
    const { scale, position } = m.steering; // bigger and higher for the block hero (block-ride.js)
    const [r, toward] = [hands[0] * side * scale.x, wheel.hub[1] - hands[2]];
    out.set(r * Math.cos(a), r * Math.sin(a) + position.y, toward);
    return m.steering.parent.localToWorld(out);
  }

  /** The hand's place on a grip of the motorcycle in the world: the bars turn about the steering head. */
  function onGrip(m, side, out) {
    const [, y, z] = m.spec.hip;
    const [hx, hy, hz] = m.spec.hands;
    return m.front3.localToWorld(out.set(side * hx, y + hy, z + hz));
  }

  /** Dani's soles lie level on the motorcycle's pegs (the other heroes' feet hang from the shin as they are). */
  function levelSole(rig, name, m) {
    const knee = rig["knee" + name];
    knee.updateWorldMatrix(true, false);
    m.group.getWorldQuaternion(A.turn);
    rig["foot" + name].quaternion.copy(knee.getWorldQuaternion(A.shin).invert().multiply(A.turn));
  }

  /** One hand on the wheel's rim or on its grip; returns how far (m) it is out of reach. */
  function holdOn(rig, v, name, side, k) {
    const m = v.mesh;
    const R = KQ.Figures.Reach;
    if (m.steering) return R.hand(rig, name, onRim(m, side, v.sim.steer, A.p), k);
    const grip = onGrip(m, side, A.p);
    if (!G.RideFit.isDani(rig)) return R.hand(rig, name, grip, k);
    levelSole(rig, name, m);
    return G.RideFit.daniHand(rig, side, grip, m.front3);
  }

  /** The block hero: the same places for the hands, reached with his body. */
  function fitBlock(rig, v) {
    const m = v.mesh;
    const hub = m.steering && m.steering.parent.localToWorld(A.q.set(0, 0, 0)).clone();
    const place = (mesh, side, out) =>
      mesh.steering ? onRim(mesh, side, v.sim.steer, out) : onGrip(mesh, side, out);
    const back = THREE.MathUtils.degToRad(m.spec.lean);
    [A.short.L, A.short.R] = G.BlockRide.drive(rig, v, { place, hub, back, settled: A.k });
  }

  /**
   * Fit a seated hero to the vehicle he drives (the rig's after-pose hook).
   * @param {object} rig the hero's rig @param {object} v the vehicle's record ({kind, sim, mesh, life})
   * @param {number} dt seconds
   */
  function fit(rig, v, dt) {
    const m = v.mesh;
    const R = KQ.Figures.Reach;
    A.k = U.damp(A.k, 1, SETTLE, dt);
    const k = A.k > 0.98 ? 1 : A.k;
    m.group.updateMatrixWorld(true);
    tilt(rig, m);
    lean(rig, v, dt);
    if (KQ.Figures.isBlock(rig)) return fitBlock(rig, v); // stiff arms and legs: his own way (block-ride.js)
    hipsOver(rig, m, k);
    R.knees(rig, m.spec.knees || 0);
    SIDES.forEach(([name, side]) => R.foot(rig, name, ankle(m, side, A.p), k));
    const hold = () =>
      SIDES.forEach(([name, side]) => (A.short[name] = holdOn(rig, v, name, side, k)));
    hold();
    const short = Math.max(A.short.L, A.short.R);
    if (m.steering || short < 0.002) return;
    rig.torso.rotation.x += Math.min(short * STOOP.per, STOOP.most);
    rig.torso.updateWorldMatrix(true, true);
    hold();
  }

  /** The hero sat down: settle from the pose he came in with. */
  function start() {
    A.k = A.lean = A.sway = 0;
  }

  /** The hero gets up: upright again, knees straight ahead. */
  function stop(rig) {
    rig.root.quaternion.identity();
    rig.root.position.x = 0; // the poses set only its height and depth
    KQ.Figures.Reach.knees(rig, 0);
  }

  G.DriveFit = { fit, start, stop, debug: () => Object.assign({ settled: A.k }, A.short) };
})((window.KQ = window.KQ || {}));
