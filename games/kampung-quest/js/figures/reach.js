// Kampung Quest — a small analytic two-bone reach for the figure rigs (the toy body, chibi Dani and the
// grown-up humanoids share the same joints). F.Reach.hand(rig, "R", worldPoint, w) bends the arm so the
// hand's grip point (rig.holdR) lands on the point; F.Reach.foot does the same for a leg and its ankle.
// The segment lengths come from the rig's own dims, so one call fits every body. Run it AFTER the animator
// has posed the rig for the frame: it blends the arm / leg joints from where they are toward the solution
// by weight w (1 = fully there). Cost: a handful of vector ops per limb, no allocation after the first call.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const V = {};
  const tmp = () => ({
    t: new THREE.Vector3(),
    u: new THREE.Vector3(),
    p: new THREE.Vector3(),
    d: new THREE.Vector3(),
    e: new THREE.Vector3(),
    x: new THREE.Vector3(),
    y: new THREE.Vector3(),
    z: new THREE.Vector3(),
    m: new THREE.Matrix4(),
    q: new THREE.Quaternion(),
  });

  /** Lazily made scratch objects (THREE is loaded before this file, but keep the load cheap). */
  function S() {
    if (!V.t) Object.assign(V, tmp());
    return V;
  }

  /**
   * Solve one limb.
   * @param {object} c { parent, upper, mid, a, b, pole, bz } parent = the node the limb hangs from,
   *   a / b = the two segment lengths, pole = a parent-space direction the middle joint bends toward,
   *   bz = +1 for an arm (the forearm folds toward +z) or -1 for a leg (the shin folds toward -z).
   * @param {THREE.Vector3} world the world point the end of the limb should reach
   * @param {number} w blend weight 0..1
   * @returns {number} the distance left over (0 when reached; > 0 when the point is out of reach)
   */
  function limb(c, world, w) {
    const s = S();
    c.parent.updateWorldMatrix(true, false);
    s.t.copy(world);
    c.parent.worldToLocal(s.t);
    s.t.sub(c.upper.position);
    const full = s.t.length();
    const reach = c.a + c.b - 1e-3;
    const L = Math.min(Math.max(full, Math.abs(c.a - c.b) + 0.01), reach);
    s.u.copy(s.t).normalize();
    const cosA = (c.a * c.a + L * L - c.b * c.b) / (2 * c.a * L);
    const alpha = Math.acos(Math.min(1, Math.max(-1, cosA)));
    s.p.copy(c.pole).addScaledVector(s.u, -c.pole.dot(s.u));
    if (s.p.lengthSq() < 1e-6) s.p.set(0, 0, 1).addScaledVector(s.u, -s.u.z);
    s.p.normalize();
    s.d.copy(s.u).multiplyScalar(Math.cos(alpha)).addScaledVector(s.p, Math.sin(alpha));
    const cosG = (c.a * c.a + c.b * c.b - L * L) / (2 * c.a * c.b);
    const bend = Math.PI - Math.acos(Math.min(1, Math.max(-1, cosG)));
    // the forearm's direction from the elbow, then the arm's frame: -y runs down the arm, z toward the bend
    s.e.copy(s.u).multiplyScalar(L).addScaledVector(s.d, -c.a).normalize();
    s.z.copy(s.e).addScaledVector(s.d, -s.e.dot(s.d));
    if (s.z.lengthSq() < 1e-6) s.z.copy(s.p);
    s.z.normalize().multiplyScalar(c.bz);
    s.y.copy(s.d).negate();
    s.x.crossVectors(s.y, s.z);
    s.m.makeBasis(s.x, s.y, s.z);
    s.q.setFromRotationMatrix(s.m);
    c.upper.quaternion.slerp(s.q, w);
    c.mid.rotation.x += (-c.bz * bend - c.mid.rotation.x) * w;
    c.mid.rotation.y += (0 - c.mid.rotation.y) * w;
    c.mid.rotation.z += (0 - c.mid.rotation.z) * w;
    return Math.max(0, full - reach);
  }

  /** The two segment lengths of a limb now (a hero's rig changes body at the tailor, so never cached). */
  function measure(rig, kind, side) {
    const d = rig.dims;
    const ankle = rig["foot" + side]; // only Dani's rig has one, and joints where his model has them
    const long = (part) => rig[part + side].position.length();
    if (kind === "leg") return ankle ? [long("knee"), long("foot")] : [d.thigh, d.shin];
    const upper = ankle ? long("fore") : d.upperArm;
    const wrist = Math.abs(rig["hand" + side].position.y);
    if (kind === "wrist") return [upper, wrist];
    return [upper, wrist + Math.abs(rig["hold" + side].position.y)];
  }

  /** The limb description of one arm or leg of a rig, cached on the rig. */
  function describe(rig, kind, side) {
    const key = "_reach" + kind + side;
    const [a, b] = measure(rig, kind, side);
    if (rig[key]) return Object.assign(rig[key], { a, b });
    if (kind !== "leg") {
      rig[key] = {
        parent: rig.torso,
        upper: rig["arm" + side],
        mid: rig["fore" + side],
        a,
        b,
        pole: new THREE.Vector3(side === "L" ? 0.35 : -0.35, -1, -0.15).normalize(),
        bz: 1,
      };
    } else {
      rig[key] = {
        parent: rig.hips,
        upper: rig["leg" + side],
        mid: rig["knee" + side],
        a,
        b,
        pole: new THREE.Vector3(0, 0.1, 1).normalize(),
        bz: -1,
      };
    }
    return rig[key];
  }

  /**
   * Put a hand on a world point. `side` is "L" or "R"; the grip point (holdL / holdR) lands on it.
   * Returns the distance the point is out of reach (0 = reached).
   */
  function hand(rig, side, world, w) {
    return limb(describe(rig, "arm", side), world, w === undefined ? 1 : w);
  }

  /** Put a wrist on a world point: for a hand that is turned on its own (Dani's on the handlebar). */
  function wrist(rig, side, world, w) {
    return limb(describe(rig, "wrist", side), world, w === undefined ? 1 : w);
  }

  /** Put an ankle on a world point (the foot hangs from it). Returns the out-of-reach distance. */
  function foot(rig, side, world, w) {
    return limb(describe(rig, "leg", side), world, w === undefined ? 1 : w);
  }

  /** How far the knees point outward while the legs reach (0 = straight ahead; astride a motorcycle about 2). */
  function knees(rig, out) {
    describe(rig, "leg", "L").pole.set(out, 0.1, 1).normalize();
    describe(rig, "leg", "R").pole.set(-out, 0.1, 1).normalize();
  }

  /** The longest an arm of this rig can reach from the shoulder (for fitting a prop distance). */
  function armLength(rig) {
    const c = describe(rig, "arm", "R");
    return c.a + c.b;
  }

  /** World position of the rig's mouth (a point just in front of the lower face). Writes into `out`. */
  function mouth(rig, out) {
    const d = rig.dims;
    out.set(0, 0.075, d.headR + 0.012);
    rig.head.updateWorldMatrix(true, false);
    return rig.head.localToWorld(out);
  }

  F.Reach = { hand, wrist, foot, knees, armLength, mouth };
})((window.KQ = window.KQ || {}));
