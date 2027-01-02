/* ============================================================================
 * FILE: block-pose.js
 * PURPOSE: How Pudina, the block hero, moves (KQ.Figures.BlockPose): every piece is one hard body that turns only at its
 *          joint. Takes the game's poses and makes them possible for him: straight arms, hinged hips and knees, soles on the
 *          ground, and arms that stop at his head, body and legs instead of going through them.
 * BUSINESS CONTEXT: features/kampung-quest-new-rides/requirements.md (AC-H2): "proper rigging ... hard body like type of
 *   motion ... realistic in terms of how it will move in terms of the parts itself".
 * HOW IT WORKS: 1. the pose (his own below, else the shared one) gives a turn for each joint; 2. an arm that the pose
 *   bends at the elbow becomes one straight arm toward the same hand; 3. the body is let down until its lowest solid point
 *   touches the ground, so the soles rock over their edges and never sink or float; 4. each arm is pushed out of every solid
 *   part it would enter. Step 4 runs on the finished frame, so fades between poses are clean too.
 * DEPENDENCIES: THREE (r147), block-shape.js, block-body.js, animator.js, reach.js. Classic script.
 * HOW TO TEST: npx playwright test tests/kampung-quest-block-hero.spec.mjs (sweeps every pose for clipping)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const { J, PX } = F.BlockShape;
  const PI = Math.PI;
  const TAU = PI * 2;
  const REACH = J.grip * PX;
  const SIDES = [
    ["L", 1],
    ["R", -1],
  ];
  const DOWN = new THREE.Vector3(0, -1, 0);
  /** Poses in which something else than his feet carries him: their height is the pose's own. */
  const CARRIED =
    /^(jump|lie|drive|pedal|ride\w*|sit|sit_doa|sittalk|sitphone|eat|swing|seesaw|spin_sit|slide|climb|spring)$/;
  /** A knee folds this far: then the shin meets the thigh. */
  const KNEE_MOST = 2.62;
  /** The body and a thigh close on each other this far, then the front edge of the body meets the lap. */
  const HIP_MOST = 1.45;
  const lerp = (a, b, k) => a + (b - a) * k;

  // ------------------------------------------------------------------ his own poses
  /**
   * One stiff step: the legs swing from the hips like a pair of scissors, the knee of the leg that comes forward gives
   * just enough to clear the ground, the arms swing against the legs and the body rocks over the leg that stands.
   */
  function stride(p, o) {
    const s = Math.sin(p * TAU);
    const c = Math.cos(p * TAU);
    const knee = (x) => o.knee * Math.max(0, x) ** 0.8;
    return {
      legL: [-o.leg * s, 0, 0],
      legR: [o.leg * s, 0, 0],
      kneeL: [knee(c), 0, 0],
      kneeR: [knee(-c), 0, 0],
      aimL: [0.2, -1, -o.arm * s],
      aimR: [0.2, -1, o.arm * s],
      torso: [o.lean, -0.1 * s, 0.05 * c * o.rock],
      head: [-o.lean * 0.7, 0.07 * s, -0.035 * c * o.rock],
      hop: o.hop * Math.abs(c) ** 1.4,
    };
  }

  /** The legs of a kneel: thighs forward by `a`, the shins lying back on the ground. */
  function kneel(P, a) {
    const shin = PI / 2 + a - 0.13; // the toe of the foot block is thicker than the shin: it lies a little tipped
    return Object.assign(P, {
      legL: [-a, 0, 0.02],
      legR: [-a, 0, -0.02],
      kneeL: [shin, 0, 0],
      kneeR: [shin, 0, 0],
    });
  }

  /** Straight legs out in front, as a toy sits. */
  function seated(P, spread) {
    const lift = -PI / 2;
    return Object.assign(P, {
      torso: [-0.12, 0, 0], // a little back: the front edge of the body then clears the laps
      legL: [lift, 0, spread],
      legR: [lift, 0, -spread],
      kneeL: [0, 0, 0],
      kneeR: [0, 0, 0],
    });
  }

  /** Hysterical: the stiff arms up in the air, flung about one after the other, and the big head with them. */
  function panic(p, P) {
    const up = (q) => [0.62 + 0.3 * Math.sin(q * TAU), 1, 0.34 * Math.cos(q * TAU)];
    const head = [-0.1, 0.28 * Math.sin(p * TAU), 0.06 * Math.cos(p * TAU)];
    return Object.assign(P, {
      aimL: up(p),
      aimR: up(p + 0.42),
      twist: 0.6 * Math.sin(p * TAU * 2),
      head,
    });
  }

  const look = (p, by) => by * Math.sin(p * TAU + 1) * Math.max(0, Math.sin(p * PI + 0.3));

  /** Sitting: straight legs, the hands beside the legs, a look round. */
  function sit(p) {
    const P = { aimL: [0.24, -0.72, 0.62], aimR: [0.24, -0.72, 0.62], head: [0, look(p, 0.3), 0] };
    return seated(P, 0.05);
  }

  /** In the saddle: straight legs down both sides, the hooks at the reins, a little spring in the hips. */
  function astride(p, spread) {
    const b = Math.sin(p * TAU);
    return {
      rootY: 0.004 * b,
      legL: [-0.34, 0, spread],
      legR: [-0.34, 0, -spread],
      torso: [0.03 * b, 0, 0],
      head: [-0.03 * b, 0, 0],
      aimL: [-0.12, -0.5 + 0.06 * b, 0.86],
      aimR: [-0.12, -0.5 + 0.06 * b, 0.86],
      twist: 1.2,
    };
  }

  /** On folded legs, as between and after the sujud. */
  const julus = () =>
    kneel({ aimL: [0.12, -0.6, 0.78], aimR: [0.12, -0.6, 0.78], head: [0.16, 0, 0] }, 1.05);

  /** The end of the prayer: the head turned to one side. */
  const salam = (dir) => () => Object.assign(julus(), { head: [0.04, dir * 1.1, 0] });

  /** A wash: both stiff arms (or one, the other hand under it), the head and how far the body bows over the basin. */
  const wash = (aimL, aimR, head, bow, more) =>
    Object.assign({ aimL, aimR, twist: 1.2, head: [head, 0, 0], torso: [bow, 0, 0] }, more);
  /** A small rub to and fro, twice a round. */
  const rub = (p, by) => by * Math.sin(p * TAU * 2);

  /** The wudu with arms that do not bend: the face comes to the hands as much as the hands to the face. */
  const WUDU = {
    wudu_hands: (p) =>
      wash([-0.42, -0.34 + rub(p, 0.07), 0.84], [-0.42, -0.34 - rub(p, 0.07), 0.84], 0.2, 0.14),
    wudu_mouth: (p) => wash([0.2, -1, 0.3], [-0.42, 0.34 + rub(p, 0.05), 0.84], 0.34, 0.12),
    wudu_nose: (p) => wash([0.2, -1, 0.3], [-0.36, 0.48 + rub(p, 0.05), 0.8], 0.34, 0.12),
    wudu_face: (p) =>
      wash([-0.3, 0.44 + rub(p, 0.12), 0.85], [-0.3, 0.44 + rub(p, 0.12), 0.85], 0.3, 0.1),
    wudu_head: (p) => wash([0.66, 0.76, rub(p, 0.3)], [0.66, 0.76, rub(p, 0.3)], 0.24, 0.06),
    wudu_ears: (p) =>
      wash([0.72, 0.5 + rub(p, 0.06), 0.16], [0.72, 0.5 + rub(p, 0.06), 0.16], 0.1, 0.02),
  };

  const OWN = {
    ...WUDU,
    idle: function (p) {
      const b = Math.sin(p * TAU);
      return {
        aimL: [0.2, -1, 0.14 + 0.03 * b],
        aimR: [0.2, -1, 0.14 - 0.03 * b],
        torso: [0, 0.03 * b, 0],
        head: [0, look(p, 0.34), 0.03 * Math.sin(p * TAU + 0.6)],
      };
    },
    walk: (p) => stride(p, { leg: 0.66, knee: 0.42, arm: 0.62, lean: 0.02, rock: 1, hop: 0 }),
    run: (p) => stride(p, { leg: 0.95, knee: 1.05, arm: 1.35, lean: 0.16, rock: 0.7, hop: 0.03 }),
    panic_run: (p) =>
      panic(p, stride(p, { leg: 0.95, knee: 1.05, arm: 0, lean: 0.06, rock: 0.9, hop: 0.03 })),
    panic_walk: (p) =>
      panic(p, stride(p, { leg: 0.66, knee: 0.42, arm: 0, lean: 0, rock: 1.2, hop: 0 })),
    panic_idle: (p) =>
      panic(p, stride(p, { leg: 0.16, knee: 0.75, arm: 0, lean: 0, rock: 1.6, hop: 0.012 })),
    jump: (p) => ({
      rootY: 0.02,
      legL: [-0.6, 0, 0.06],
      legR: [0.45, 0, -0.06],
      kneeL: [0.55, 0, 0],
      kneeR: [0.5, 0, 0],
      aimL: [0.9, 0.42 + 0.05 * Math.sin(p * TAU), 0.25],
      aimR: [0.9, 0.42 + 0.05 * Math.sin(p * TAU), 0.25],
      head: [-0.06, 0, 0],
    }),
    sit,
    sit_doa: (p) =>
      Object.assign(sit(p), { aimL: [-0.1, 0.05, 1], aimR: [-0.1, 0.05, 1], twist: 1.4, head: [0.1, 0, 0] }), // prettier-ignore
    sit_cross: (p) => seated(sit(p), 0.3),
    eat: function (p) {
      const k = 0.5 - 0.5 * Math.cos(p * TAU);
      return Object.assign(sit(p), {
        aimR: [lerp(0.24, -0.2, k), lerp(-0.72, 0.1, k), lerp(0.62, 1, k)],
        head: [0.12 + 0.16 * k, 0, 0],
      });
    },
    ride: (p) => astride(p, 0.42),
    ride_camel: (p) => astride(p, 0.46),
    wave: function (p) {
      const s = Math.sin(p * TAU * 2);
      return {
        aimR: [0.86, 0.36 + 0.24 * s, 0.24],
        aimL: [0.2, -1, 0.1],
        twistR: 0.5 * s,
        torso: [0, 0, 0.05],
        head: [0, -0.12, 0.13], // the big head leans out of the way of the arm
      };
    },
    talk: function (p) {
      const s = Math.sin(p * TAU);
      return {
        aimR: [0.3, -0.35 + 0.28 * s, 0.9],
        aimL: [0.22, -1, 0.2 - 0.1 * s],
        twistR: 0.5 * Math.sin(p * TAU * 2),
        head: [0.05 * Math.sin(p * TAU * 2), 0.12 * s, 0],
        torso: [0, 0.06 * s, 0],
      };
    },
    carry: () => ({ aimL: [-0.12, -0.12, 1], aimR: [-0.12, -0.12, 1], torso: [-0.04, 0, 0] }),
    takbir: () => ({ aimL: [0.7, 0.5, 0.5], aimR: [0.7, 0.5, 0.5], twist: PI / 2, head: [0.08, 0, 0] }), // prettier-ignore
    // the hooks meet in front of his body, the right one on top: as far across as his stiff arms go
    qiyam: () => ({ aimL: [-0.5, -0.42, 0.76], aimR: [-0.64, -0.12, 0.76], twist: 0.5, head: [0.18, 0, 0] }), // prettier-ignore
    itidal: () => ({ aimL: [0.18, -1, 0.02], aimR: [0.18, -1, 0.02], head: [0.1, 0, 0] }),
    // his head is as big as his body: with a level back he looked as if he lay down, so he bows less than the others
    ruku: () => ({
      rootZ: -0.05,
      torso: [1.1, 0, 0],
      aimL: [0.25, -0.95, 0.25], // down the front of the body: the hooks on the knees
      aimR: [0.25, -0.95, 0.25],
      twist: PI / 2,
    }),
    sujud: (p, d) =>
      kneel(
        { torso: [d.sujud || 1.5, 0, 0], head: [-0.1, 0, 0], aimL: [0.5, 0.72, 0.36], aimR: [0.5, 0.72, 0.36], rootZ: -0.06 }, // prettier-ignore
        HIP_MOST - 0.02 - (d.sujud || 1.5), // the thighs lean along, or the body would stop at the laps with the head in the air
      ),
    julus,
    salam_r: salam(-1),
    salam_l: salam(1),
    doa: () =>
      Object.assign(julus(), { aimL: [-0.1, 0.08, 1], aimR: [-0.1, 0.08, 1], twist: 1.4, head: [0.14, 0, 0] }), // prettier-ignore
  };

  // ------------------------------------------------------------------ from a pose to hard joints
  const A = {};
  "u v w p n c at best push".split(" ").forEach((k) => (A[k] = new THREE.Vector3()));
  Object.assign(A, { q: new THREE.Quaternion(), e: new THREE.Euler(), m: new THREE.Matrix4() });

  /** The direction of the straight arm that has its hand where the pose's bent arm has it (his torso's space). */
  function straight(P, side, s, d, out) {
    const own = P["aim" + side];
    if (own) return out.set(own[0] * s, own[1], own[2]).normalize();
    const rest = F.POSE_PARTS.neutralFor(d);
    const arm = P["arm" + side] || rest["arm" + side];
    const fore = P["fore" + side] || rest["fore" + side];
    out.set(0, -d.forearm - 0.056, 0).applyEuler(A.e.set(fore[0], fore[1], fore[2], "YXZ"));
    out.y -= d.upperArm;
    return out.applyEuler(A.e.set(arm[0], arm[1], arm[2], "XYZ")).normalize();
  }

  /** The legs a shared pose asks for, within what his hinges do: a chair's bent knees become straight legs. */
  function hinge(P, side, s) {
    const leg = (P["leg" + side] || [0, 0, 0]).slice();
    const knee = P["knee" + side] ? P["knee" + side][0] : 0;
    const chair = leg[0] < -1.2 && knee > 1.1 && knee < 1.95;
    leg[1] = 0; // a hinge does not twist
    leg[2] = Math.max(0, leg[2] * s) * s; // and the legs do not cross
    if (chair) return { leg: [-PI / 2, 0, Math.max(0.05, leg[2] * s) * s], knee: 0 };
    return { leg, knee: Math.min(KNEE_MOST, Math.max(0, knee)) };
  }

  /** Turn a joint a share w of the way to [x, y, z]. */
  function turn(node, to, w) {
    const r = node.rotation;
    r.set(lerp(r.x, to[0], w), lerp(r.y, to[1], w), lerp(r.z, to[2], w));
  }

  // ------------------------------------------------------------------ solid against solid
  /**
   * The solid parts an arm may not enter: the joint they hang on, the middle of the box, half its size less the rounding,
   * and the rounding (sheet px).
   */
  const box = (joint, c, half, r) => ({
    joint,
    c: new THREE.Vector3(...c).multiplyScalar(PX),
    half: new THREE.Vector3(...half.map((h) => h - r)).multiplyScalar(PX),
    r: r * PX,
  });
  const SOLID = [
    box("head", [0, 90, 1.5], [111.5, 87, 62.5], 14),
    box("torso", [0, 97, 1], [57.5, 70, 40], 12),
    box("legL", [0, -1, 1], [28, 27, 30], 10),
    box("legR", [0, -1, 1], [28, 27, 30], 10),
    box("kneeL", [2, -39, 4.5], [31.5, 39, 44.5], 9),
    box("kneeR", [-2, -39, 4.5], [31.5, 39, 44.5], 9),
  ];
  /** Balls along the arm: distance from the shoulder and radius. The first ones sit in the shoulder and are left out. */
  const BALLS = [
    [40, 20.6],
    [56, 20],
    [70, 18.8],
    [84, 17],
    [97, 28.5],
  ].map((b) => b.map((v) => v * PX));
  const CLOSE = 0.6 * PX;

  /** The matrix from the torso's space into the space of a solid part's joint. */
  function intoPart(rig, joint) {
    if (joint === "torso") return A.m.identity();
    if (joint === "head") return A.m.copy(rig.head.matrix).invert();
    const side = joint.slice(-1);
    A.m.copy(rig["leg" + side].matrix);
    if (joint[0] === "k") A.m.multiply(rig["knee" + side].matrix);
    return A.m.invert().multiply(rig.torso.matrix);
  }

  /** How deep a ball is in a box (0 = clear); writes the way out into A.push, in the box's space. */
  function depth(p, r, b) {
    A.v.copy(p).sub(b.c);
    A.w.copy(A.v).clamp(A.n.copy(b.half).negate(), b.half);
    A.push.copy(A.v).sub(A.w);
    const far = A.push.length();
    if (far > 1e-7) {
      A.push.divideScalar(far);
      return Math.max(0, b.r + r - far);
    }
    // the middle of the ball is inside: out by the nearest side
    const room = ["x", "y", "z"].map((k) => b.half[k] - Math.abs(A.v[k]));
    const k = ["x", "y", "z"][room.indexOf(Math.min(...room))];
    A.push.set(0, 0, 0)[k] = Math.sign(A.v[k]) || 1;
    return b.r + r + Math.min(...room);
  }

  /** The deepest any ball of an arm in direction u is in anything solid; the way out goes to A.best (torso's space). */
  function deepest(from, u, parts) {
    let most = 0;
    let along = 0;
    parts.forEach(function ({ b, into, back }) {
      BALLS.forEach(function ([s, r]) {
        A.p.copy(from).addScaledVector(u, s).applyMatrix4(into);
        const deep = depth(A.p, r, b);
        if (deep <= most) return;
        most = deep;
        along = s;
        A.best.copy(A.push).transformDirection(back);
      });
    });
    return { most, along };
  }

  /** Every solid part with its matrices for this frame. */
  function solids(rig) {
    ["torso", "head", "legL", "legR", "kneeL", "kneeR"].forEach((k) => rig[k].updateMatrix());
    return SOLID.map(function (b) {
      const into = intoPart(rig, b.joint).clone();
      return { b, into, back: into.clone().invert() };
    });
  }

  /** Swing an arm's direction (torso's space, changed in place) out of everything solid. */
  function clear(rig, side, u, parts) {
    const from = rig["arm" + side].position;
    for (let i = 0; i < 14; i += 1) {
      const { most, along } = deepest(from, u, parts);
      if (most < CLOSE) return;
      u.multiplyScalar(along).addScaledVector(A.best, most * 1.05);
      u.normalize();
    }
  }

  /** Set both arms straight along their directions, clear of everything. */
  function setArm(rig, side, u, parts) {
    clear(rig, side, u, parts || solids(rig));
    rig["arm" + side].quaternion.setFromUnitVectors(DOWN, u);
    rig["fore" + side].rotation.set(0, 0, 0);
  }

  /** The body stops where it would lean into a lap. */
  function stopAtLap(rig) {
    const most = HIP_MOST + Math.min(rig.legL.rotation.x, rig.legR.rotation.x);
    rig.torso.rotation.x = Math.min(rig.torso.rotation.x, most);
  }

  // ------------------------------------------------------------------ the ground
  /** The number of the point that lies furthest in a direction. */
  function furthest(position, way) {
    let best = 0;
    let most = -Infinity;
    for (let n = 0; n < position.count; n += 1) {
      const v = A.p.fromBufferAttribute(position, n).dot(way);
      if (v > most) [most, best] = [v, n];
    }
    return best;
  }

  let feet = null;
  /** The points of the thigh and the shin that can be the lowest one: their furthest points in many directions. */
  function supports() {
    if (feet) return feet;
    const pieces = F.BlockShape.pieces(false);
    feet = {};
    ["legL", "kneeL", "legR", "kneeR", "head", "torso"].forEach(function (k) {
      const { position } = pieces[k].attributes;
      const found = new Set();
      for (let i = 0; i < 24; i += 1)
        for (let j = -2; j <= 2; j += 1) {
          const a = (i / 24) * TAU;
          A.u.set(j * 0.3, Math.cos(a), Math.sin(a));
          found.add(furthest(position, A.u));
        }
      feet[k] = Array.from(found, (n) => new THREE.Vector3().fromBufferAttribute(position, n));
      pieces[k].dispose();
    });
    return feet;
  }

  /** The lowest point (figure units) of some pieces with the hips at the height the rig gives them. */
  function lowest(rig, names) {
    let low = Infinity;
    rig.hips.updateMatrix();
    names.forEach(function (k) {
      A.m.identity();
      for (let o = rig[k]; o !== rig.root; o = o.parent) {
        o.updateMatrix();
        A.m.premultiply(o.matrix);
      }
      supports()[k].forEach((p) => (low = Math.min(low, A.p.copy(p).applyMatrix4(A.m).y)));
    });
    return low;
  }

  /** The bend that brings his forehead down to the ground when he kneels, found once for each body. */
  function sujudBend(rig) {
    const d = rig.dims;
    if (d.sujud) return;
    let [lo, hi] = [1.1, 2.1];
    for (let i = 0; i < 18; i += 1) {
      d.sujud = (lo + hi) / 2;
      const P = OWN.sujud(0, d);
      ["hips", "torso", "head", "legL", "legR", "kneeL", "kneeR"].forEach((k) =>
        turn(rig[k], P[k] || [0, 0, 0], 1),
      );
      if (lowest(rig, ["head"]) > lowest(rig, ["legL", "kneeL"])) lo = d.sujud;
      else hi = d.sujud;
    }
  }

  // ------------------------------------------------------------------ the pose
  const sharedPose = F.pose;
  // A Map (as in animator.js), so that only a real pose can ever be called: his own first, then the game's.
  const MAKERS = new Map(
    [...Object.entries(F.POSES), ...Object.entries(OWN)].filter(
      ([, make]) => typeof make === "function",
    ),
  );
  /** The way a pose is made, by its name; standing still for a name nobody knows. */
  function maker(name) {
    const make = MAKERS.get(name);
    return typeof make === "function" ? make : OWN.idle;
  }

  /** Pose him: w = 1 sets the pose, less blends toward it from where the joints are. */
  function pose(rig, name, phase, w) {
    const d = rig.dims;
    if (name === "sujud") sujudBend(rig);
    const make = maker(name);
    const P = make(phase, d);
    ["hips", "torso", "head"].forEach((k) => turn(rig[k], P[k] || [0, 0, 0], w));
    SIDES.forEach(function ([side, s]) {
      const leg = hinge(P, side, s);
      turn(rig["leg" + side], leg.leg, w);
      turn(rig["knee" + side], [leg.knee, 0, 0], w);
    });
    stopAtLap(rig);
    const { root } = rig;
    root.position.z = lerp(root.position.z, (P.rootZ || 0) * d.scale, w);
    const y = CARRIED.test(name)
      ? P.rootY || 0
      : (P.hop || 0) - lowest(rig, ["legL", "kneeL", "legR", "kneeR"]);
    root.position.y = lerp(root.position.y, y * d.scale, w);
    const parts = solids(rig);
    SIDES.forEach(function ([side, s]) {
      const was = A.c.copy(DOWN).applyQuaternion(rig["arm" + side].quaternion);
      const u = straight(P, side, s, d, A.at);
      u.lerp(was, 1 - w).normalize();
      setArm(rig, side, u, parts);
      const twist = P["twist" + side] === undefined ? P.twist || 0 : P["twist" + side];
      turn(rig["hand" + side], [0, twist * s, 0], w);
    });
  }

  F.pose = function (rig, name, phase01, weight) {
    if (!F.isBlock(rig)) return sharedPose(rig, name, phase01, weight);
    const w = weight === undefined ? 1 : Math.max(0, Math.min(1, weight));
    pose(rig, name, phase01 || 0, w);
  };

  // ------------------------------------------------------------------ holding on to things
  /**
   * Point an arm at a place in the world (F.Reach.hand for him). An arm that does not bend may be too short or too long:
   * returns how far off the middle of the hook is, in figure units (his body may keep the arm from going there too).
   */
  function aim(rig, side, world, w) {
    rig.torso.updateWorldMatrix(true, false);
    const arm = rig["arm" + side];
    const to = rig.torso.worldToLocal(A.at.copy(world)).sub(arm.position);
    const want = to.clone();
    const was = A.c.copy(DOWN).applyQuaternion(arm.quaternion);
    setArm(
      rig,
      side,
      to
        .normalize()
        .lerp(was, 1 - w)
        .normalize(),
    );
    return A.c.copy(DOWN).applyQuaternion(arm.quaternion).multiplyScalar(REACH).distanceTo(want);
  }

  /** Turn the wrist so that the hook goes round a bar that lies along `axis` (world). */
  function grip(rig, side, axis) {
    const hand = rig["hand" + side];
    hand.parent.updateWorldMatrix(true, false);
    hand.parent.getWorldQuaternion(A.q).invert();
    A.u.copy(axis).applyQuaternion(A.q);
    let a = Math.atan2(A.u.x, A.u.z);
    if (a > PI / 2) a -= PI; // a bar has two ends: the smaller turn
    if (a < -PI / 2) a += PI;
    hand.rotation.set(0, a, 0);
  }

  /**
   * Lean the body at the hips until both hooks reach their places: a stiff arm has one length.
   * @param {THREE.Vector3[]} at the places of the left and right hand (world) @param {number} lo @param {number} hi the
   *   least and the most the body may lean (radians, forward is positive)
   */
  function leanTo(rig, at, lo, hi) {
    const off = function (x) {
      rig.torso.rotation.x = x;
      rig.torso.updateWorldMatrix(true, false);
      return SIDES.reduce(function (sum, [side], i) {
        const to = rig.torso.worldToLocal(A.at.copy(at[i]));
        return sum + (to.distanceTo(rig["arm" + side].position) - REACH) / 2;
      }, 0);
    };
    let best = lo;
    for (let i = 0; i <= 24; i += 1) {
      const x = lerp(lo, hi, i / 24);
      if (Math.abs(off(x)) < Math.abs(off(best))) best = x;
    }
    off(best);
    stopAtLap(rig);
  }

  ["hand", "wrist"].forEach(function (k) {
    const plain = F.Reach[k];
    F.Reach[k] = (rig, side, world, w) =>
      F.isBlock(rig) ? aim(rig, side, world, w === undefined ? 1 : w) : plain(rig, side, world, w);
  });
  const plainMouth = F.Reach.mouth;
  F.Reach.mouth = function (rig, out) {
    if (!F.isBlock(rig)) return plainMouth(rig, out);
    rig.head.updateWorldMatrix(true, false);
    return rig.head.localToWorld(out.set(0, 52 * PX, 70 * PX));
  };

  /** How much faster his short legs go round than the other heroes', by pose: so that his soles do not slide. */
  const PACE = { walk: 1.65, run: 1.35, panic_walk: 1.65, panic_run: 1.35 };
  F.BlockPose = { aim, grip, leanTo, pace: (name) => PACE[name] || 1 };
})((window.KQ = window.KQ || {}));
