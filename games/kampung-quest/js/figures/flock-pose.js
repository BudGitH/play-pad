/* ============================================================================
 * FILE: flock-pose.js
 * PURPOSE: How a rooster and a goose of the flock move (KQ.Figures.FlockPose): from where a bird runs (sim/flock-move.js)
 *          to the 16 bones of its body, frame by frame.
 * BUSINESS CONTEXT: features/kampung-quest-flock/requirements.md (AC-F14): "more fluid, so it looks a bit more real".
 * HOW IT WORKS: nothing is keyed. The steps follow the ground the bird covers, so a standing foot stays where it is: each
 *   ankle has a path (back along the ground, then lifted forward) and the leg is solved to reach it. Body, neck, tail and
 *   wings hang on damped springs that are pulled by speed, turning and braking, so every part starts and stops a little
 *   after the other; the head is turned back level, as birds do. Angles: x forward / down, y to the left, z right side down.
 * DEPENDENCIES: THREE (r147), flock-data.js at run time. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  /** 0..1 eased between two speeds. */
  const between = (v, a, b) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /**
   * The ways of a kind. step: how far a foot reaches before and behind the hip (walk, run); low: how far the body sinks;
   * sway: its roll over the standing foot; pitch: the body at a run; neck, neck2: bent forward (walk, run); beat: wing
   * beats a second; open: how far the wings open at a run.
   */
  const WAYS = {
    rooster: { step: [0.085, 0.145], low: [0.016, 0.05], sway: [0.035, 0.05], pitch: 0.3, neck: [0, 0.4], neck2: [0, 0.22], beat: 6.5, open: 0.55 },
    goose: { step: [0.07, 0.135], low: [0.014, 0.036], sway: [0.17, 0.11], pitch: 0.16, neck: [0.12, 0.72], neck2: [-0.05, 0.42], beat: 4.6, open: 0.72 },
  }; // prettier-ignore
  /** The share of a step a foot is on the ground (walk, run), and the most steps a second (pairs). */
  const DUTY = [0.62, 0.32];
  const MOST = 7;
  /** The springs: [how fast (rad/s), how damped]. Under 1 they swing past a little and come back. */
  const SPRING = {
    pitch: [11, 0.72],
    roll: [12, 0.8],
    low: [13, 0.8],
    run: [8, 1],
    neck: [9, 0.62],
    yaw: [8.5, 0.72],
    tail: [10, 0.38],
    wag: [9, 0.4],
    open: [13, 0.8],
    call: [16, 0.75],
    peck: [10, 0.9],
  };

  /** The moving state of a bird that has just come: every spring at rest. */
  function fresh(b) {
    const a = { phase: b.seed, t: b.seed * 50, beat: b.seed * 9, v: {}, x: {} };
    Object.keys(SPRING).forEach((k) => (a.v[k] = a.x[k] = 0));
    return a;
  }

  /** Let a spring go toward `to`. Small steps: a slow device must not shake it to pieces. */
  function pull(a, k, to, dt) {
    const [w, z] = SPRING[k];
    const n = Math.max(1, Math.ceil(dt * 60));
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      a.v[k] += (w * w * (to - a.x[k]) - 2 * z * w * a.v[k]) * h;
      a.x[k] += a.v[k] * h;
    }
  }

  /** How far the wings want to be open: at a run, when it brakes, when it calls; a rooster beats them in bursts. */
  function wings(b, a, W, run) {
    const burst = b.kind === "rooster" ? clamp(Math.sin(a.t * 1.7 + b.seed * 30) * 2, 0.15, 1) : 1;
    const brake = b.acc < -7 ? 0.9 : 0;
    const start = b.acc > 7 ? 0.5 : 0;
    const wild = b.up > 0 ? 1.05 : (b.mad || 0) * (0.3 + 0.35 * Math.sin(a.t * 2.3 + b.seed * 20));
    return Math.max(
      run * W.open * burst,
      brake,
      start,
      (0.3 + 0.7 * (b.mad || 0)) * a.x.call,
      wild,
    );
  }

  /** One frame of a bird's body: the step goes on with the ground it covers, and every spring is pulled to its new place. */
  function animate(b, dt) {
    const a = b.body || (b.body = fresh(b));
    const W = WAYS[b.kind];
    a.t += dt;
    pull(a, "run", between(b.v, 1.6, 4.2), dt);
    const run = clamp(a.x.run, 0, 1);
    const going = between(b.v, 0.03, 0.35);
    const duty = lerp(DUTY[0], DUTY[1], run);
    const stride = ((2 * lerp(W.step[0], W.step[1], run)) / duty) * b.size;
    const turning = Math.abs(b.turn) * 0.09; // on the spot it steps round
    a.phase = (a.phase + Math.min(MOST, (b.v + turning) / stride) * dt) % 1;
    Object.assign(a, { duty, going: Math.max(going, between(Math.abs(b.turn), 0.5, 1.5)) });
    a.step = lerp(W.step[0], W.step[1], run) * clamp(b.v / 0.5, 0.25, 1);
    pull(a, "pitch", run * W.pitch + clamp(b.acc * 0.016, -0.34, 0.2), dt);
    pull(a, "roll", clamp(-b.turn * b.v * 0.016, -0.3, 0.3), dt);
    pull(a, "low", lerp(W.low[0], W.low[1], run) + clamp(-b.acc * 0.0025, 0, 0.03), dt);
    pull(a, "neck", run + clamp(b.acc * 0.03, -0.5, 0.25), dt);
    pull(
      a,
      "yaw",
      clamp(b.look, -1.25, 1.25) * (1 - 0.35 * run) + clamp(b.turn * 0.06, -0.3, 0.3),
      dt,
    );
    pull(a, "tail", clamp(-b.acc * 0.02, -0.25, 0.3), dt);
    pull(a, "wag", clamp(-b.turn * 0.09, -0.4, 0.4), dt);
    pull(a, "call", b.call > 0 ? 1 : 0, dt);
    pull(a, "peck", b.peck > 0 && b.v < 0.1 ? 1 : 0, dt);
    pull(a, "open", wings(b, a, W, run), dt);
    a.beat = (a.beat + dt * W.beat * (0.85 + 0.3 * b.seed) * (b.up > 0 ? 1.5 : 1)) % 1000;
    b.call = Math.max(0, (b.call || 0) - dt);
    b.peck = Math.max(0, (b.peck || 0) - dt);
  }

  // ---------- bones ----------
  const M = Array.from({ length: 16 }, () => new THREE.Matrix4());
  const local = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const INDEX = {};

  /** The number of a bone by its name. */
  function bone(name) {
    if (INDEX.body === undefined) F.FlockData.bones.forEach((k, i) => (INDEX[k] = i));
    return INDEX[name];
  }

  /** Hang a bone on its parent: turned by x, y, z (in `order`), moved by `off`, scaled by k. */
  function hang(J, name, parent, turn, more) {
    const { order, off, k } = Object.assign({ order: "YXZ", off: [0, 0, 0], k: 1 }, more);
    const i = bone(name);
    const p = parent === null ? null : bone(parent);
    const o = p === null ? [0, 0, 0] : J[p];
    at.set(J[i][0] - o[0] + off[0], J[i][1] - o[1] + off[1], J[i][2] - o[2] + off[2]);
    quat.setFromEuler(euler.set(turn[0], turn[1], turn[2], order));
    local.compose(at, quat, size.set(k, k, k));
    if (p === null) M[i].copy(local);
    else M[i].multiplyMatrices(M[p], local);
  }

  /** Where an ankle is at its own phase q (0 = the foot lands): forward, up, and the pitch of the foot. */
  function ankle(a, q) {
    const s = a.step;
    if (q < a.duty) {
      const t = q / a.duty;
      const off = clamp((t - 0.72) / 0.28, 0, 1); // the heel leaves first
      return { z: lerp(s, -s, t), up: 0.018 * off * off, pitch: 0.55 * off * off };
    }
    const t = (q - a.duty) / (1 - a.duty);
    const e = t * t * (3 - 2 * t);
    const high = 0.05 + 0.055 * clamp(a.x.run, 0, 1);
    return {
      z: lerp(-s, s, e),
      up: 0.018 * (1 - t) + high * Math.sin(Math.PI * t ** 0.85),
      pitch: 0.55 * (1 - t) + 0.75 * Math.sin(Math.PI * t) * (1 - t) - 0.18 * t * t,
    };
  }

  /** One leg: hip from the body, ankle on its path, the joint between them bent backward as a bird's is. */
  function leg(J, side, a, q) {
    const [hip, knee, foot] = ["thigh", "shin", "foot"].map((k) => bone(k + side));
    const H = at
      .set(...J[hip])
      .sub(size.set(...J[0]))
      .applyMatrix4(M[0])
      .clone();
    const path = ankle(a, q);
    const go = a.going;
    const A = {
      x: J[foot][0] * (1 - 0.25 * a.x.run),
      y: J[foot][1] + path.up * go,
      z: J[foot][2] + path.z * go,
    };
    const rest = (from, to) => [J[to][2] - J[from][2], J[to][1] - J[from][1]];
    const [u, w] = [rest(hip, knee), rest(knee, foot)];
    const [l1, l2] = [Math.hypot(...u), Math.hypot(...w)];
    const d = clamp(Math.hypot(A.z - H.z, A.y - H.y), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4);
    const way = Math.atan2(A.z - H.z, H.y - A.y); // 0 = straight down, positive = forward
    const bend = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const one = way - bend;
    const K = { z: H.z + Math.sin(one) * l1, y: H.y - Math.cos(one) * l1 };
    const end = { z: H.z + Math.sin(way) * d, y: H.y - Math.cos(way) * d };
    const two = Math.atan2(end.z - K.z, K.y - end.y);
    const out = Math.atan2(A.x - H.x, Math.max(0.05, H.y - A.y));
    const set = (i, p, x) =>
      M[i].compose(p, quat.setFromEuler(euler.set(x, 0, out, "ZXY")), size.set(1, 1, 1));
    const slope = (k) => A.x * k + H.x * (1 - k);
    set(hip, H, Math.atan2(u[0], -u[1]) - one);
    set(knee, at.set(slope(0.4), K.y, K.z), Math.atan2(w[0], -w[1]) - two);
    M[foot].compose(
      at.set(A.x, end.y, end.z),
      quat.setFromEuler(euler.set(path.pitch * go, 0, 0)),
      size.set(1, 1, 1),
    );
  }

  /** The body over the legs: it sinks, rises and falls with the steps, rolls over the standing foot and leans. */
  function trunk(J, b, a, W) {
    const run = clamp(a.x.run, 0, 1);
    const mid = (a.phase - a.duty / 2) * TAU; // 0 = the left foot is under the body
    const g = a.going;
    const sway = lerp(W.sway[0], W.sway[1], run) * g * Math.cos(mid);
    const bob = g * lerp(0.007, -0.024, run) * Math.cos(mid * 2);
    const breath = (1 - g) * 0.0025 * Math.sin(a.t * 2.6);
    const turn = [
      a.x.pitch - 0.2 * a.x.call + 0.55 * a.x.peck,
      -0.09 * g * Math.sin(mid),
      a.x.roll - sway,
    ];
    hang(J, "body", null, turn, { off: [0.1 * sway, bob + breath - a.x.low - 0.03 * a.x.peck, 0] });
    return { turn, run, mid, g };
  }

  /** Neck and head: stretched out at a run, thrown up for a call, down to peck; the head itself stays level. */
  function neck(J, b, a, W, T) {
    const walk = (1 - T.run) * T.g * (b.kind === "goose" ? 0.07 : 0.16) * Math.sin(T.mid * 2 + 0.6);
    const [c, k] = [a.x.call, a.x.peck];
    const n1 = lerp(W.neck[0], W.neck[1], a.x.neck) + walk - 0.25 * c + 0.95 * k;
    const n2 = lerp(W.neck2[0], W.neck2[1], a.x.neck) + walk * 0.5 - 0.1 * c + 0.8 * k;
    const y = a.x.yaw;
    const level = -(T.turn[0] + n1 + n2) * (1 - 0.85 * k) * 0.92;
    const mad = (b.mad || 0) * Math.sin(a.t * 11 + b.seed * 40); // it throws the head about
    const idle = (1 - T.g) * 0.08 * Math.sin(a.t * 1.3 + b.seed * 7);
    hang(J, "neck", "body", [n1 + 0.12 * mad, 0.3 * y - T.turn[1], 0.2 * mad - 0.55 * T.turn[2]]);
    hang(J, "neck2", "neck", [n2, 0.3 * y, -0.25 * T.turn[2]]);
    hang(J, "head", "neck2", [level - 0.32 * c, 0.42 * y, -0.15 * T.turn[2] + idle - 0.25 * mad]);
    hang(J, "jaw", "head", [0.5 * c * (0.75 + 0.25 * Math.sin(a.t * 38)), 0, 0]);
  }

  /** Wings: folded along the sides, or open and beating, the tips a little behind the arms. */
  function wing(J, side, b, a) {
    const s = side === "L" ? 1 : -1;
    const e = clamp(a.x.open, 0, 1.1);
    const shut = 1 - Math.min(1, e);
    const up = (lag) => Math.sin(a.beat * TAU - lag);
    const arm = e * (0.14 + 0.52 * up(0)) - 0.34 * shut;
    const tip = e * (0.06 + 0.36 * up(1.1)) - 0.16 * shut;
    const fold = s * (1.42 * shut + 0.25 * e);
    const twist = e * (0.34 + 0.26 * up(1.7)); // tilted: a flat wing seen along its edge would be a line
    const k = lerp(0.98, 0.78, shut);
    hang(J, "wing" + side, "body", [twist, fold, s * arm], {
      off: [s * 0.012 * shut, 0.01 * shut, 0],
      k,
    });
    hang(J, "tip" + side, "wing" + side, [0, s * 0.1 * shut, s * tip]);
  }

  /**
   * The bones of a bird as they are now: 16 rows of 3 x 4 numbers in `out` from `from` on, in the bird's own space (its
   * feet on 0, 1 high, looking along +z).
   */
  function pose(b, out, from) {
    const a = b.body || (b.body = fresh(b));
    const J = F.FlockData[b.kind].joints;
    const W = WAYS[b.kind];
    const T = trunk(J, b, a, W);
    neck(J, b, a, W, T);
    ["L", "R"].forEach(function (side, i) {
      wing(J, side, b, a);
      leg(J, side, a, (a.phase + i * 0.5) % 1);
    });
    const wag =
      b.kind === "goose"
        ? 0.16 * Math.max(0, Math.sin(a.t * 0.9 + b.seed * 9)) * Math.sin(a.t * 17)
        : 0;
    const shake = 0.07 * T.g * Math.sin(T.mid * 2 + 1.2);
    hang(J, "tail", "body", [a.x.tail + shake - 0.12 * a.x.call, a.x.wag + wag, -0.4 * T.turn[2]]);
    M.forEach(function (m, i) {
      const e = m.multiply(local.makeTranslation(-J[i][0], -J[i][1], -J[i][2])).elements;
      for (let r = 0; r < 3; r += 1)
        for (let c = 0; c < 4; c += 1) out[from + i * 12 + r * 4 + c] = e[c * 4 + r];
    });
  }

  F.FlockPose = { animate, pose };
})((window.KQ = window.KQ || {}));
