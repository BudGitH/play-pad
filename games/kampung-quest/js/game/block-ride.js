/* ============================================================================
 * FILE: block-ride.js
 * PURPOSE: Pudina, the block hero, on a bicycle, on the motorcycle and at the wheel (G.BlockRide). His arms and legs are
 *          single hard pieces, so he reaches by moving his body: he leans at the hips, or sits further forward, until
 *          both hooks are round the grips, and his knee hinges bring his soles onto the pedals.
 * BUSINESS CONTEXT: features/kampung-quest-new-rides/requirements.md (AC-H3): every hero rides everything.
 * HOW IT FITS: ride-fit.js and drive-fit.js hand over to it when the hero is the block hero (F.isBlock).
 * DEPENDENCIES: figures/block-pose.js, drive-fit.js, ride-fit.js. Classic script.
 * HOW TO TEST: npx playwright test tests/kampung-quest-block-hero.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const F = () => KQ.Figures;
  const SIDES = [
    ["L", 1],
    ["R", -1],
  ];
  /**
   * `bike` = the size of his bicycle (his legs are 0.30 m from the hip to the sole) and `crank` = of its crank arms: a
   * solid thigh of 8 cm lifts the sole only so far before it meets his body. `hip` = [y, z] of his hip joints in the
   * bicycle's own units; `bars` = how much higher its handlebar stands (his arms do not reach down) and
   * `wide` = how much wider it is: his stiff arms cannot come together in front of his square body.
   */
  const BIKE = { bike: 0.66, crank: 0.2, hip: [0.612, -0.13], bars: 0.23, wide: 1.32 };
  /** The steering wheel while he drives and how far (m) it comes up from his laps. */
  const WHEEL = { size: 1.25, up: 0.03 };
  /**
   * His size on board, by the vehicle's model: a solid toy cannot slouch, and the corners of his square head would go
   * through a roof's edge, his body into the motorcycle's tank. He is his full size again when he gets out.
   */
  const SNUG = { sedan: 0.87, taxi: 0.87, mpv: 0.9, buzz: 0.9, lorry: 0.9, bus: 0.9, moto: 0.95 };
  /** How quickly he grows back (1/s). */
  const GROW = 9;
  /** How far (m) he may sit in front of the seat's place to reach the wheel, and how much higher than the others. */
  const SCOOT = 0.36;
  const HIGHER = 0.005;
  /** The same on the motorcycle, where his thighs lie over the tank. */
  const ASTRIDE = 0.048;
  /** The handlebar begins here on its stem (bicycle units, y). */
  const STEM = 0.64;
  /** The most he leans forward and back (radians). */
  const LEAN = { most: 1.1, least: -0.35 };
  /** The most he turns at the hips after the handlebar (radians). */
  const TURN = 0.9;
  const A = {};
  "p q g h hipAt bar".split(" ").forEach((k) => (A[k] = new THREE.Vector3()));
  const hands = [new THREE.Vector3(), new THREE.Vector3()];

  /** Move the whole rig so that the middle of the hip axle is at a world point. */
  function hipsTo(rig, world) {
    rig.group.updateMatrixWorld(true);
    const { root } = rig;
    root.parent.worldToLocal(A.p.copy(world));
    root.parent.worldToLocal(rig.hips.getWorldPosition(A.q));
    root.position.add(A.p.sub(A.q));
    rig.group.updateMatrixWorld(true);
  }

  /** Both hooks round their bars; `axis` gives the way the bar runs at each hand (world). */
  function hold(rig, axis) {
    rig.torso.updateWorldMatrix(true, true);
    return SIDES.map(function ([name, side], i) {
      const short = F().BlockPose.aim(rig, name, hands[i], 1) * rig.root.scale.x;
      F().BlockPose.grip(rig, name, axis(side, A.bar));
      return short;
    });
  }

  /**
   * One leg to a place for its sole (world): the hip hinge and the knee hinge only. The knee goes forward, the shin
   * with its foot is one piece, so the sole tips with it.
   */
  function sole(rig, name, world) {
    const d = rig.dims;
    const leg = rig["leg" + name];
    leg.parent.updateWorldMatrix(true, false);
    const to = leg.parent.worldToLocal(A.p.copy(world)).sub(leg.position);
    const far = Math.min(d.thigh + d.shin - 1e-4, Math.max(d.shin - d.thigh + 1e-3, Math.hypot(to.y, to.z))); // prettier-ignore
    const cosKnee = (far * far - d.thigh ** 2 - d.shin ** 2) / (2 * d.thigh * d.shin);
    const knee = Math.acos(Math.max(-1, Math.min(1, cosKnee)));
    const lead = Math.atan2(d.shin * Math.sin(knee), d.thigh + d.shin * Math.cos(knee));
    leg.rotation.set(Math.atan2(-to.z, -to.y) - lead, 0, 0);
    rig["knee" + name].rotation.set(knee, 0, 0);
  }

  /** Put a longer stem under the handlebar while the block hero rides, or the bicycle's own back. */
  function raiseBars(m, on) {
    const mesh = m.pivots[0].children[0];
    if (on === Boolean(mesh.userData.plain)) return;
    if (!on) {
      mesh.geometry.dispose();
      mesh.geometry = mesh.userData.plain;
      mesh.userData.plain = null;
      return;
    }
    const plain = mesh.geometry;
    mesh.userData.plain = plain;
    mesh.geometry = plain.clone();
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i += 1)
      if (position.getY(i) > STEM && position.getZ(i) < 0.1) {
        position.setY(i, position.getY(i) + BIKE.bars);
        position.setX(i, position.getX(i) * BIKE.wide);
      }
  }

  /** On the bicycle: astride the saddle, hooks round the grips, soles on the turning pedals. */
  function bike(rig, v, parts) {
    const m = v.mesh;
    const hip = m.fit ? m.fit.hip : BIKE.hip;
    hipsTo(rig, m.group.localToWorld(A.hipAt.set(0, hip[0], hip[1])));
    SIDES.forEach(function ([name, side], i) {
      parts.grips(m, side, hands[i], BIKE);
      sole(rig, name, parts.pedal(m, side, A.g));
    });
    F().BlockPose.leanTo(rig, hands, LEAN.least, LEAN.most);
    rig.head.rotation.x = -rig.torso.rotation.x; // eyes on the road
    return hold(rig, (side, out) => out.set(1, 0, 0).transformDirection(m.pivots[0].matrixWorld));
  }

  /** How far both hooks are from their places with the hips where they are (figure units, + = too far away). */
  function away(rig) {
    rig.torso.updateWorldMatrix(true, false);
    return SIDES.reduce(function (sum, [name], i) {
      const to = rig.torso.worldToLocal(A.g.copy(hands[i])).distanceTo(rig["arm" + name].position);
      return sum + (to - rig.dims.upperArm * 2) / 2;
    }, 0);
  }

  /**
   * In a seat: legs straight out, the toes just low enough for the rim to pass over them, and as far forward on it as
   * his arms ask for.
   */
  function seated(rig, m, back) {
    SIDES.forEach(function ([name, side]) {
      rig["leg" + name].rotation.set(-Math.PI / 2 + 0.08, 0, side * 0.04);
      rig["knee" + name].rotation.set(0, 0, 0);
    });
    const [, y, z] = m.spec.hip;
    const at = (s) => hipsTo(rig, m.group.localToWorld(A.hipAt.set(m.seatX, y + HIGHER, z + s)));
    rig.torso.rotation.x = Math.max(-0.12, -back * 0.4);
    let [lo, hi] = [0, SCOOT];
    at(0);
    if (away(rig) <= 0) return;
    for (let i = 0; i < 12; i += 1) {
      const mid = (lo + hi) / 2;
      at(mid);
      if (away(rig) > 0) lo = mid;
      else hi = mid;
    }
  }

  /** How much further away the left hook's place is than the right one's (figure units). */
  function uneven(rig) {
    rig.torso.updateWorldMatrix(true, false);
    const [l, r] = SIDES.map(([name], i) =>
      rig.torso.worldToLocal(A.g.copy(hands[i])).distanceTo(rig["arm" + name].position),
    );
    return l - r;
  }

  /** Turn the body at the hips until both stiff arms are as far from their grips: the handlebar swings when it turns. */
  function squareUp(rig) {
    let [lo, hi] = [-TURN, TURN]; // turned to the left (+) the left shoulder goes back, away from its grip
    for (let i = 0; i < 12; i += 1) {
      const mid = (lo + hi) / 2;
      rig.torso.rotation.y = mid;
      if (uneven(rig) > 0) hi = mid;
      else lo = mid;
    }
  }

  /** Astride the motorcycle: legs down both sides, bent at the hips to the grips. */
  function astride(rig, m) {
    const [, y, z] = m.spec.hip;
    SIDES.forEach(function ([name, side]) {
      rig["leg" + name].rotation.set(-0.5, 0, side * 0.64);
      rig["knee" + name].rotation.set(0.35, 0, 0);
    });
    let s = 0;
    do {
      hipsTo(rig, m.group.localToWorld(A.hipAt.set(m.seatX, y + ASTRIDE, z + s)));
      F().BlockPose.leanTo(rig, hands, 0, LEAN.most);
      squareUp(rig);
      F().BlockPose.leanTo(rig, hands, 0, LEAN.most);
      s += 0.03;
    } while (away(rig) > 0.004 && s <= SCOOT);
    rig.head.rotation.x = -0.8 * rig.torso.rotation.x;
  }

  /** Make the whole figure `size` times its own size. */
  const resize = (rig, size) => rig.root.scale.setScalar(rig.dims.scale * size);

  /** After a drive: the step (an after-pose hook) that brings him back to his own size, and then takes itself off. */
  const grow = (rig) =>
    function step(dt) {
      const left = (1 - rig.root.scale.x / rig.dims.scale) * Math.exp(-GROW * dt);
      resize(rig, 1 - (left > 0.002 ? left : 0));
      if (left <= 0.002 && rig.post === step) rig.post = null;
    };

  /** At the wheel or astride the motorcycle; the hero is tilted with the vehicle already (drive-fit.js). */
  function drive(rig, v, parts) {
    const m = v.mesh;
    const size = SNUG[m.style] || 1;
    resize(rig, 1 + (size - 1) * parts.settled);
    if (m.steering) {
      m.steering.scale.setScalar(WHEEL.size);
      m.steering.position.y = WHEEL.up;
    }
    SIDES.forEach(([, side], i) => parts.place(m, side, hands[i]));
    if (m.steering) seated(rig, m, parts.back);
    else astride(rig, m);
    const turned = m.steering || m.front3;
    const hub = parts.hub;
    return hold(rig, function (side, out) {
      // round a wheel's rim the bar runs along the circle, on a handlebar straight across
      if (!m.steering) return out.set(1, 0, 0).transformDirection(turned.matrixWorld);
      const i = side > 0 ? 0 : 1;
      const spoke = A.h.copy(hands[i]).sub(hub);
      const axle = A.q.set(0, 0, 1).transformDirection(turned.parent.matrixWorld);
      return out.crossVectors(axle, spoke).normalize();
    });
  }

  G.BlockRide = { BIKE, bike, drive, raiseBars, grow };
})((window.KQ = window.KQ || {}));
