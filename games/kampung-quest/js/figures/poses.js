// Kampung Quest — figure poses. Each pose is a function (phase01, dims) -> joint targets (Euler x/y/z in
// radians, figure units for the root). Convention: the figure faces +z, its left is +x.
//   leg x < 0 swings forward · knee x > 0 folds the shin back · torso/head x > 0 bends/nods forward
//   arm x < 0 swings forward/up · armL z > 0 / armR z < 0 lifts the arm outward · fore x < 0 bends up.
// Prayer poses are solved from the real part sizes (kneeling height, 2-bone arm reach) so hands land on
// the knees in ruku and on the floor in sujud for both adult and kid leg lengths.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const PI = Math.PI;
  const TAU = PI * 2;

  const JOINTS = [
    "hips",
    "torso",
    "head",
    "armL",
    "armR",
    "foreL",
    "foreR",
    "handL",
    "handR",
    "legL",
    "legR",
    "kneeL",
    "kneeR",
  ];
  // Toy stance: arms angled out and a little forward at the shoulder, elbows bent so the C-hands sit
  // forward of the hips (like the reference minifig standing on the table).
  const NEUTRAL = {
    armL: [-0.16, 0, 0.2],
    armR: [-0.16, 0, -0.2],
    foreL: [-0.62, -0.12, 0],
    foreR: [-0.62, 0.12, 0],
    handL: [0, 0, 0.25],
    handR: [0, 0, -0.25],
  };
  // A grown-up humanoid stands more naturally: arms hang closer to the body, elbows only slightly bent.
  const NEUTRAL_HUMAN = {
    armL: [-0.1, 0, 0.17],
    armR: [-0.1, 0, -0.17],
    foreL: [-0.36, -0.1, 0],
    foreR: [-0.36, 0.1, 0],
    handL: [0, 0, 0.15],
    handR: [0, 0, -0.15],
  };
  const ZERO = [0, 0, 0];

  /** The resting stance for a body: the toy's (and the chibi heroes') or the grown-up humanoid's. */
  function neutralFor(d) {
    return d && d.human && d.proportion !== "chibi" ? NEUTRAL_HUMAN : NEUTRAL;
  }

  /** True for a grown-up or kid humanoid (soft, natural movement); the toy figures and the chibi heroes keep theirs. */
  function natural(d) {
    return Boolean(d && d.human && d.proportion !== "chibi");
  }

  // ---------- sagittal-plane solvers ----------
  /** Rotate an (up, forward) offset by angle a about x: returns [y, z]. */
  function rot(up, fwd, a) {
    return [up * Math.cos(a) - fwd * Math.sin(a), up * Math.sin(a) + fwd * Math.cos(a)];
  }

  /** Hip height above the floor when kneeling with the shins flat behind and the thighs tilted forward by a. */
  function kneelHipY(d, a) {
    return d.legD / 2 + d.thigh * Math.cos(a);
  }

  /** Shoulder [y, z] for a hip at [hy, hz] and a torso bent forward by t. */
  function shoulderAt(d, hy, hz, t) {
    const s = rot(d.shoulderY, 0, t);
    return [hy + d.hipBlockH + s[0], hz + s[1]];
  }

  /**
   * Two-bone arm reach in the sagittal plane: from shoulder S to target T, torso angle t.
   * Returns [armX, foreX] relative rotations (elbow folds forward).
   */
  function reach(d, S, T, t) {
    const a = d.upperArm;
    const b = d.forearm + 0.056;
    const vy = T[0] - S[0];
    const vz = T[1] - S[1];
    const L = Math.min(Math.hypot(vy, vz), a + b - 1e-4);
    const phi = Math.atan2(-vz, -vy); // absolute angle that points the arm straight at T
    const alpha = Math.acos(Math.max(-1, Math.min(1, (a * a + L * L - b * b) / (2 * a * L))));
    const gamma = Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - L * L) / (2 * a * b))));
    return [phi + alpha - t, -(PI - gamma)];
  }

  /**
   * One arm resting on the lap while sitting: the hand lands on top of the thigh, a little way along it,
   * for any body (toy, chibi, kid, adult: the reach is solved from the real arm and leg lengths), so the
   * forearm never swings out through a table edge. `t` is the torso bend. Returns { arm, fore } joint triples.
   */
  function lapArm(d, side, t) {
    const r = Math.max(d.legD, d.legW * (d.limb || 1)) / 2;
    const S = shoulderAt(d, 0, 0, t);
    let sol = reach(d, S, d.lap || [r + 0.014, d.thigh * 0.62], t); // a villager brings a measured lap
    if (!Number.isFinite(sol[0] + sol[1])) sol = [-0.45, -0.7]; // a bare dims object without the arm sizes
    const s = side === "L" ? 1 : -1;
    return { arm: [sol[0], 0, s * 0.09], fore: [sol[1], -s * 0.18, 0] };
  }

  /** Torso bend (radians) that brings the forehead down to the floor from a hip at height hy. */
  function sujudBend(d, hy, headX) {
    let lo = 1.2;
    let hi = 2.4;
    for (let i = 0; i < 24; i++) {
      const t = (lo + hi) / 2;
      const neck = rot(d.torsoH + d.neckH, 0, t);
      const y = hy + d.hipBlockH + neck[0] + lowestHead(d, t + headX);
      if (y > 0.012) lo = t;
      else hi = t;
    }
    return (lo + hi) / 2;
  }

  /**
   * Height of the lowest point of the head (the brow) or of its head piece (d.headContour, set by
   * the figure builder: a hood, a songkok, a turned cap) above the neck, for a head pitched by a.
   * The piece rests on the floor rather than sinking into it.
   */
  function lowestHead(d, a) {
    const hs = d.headScale;
    const brow = d.brow || [0.17, d.headR + 0.012]; // Dani v2 brings his own brow (dani-body.js)
    let y = rot(brow[0] * hs, brow[1] * hs, a)[0];
    const pts = d.headContour || [];
    for (let i = 0; i < pts.length; i += 1)
      y = Math.min(y, rot(pts[i][0] * hs, pts[i][1] * hs, a)[0] + 0.01);
    return y;
  }

  // ---------- locomotion & daily life ----------
  /** Idle standing pose at phase p: a slow breath and a gentle look-around, arms relaxed at the sides. */
  function idle(p, d) {
    const b = Math.sin(p * TAU);
    const n = neutralFor(d);
    if (natural(d)) return idleNatural(p, d, n);
    return {
      torso: [0.012 * b, 0, 0],
      head: [0.02 * b, 0.14 * Math.sin(p * TAU + 1), 0],
      armL: [n.armL[0] + 0.02 * b, 0, n.armL[2]],
      armR: [n.armR[0] - 0.02 * b, 0, n.armR[2]],
    };
  }
  /**
   * A relaxed grown-up: a slow breath that lifts the chest and shoulders, the weight shifting from one
   * leg to the other, and the head turning to look around now and then.
   */
  function idleNatural(p, d, n) {
    const b = Math.sin(p * TAU);
    const shift = Math.sin(p * TAU + 0.6);
    const look = Math.sin(p * TAU + 1) * Math.max(0, Math.sin(p * TAU * 0.5 + 0.4));
    return {
      hips: [0, 0.03 * shift, 0.035 + 0.025 * shift],
      torso: [0.014 * b, -0.03 * shift, -0.02 * shift],
      head: [0.02 * b - 0.01, 0.3 * look - 0.02 * shift, -0.05 + 0.015 * shift],
      kneeR: [0.09, 0, 0],
      armL: [n.armL[0] + 0.018 * b, 0, n.armL[2] + 0.02 * b + (d.armOut || 0)],
      armR: [n.armR[0] - 0.018 * b, 0, n.armR[2] - 0.02 * b - (d.armOut || 0)],
      legL: [0.015 * shift, 0, 0.012 * shift],
      legR: [-0.015 * shift, 0, 0.012 * shift],
      rootY: -0.003 * Math.abs(shift),
    };
  }

  /**
   * The shared stride cycle for walk and run: leg swing, knee bend, opposite arm swing, lean and a
   * bounce at phase p (0..1).
   */
  function stride(p, amp, knee, arm, fore, lean, bob, d) {
    if (natural(d)) return strideNatural(p, amp, knee, arm, fore, lean, bob, d);
    const s = Math.sin(p * TAU);
    const c = Math.cos(p * TAU);
    const kL = knee * Math.max(0, -c);
    const kR = knee * Math.max(0, c);
    const lift = d ? Math.max(toeDip(d, amp * s, kL), toeDip(d, -amp * s, kR)) : 0;
    return {
      rootY: bob * Math.abs(c) + lift,
      legL: [amp * s, 0, 0],
      legR: [-amp * s, 0, 0],
      kneeL: [kL, 0, 0],
      kneeR: [kR, 0, 0],
      armL: [-arm * s, 0, 0.08],
      armR: [arm * s, 0, -0.08],
      foreL: [fore, 0, 0],
      foreR: [fore, 0, 0],
      torso: [lean, 0.06 * s, 0],
      head: [-lean * 0.6, -0.05 * s, 0],
    };
  }
  /**
   * The natural cycle: legs swing from the hips with a knee bend that peaks as the leg passes under
   * the body, the arms swing opposite the legs with a soft elbow, the shoulders turn against the hips,
   * the hips rock and the whole body rises over the standing leg and sinks at heel strike.
   */
  function strideNatural(p, amp0, knee0, arm, fore, lean, bob, d) {
    const running = amp0 > 0.6;
    // a long skirt takes shorter steps so its hem sways instead of splitting; a runner still lifts her knees
    const hem = d.longSkirt ? (running ? 0.42 : 0.62) : 1;
    const amp = amp0 * hem;
    const knee = running ? knee0 : knee0 * hem;
    const stance = running ? 0.38 : 0.6; // a run has a flight phase: each foot is down for well under half the cycle
    const s = Math.sin(p * TAU);
    const c = Math.cos(p * TAU);
    // each leg's own gait phase, 0 = heel strike (the leg furthest forward); the right leg is half a cycle on
    const L = gaitLeg((((p - 0.75) % 1) + 1) % 1, amp, knee, stance);
    const R = gaitLeg((((p - 0.25) % 1) + 1) % 1, amp, knee, stance);
    const lift = Math.max(toeDip(d, L.hip, L.knee), toeDip(d, R.hip, R.knee));
    const swing = arm * 0.8;
    const out = (running ? 0.05 : 0.1) + (d.armOut || 0); // a runner keeps the arms close to the body (out at the sides read as a waddle)
    const rock = running ? 0.4 : 1; // and the hips and shoulders barely roll
    const elbow = (x) => fore * 0.4 - 0.12 - 0.25 * Math.max(0, x);
    const up = Math.abs(Math.sin(p * TAU * 2 + 0.6)); // highest over the standing leg, lowest just after heel strike
    return {
      rootY: bob * 1.3 * up + lift,
      hips: [0, -0.1 * s, 0.04 * s * rock],
      legL: [L.hip, 0, 0.03 * rock],
      legR: [R.hip, 0, -0.03 * rock],
      kneeL: [L.knee, 0, 0],
      kneeR: [R.knee, 0, 0],
      armL: [-swing * s, 0, out + 0.02 * c],
      armR: [swing * s, 0, -out - 0.02 * c],
      foreL: [elbow(-s), 0, 0],
      foreR: [elbow(s), 0, 0],
      torso: [lean + 0.012 * up, 0.16 * s, -0.025 * s * rock],
      head: [-lean * 0.6 - 0.008 * up, -0.08 * s, 0.012 * s * rock],
    };
  }
  /** Ease in and out (0..1). */
  const ease = (t) => t * t * (3 - 2 * t);
  /**
   * One leg through a gait cycle at its own phase q (0 = heel strike): 60 % stance, the hip sweeping from
   * forward to behind with the knee nearly straight (a small give as the weight lands), then 40 % swing, the
   * knee folding to its deepest just after toe-off and straightening to reach for the next heel strike. The
   * leg reaches further forward than back, as people walk (PLAY-023: the old sine scissor looked stiff).
   * Hip angles are figure x-rotations: negative is forward.
   */
  function gaitLeg(q, amp, knee, stance) {
    const fwd = -amp * 1.05;
    const back = amp * 0.75;
    const STANCE = stance || 0.6;
    if (q < STANCE) {
      const t = q / STANCE;
      return {
        hip: fwd + (back - fwd) * t,
        knee: knee * 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.6)) + 0.03,
      };
    }
    const t = (q - STANCE) / (1 - STANCE);
    const bend = Math.sin(Math.PI * Math.min(1, t / 0.85)) * (1 - 0.35 * t);
    return { hip: back + (fwd - back) * ease(t), knee: 0.03 + knee * 2.6 * Math.max(0, bend) };
  }
  /**
   * How far (figure units) the toe or heel of the foot block dips below the floor for a leg swung by
   * `leg` with the knee bent by `knee` (0 when it clears). Kids' short legs dipped at full stride.
   */
  function toeDip(d, leg, knee) {
    const kn = rot(-d.thigh, 0, leg);
    let low = 0;
    [-d.legD / 2, d.legD / 2 + 0.03].forEach((z) => {
      low = Math.min(low, kn[0] + rot(-d.shin, z, leg + knee)[0]);
    });
    return Math.max(0, -(d.hipH + low));
  }
  /** Walk cycle at phase p: a gentle stride. */
  function walk(p, d) {
    if (d && d.folk) return F.folkWalk(p, d); // the kit-built people (gait-folk.js)
    return stride(p, 0.5, 0.35, 0.45, -0.38, 0.02, 0.008, d);
  }
  /** Run cycle at phase p: a longer stride, high arm swing, forward lean and more bounce. */
  function run(p, d) {
    if (d && d.folk) return F.folkRun(p, d);
    if (d && d.proportion === "dani") return F.daniRun(p, d); // his own keyed run (gait-dani.js)
    return stride(p, 0.85, 0.75, 0.9, -1.35, 0.18, 0.022, d);
  }

  /**
   * Mid-air hop: arms thrown up and out, one knee tucked, the other leg trailing. A held pose
   * (the phase only adds a tiny sway), blended in and out by the animator.
   */
  function jump(p) {
    const s = Math.sin(p * TAU);
    return {
      rootY: 0.02,
      armL: [-2.5, 0, 0.35 + 0.04 * s],
      armR: [-2.5, 0, -0.35 - 0.04 * s],
      foreL: [-0.25, 0, 0],
      foreR: [-0.25, 0, 0],
      legL: [-0.75, 0, 0],
      kneeL: [1.1, 0, 0],
      legR: [0.15, 0, 0],
      kneeR: [0.5, 0, 0],
      torso: [-0.05, 0, 0],
      head: [-0.1, 0, 0],
    };
  }

  /** The base sitting legs (hips and knees at 90 degrees) that the seated poses build on. */
  function seated() {
    return {
      legL: [-PI / 2, 0, 0],
      legR: [-PI / 2, 0, 0],
      kneeL: [PI / 2, 0, 0],
      kneeR: [PI / 2, 0, 0],
    };
  }
  /** Idle sitting: hands in the lap and a slow head look-around. */
  function sit(p, d) {
    const P = seated();
    const b = Math.sin(p * TAU);
    P.head = [0.02 * b, 0.1 * Math.sin(p * TAU + 2), 0];
    P.torso = [0, 0, 0];
    restOnLap(P, d, 0);
    if (natural(d)) {
      // a relaxed sit: a slight slouch, the hands resting on the lap, a slow breath
      P.torso = [0.1 + 0.012 * b, 0, 0];
      P.head = [
        -0.04 + 0.02 * b,
        0.16 * Math.sin(p * TAU + 2) * Math.max(0, Math.sin(p * PI + 0.3)),
        0,
      ];
      restOnLap(P, d, 0.1);
    }
    dangle(P, p, d);
    return P;
  }
  /** Put both hands on the lap (the torso bent by t): the resting arms of every seated pose. */
  function restOnLap(P, d, t) {
    ["L", "R"].forEach((side) => {
      const a = lapArm(d, side, t);
      P["arm" + side] = a.arm;
      P["fore" + side] = a.fore;
    });
  }

  /**
   * A little kick of the legs for a body whose feet do not reach the floor (the toy hero, chibi and kid
   * bodies on a 0.5 m seat): the shins swing a little, out of step, every couple of seconds.
   */
  function dangle(P, p, d) {
    if (d && d.proportion === "adult") return;
    const k = 0.14 * Math.sin(p * TAU * 2);
    P.kneeL = [PI / 2 + k, 0, 0];
    P.kneeR = [PI / 2 - k, 0, 0];
  }
  /** Sitting with the hands cupped up at the chest for a short dua (Bismillah, Alhamdulillah) before and after a meal. */
  function sitDoa(p, d) {
    const P = sit(p, d);
    P.armL = [-0.95, 0, 0.22];
    P.armR = [-0.95, 0, -0.22];
    P.foreL = [-1.2, -0.45, 0];
    P.foreR = [-1.2, 0.45, 0];
    P.head = [-0.08, 0, 0];
    return P;
  }
  /**
   * Cross-legged on a floor cushion or a rug (the majlis): the hips sit on the floor, the thighs open out and
   * forward, the shins fold back and cross in front, the back upright, hands resting on the knees.
   */
  function sitCross(p, d) {
    const b = Math.sin(p * TAU);
    const c = d.cross || {}; // F.SeatFit sets this per rig: thigh lift / spread, knee fold, hip height
    const lift = c.lift === undefined ? -0.95 : c.lift;
    const spread = c.spread === undefined ? 0.75 : c.spread;
    const fold = c.fold === undefined ? 2.15 : c.fold;
    const yaw = c.yaw === undefined ? 0.25 : c.yaw; // how far the shins swing in towards each other
    return {
      rootY: -(d.hipH - (c.hip === undefined ? 0.07 : c.hip)),
      legL: [lift, -yaw, spread],
      legR: [lift, yaw, -spread],
      kneeL: [fold, 0, 0],
      kneeR: [fold, 0, 0],
      armL: [-0.32, 0, 0.3],
      armR: [-0.32, 0, -0.3],
      foreL: [-0.55, -0.1, 0],
      foreR: [-0.55, 0.1, 0],
      torso: [0.03 + 0.012 * b, 0, 0],
      head: [-0.02, 0.18 * Math.sin(p * TAU + 1) * Math.max(0, Math.sin(p * PI)), 0],
    };
  }
  /** Eating while seated: the right hand lifts to the mouth and back in a loop. */
  function eat(p, d) {
    const P = seated();
    const k = 0.5 - 0.5 * Math.cos(p * TAU);
    P.torso = [0.08 * (1 - k), 0, 0];
    restOnLap(P, d, 0.08);
    const lap = P.armR;
    const lapF = P.foreR;
    P.armR = [lap[0] + (-1.0 - lap[0]) * k, 0, -0.18];
    P.foreR = [lapF[0] + (-1.0 - 1.25 * k - lapF[0]) * k, 0.5 * k, 0];
    P.head = [0.18 - 0.12 * k, 0, 0];
    return P;
  }
  /** Wave: right arm raised, forearm and hand swaying. */
  function wave(p, d) {
    if (d && d.folk) return F.folkWave(p, d);
    const s = Math.sin(p * TAU * 2);
    return {
      armR: [-0.15, 0, -2.45],
      foreR: [0, 0, -0.35 + 0.42 * s],
      handR: [0, 0, 0.2 * s],
      head: [-0.06, -0.15, 0.08],
      torso: [0, -0.06, 0.03],
    };
  }
  /** Talking: a small speaking gesture with the right hand and a nodding head. */
  function talk(p) {
    const s = Math.sin(p * TAU);
    const s2 = Math.sin(p * TAU * 2);
    return {
      armR: [-0.42 + 0.14 * s, 0, -0.2],
      foreR: [-1.0 + 0.3 * s2, 0.35, 0],
      handR: [0, 0, 0.3 * s2],
      armL: [-0.1 - 0.06 * s, 0, 0.16],
      head: [0.06 * s2, 0.1 * s, 0],
      torso: [0, 0.05 * s, 0],
    };
  }
  /** Carrying: both forearms held up in front of the body. */
  function carry(p) {
    const b = Math.sin(p * TAU);
    return {
      armL: [-0.55, 0, 0.05],
      armR: [-0.55, 0, -0.05],
      foreL: [-1.0, -0.3, 0],
      foreR: [-1.0, 0.3, 0],
      torso: [-0.05 + 0.01 * b, 0, 0],
      head: [0.05, 0, 0],
    };
  }

  /**
   * Lying on the back in bed (the Sleep action): the whole body pitched flat at the hips (head toward
   * local -z, face up, feet toward +z), arms resting by the sides, a slow breath. The root drops so
   * the back rests at mattress height instead of floating at standing hip height.
   */
  function lie(p, d) {
    const b = Math.sin(p * TAU);
    return {
      hips: [-PI / 2, 0, 0],
      rootY: -(d.hipH - 0.1),
      torso: [0.01 * b + (d.lieTilt || 0), 0, 0],
      head: [0.1 - (d.lieTilt || 0) * 0.6, 0, 0],
      armL: [0.12, 0, 0.12],
      armR: [0.12, 0, -0.12],
      foreL: [-0.1, 0, 0],
      foreR: [-0.1, 0, 0],
      legL: [0, 0, 0.05],
      legR: [0, 0, -0.05],
    };
  }

  F.POSE_PARTS = { JOINTS: JOINTS, NEUTRAL: NEUTRAL, ZERO: ZERO, neutralFor: neutralFor };
  F.PoseSolve = {
    rot: rot,
    kneelHipY: kneelHipY,
    shoulderAt: shoulderAt,
    reach: reach,
    lapArm: lapArm,
    sujudBend: sujudBend,
  };
  F.POSES = {
    idle: idle,
    walk: walk,
    run: run,
    jump: jump,
    sit: sit,
    sit_doa: sitDoa,
    sit_cross: sitCross,
    eat: eat,
    wave: wave,
    talk: talk,
    carry: carry,
    lie: lie,
  };
})((window.KQ = window.KQ || {}));
