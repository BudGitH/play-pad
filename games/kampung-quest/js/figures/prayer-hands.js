/* ============================================================================
 * FILE: prayer-hands.js
 * PURPOSE: The hands in the prayer: which way the palms face in each posture, and the turns of the arms that
 *          bring them to rest on the chest, the knees or the thighs of the body as it is drawn.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-13).
 * HOW IT WORKS: the palms are turned in the figure's own space, whatever the arms had to do; the arms are solved
 *   once per look (damped least squares over shoulder, elbow and forearm). Shared by everyone on the villager kit
 *   (villager-rig.js) and Dani (dani-hands.js): both have their T-pose hands palm down.
 * DEPENDENCIES: THREE (r147). Loaded before villager-rig.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const X_AXIS = new THREE.Vector3(1, 0, 0);
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const Z_AXIS = new THREE.Vector3(0, 0, 1);
  const v = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  /** The turn that takes a T-pose arm down to its rest, a little out from the body (rad). */
  const restTurn = (side) => (side === "L" ? -1 : 1) * (Math.PI / 2 - 0.1);

  /** Measure a figure at its own size: someone who is just appearing is drawn at (almost) none. */
  function fullSize(rig, work) {
    const { scale } = rig.group;
    const now = scale.clone();
    if (now.x > 0.99) return work();
    scale.setScalar(1);
    rig.group.updateMatrixWorld(true);
    const out = work();
    scale.copy(now);
    rig.group.updateMatrixWorld(true);
    return out;
  }

  /**
   * Strike poses to measure them, then put the figure back as it stood: a pose that is being blended in must
   * start from where the body is, not from the pose that was measured.
   */
  function aside(rig, work) {
    const joints = F.POSE_PARTS.JOINTS.concat(["footL", "footR"]).map((k) => rig[k]);
    const was = joints.map((o) => o && o.quaternion.clone());
    const root = rig.root.position.clone();
    const out = fullSize(rig, work);
    joints.forEach((o, i) => o && o.quaternion.copy(was[i]));
    rig.root.position.copy(root);
    return out;
  }

  /**
   * How a hand lies, as turns of the T-pose hand (palm down, fingers out to the side; left hand, the right one
   * mirrors it): `roll` about the fingers, then `yaw` about the upright, then `pitch` tips the fingers down.
   * Qiyam: across the body, palm to the chest. Ruku: over the knees, fingers down. Sujud: flat on the mat, fingers
   * forward. Julus and salam: flat on the thighs, which slope down a little. Doa: tilted
   * back so the palms look up at the face, their little fingers together like a cup.
   */
  const AHEAD = -Math.PI / 2;
  const ON_THIGH = { roll: 0, yaw: AHEAD, pitch: 0.32 };
  const CUPPED = { roll: Math.PI + 0.3, yaw: AHEAD, pitch: -0.78 };
  const PALMS = {
    qiyam: { roll: AHEAD, yaw: -Math.PI, pitch: 0 },
    ruku: { roll: 0, yaw: AHEAD, pitch: 1.35 },
    sujud: { roll: 0, yaw: AHEAD, pitch: 0 },
    julus: ON_THIGH,
    salam_r: ON_THIGH,
    salam_l: ON_THIGH,
    doa: CUPPED,
    sit_doa: CUPPED,
    dua_stand: CUPPED,
  };
  const ARM_CHAIN = ["root", "hips", "torso", "arm", "fore"];
  const [turn, up, flat] = [0, 1, 2].map(() => new THREE.Quaternion());

  /** Turn both wrists so the palms face down onto the mat or the thighs, whatever the arms had to do. */
  function setPalms(rig, name, w) {
    const P = PALMS[name];
    if (!P) return;
    [
      ["L", 1],
      ["R", -1],
    ].forEach(function ([s, side]) {
      up.identity();
      ARM_CHAIN.forEach((k) => up.multiply(rig[/^(arm|fore)$/.test(k) ? k + s : k].quaternion));
      flat.setFromAxisAngle(X_AXIS, P.pitch);
      flat.multiply(turn.setFromAxisAngle(Y_AXIS, side * P.yaw));
      flat.multiply(turn.setFromAxisAngle(X_AXIS, P.roll));
      flat.multiply(turn.setFromAxisAngle(Z_AXIS, -restTurn(s)));
      rig["hand" + s].quaternion.slerp(up.invert().multiply(flat), w);
    });
  }

  /** The postures in which the hands rest on the figure itself, and the one each is fitted in. */
  const RESTS = {
    qiyam: "qiyam",
    julus: "julus",
    salam_r: "julus",
    salam_l: "julus",
    ruku: "ruku",
  };
  ["doa", "sit_doa", "dua_stand"].forEach((k) => (RESTS[k] = k));
  /** The hands lie this far (m) off the cloth: they touch it, and the cloth may breathe. */
  const TOUCH = 0.004;
  /** A hand from wrist to fingertips (m), and how steeply it lies on the thigh. */
  const HAND_LONG = 0.13;
  const SLOPE = Math.tan(ON_THIGH.pitch);

  /** The highest (axis 1) or foremost (axis 2) drawn point of some bones near a spot (m). */
  function surface(points, bones, axis, near) {
    let most = -Infinity;
    bones.forEach((b) =>
      points[b].forEach(function (q) {
        if (near(q) && q[axis] > most) most = q[axis];
      }),
    );
    return most;
  }

  /** Where the left hand is, with some turns added to the arm: its middle x, its lowest y, its rearmost z (m). */
  function handAt(rig, name, base, fit) {
    rig.armL.rotation.copy(base.arm);
    rig.foreL.rotation.copy(base.fore);
    rig.armL.rotation.x += fit[0];
    rig.foreL.rotation.x += fit[1];
    rig.foreL.rotation.y += fit[2];
    setPalms(rig, name, 1);
    rig.armL.updateMatrixWorld(true);
    const pos = rig.handL.geometry.attributes.position;
    m4.copy(rig.group.matrixWorld).invert().multiply(rig.handL.matrixWorld);
    const out = [0, Infinity, Infinity];
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m4);
      out[0] += v.x / pos.count;
      out[1] = Math.min(out[1], v.y);
      out[2] = Math.min(out[2], v.z);
    }
    return out;
  }

  /** Doa: the hands side by side in front of the chest: [x as a share of the shoulder's, below it, off the chest]. */
  const CUP = [0.25, 0.17, 0.07];
  /** Where the hands are held in doa (as handAt). */
  function cupSpot(rig, points, J) {
    const chest = rig.group.worldToLocal(rig.armL.getWorldPosition(new THREE.Vector3()));
    const y = chest.y - CUP[1];
    const near = (q) => Math.abs(q[0]) < 0.1 && Math.abs(q[1] - y) < 0.06;
    const front = surface(points, ["hips", "torso"], 2, near);
    const off = Number.isFinite(front) ? front : chest.z + 0.1;
    return [J.armL[0] * CUP[0], y, off + CUP[2]];
  }

  /** Ruku: the palms on the kneecaps, the fingers below them. */
  function kneeSpot(rig, points, round) {
    const knee = rig.group.worldToLocal(rig.kneeL.getWorldPosition(new THREE.Vector3()));
    const frontOf = (low, high) =>
      surface(points, ["hips", "torso", "legL", "kneeL"], 2, function (q) {
        const up = q[1] - knee.y;
        return Math.abs(q[0] - knee.x) < 0.07 && up > low && up < high;
      });
    const front = frontOf(-0.08, 0.08);
    // a round thigh or an apron over the knee: the forearm goes round it, so the hand comes forward a little
    const over = Math.min(frontOf(0.08, 0.16) - 0.045, front + round);
    const z = Number.isFinite(front) ? Math.max(front, over) : knee.z + 0.08;
    return [knee.x, knee.y - 0.05, z - 0.006]; // the thumb and the heel of the hand reach round the knee
  }

  /** Where the hand should rest (as handAt), read off the drawn body. */
  function restSpot(rig, name, now, body) {
    const { J } = body;
    const points = body.points ? body.points(rig) : rig.drawnPoints();
    if (PALMS[name] === CUPPED) return cupSpot(rig, points, J);
    if (name === "ruku") return kneeSpot(rig, points, body.round);
    const [x, y] = now;
    if (name === "qiyam") {
      const near = (q) => Math.abs(q[0]) < 0.1 && q[1] > y - 0.02 && q[1] < y + 0.1;
      const front = surface(points, ["hips", "torso"], 2, near);
      return [x, y, Number.isFinite(front) ? front + TOUCH : now[2]];
    }
    const side = 0.3 * J.legL[0] + 0.7 * J.armL[0]; // the outer half: the forearm clears the waist
    const beside = (q) => Math.abs(q[0] - side) < 0.05;
    const hip = rig.group.worldToLocal(rig.legL.getWorldPosition(new THREE.Vector3()));
    // on the thigh, past the belly
    const belly = surface(points, ["hips", "torso"], 2, (q) => beside(q) && q[1] > hip.y + 0.08);
    const low = (q) => beside(q) && q[1] < hip.y + 0.06;
    const knee = surface(points, ["hips", "legL", "kneeL"], 2, low);
    // the wrist on the thigh, before the belly; the fingers end at the knee unless a big belly pushes them on
    const thigh = hip.z + 0.4 * (J.legL[1] - J.kneeL[1]);
    const z = Math.max(Math.min(Math.max(thigh, belly - 0.02), knee - 0.1), belly - 0.055);
    // the palm slopes to the fingertips: the lowest it can lie without a corner of the lap coming through
    const tip = z + HAND_LONG;
    const lap = ["hips", "legL", "kneeL"].flatMap((b) => points[b]);
    const top = lap
      .filter((q) => low(q) && q[1] > hip.y - 0.12 && q[2] > z && q[2] < tip)
      .reduce((most, q) => Math.max(most, q[1] - (tip - q[2]) * SLOPE), -Infinity);
    return [side, Number.isFinite(top) ? top + TOUCH : y, z];
  }

  /** Solve three equations by Cramer's rule: the columns a, b, c and the right-hand side r. */
  function solve3(a, b, c, r) {
    const det = (p, q, s) =>
      p[0] * (q[1] * s[2] - q[2] * s[1]) -
      q[0] * (p[1] * s[2] - p[2] * s[1]) +
      s[0] * (p[1] * q[2] - p[2] * q[1]);
    const d = det(a, b, c);
    return [det(r, b, c) / d, det(a, r, c) / d, det(a, b, r) / d];
  }

  /** One damped least squares step of the arm towards a spot, from a fit; `off` = what is missing. */
  function reachStep(rig, name, base, fit, at, off) {
    const h = 0.02;
    const J = [0, 1, 2].map(function (k) {
      const more = fit.map((f, e) => (e === k ? f + h : f));
      return handAt(rig, name, base, more).map((c, e) => (c - at[e]) / h);
    });
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const N = J.map((p, r) => J.map((q, c) => dot(p, q) + (r === c ? 0.0015 : 0)));
    const right = J.map((p) => dot(p, off));
    return solve3(N[0], N[1], N[2], right);
  }

  /** The turns of shoulder, elbow and forearm that bring the hand nearest to a spot, and how far it still is (m). */
  function reachFrom(rig, name, base, to, start) {
    let best = { fit: start, miss: Infinity };
    let fit = start;
    for (let i = 0; i < 14; i += 1) {
      const at = handAt(rig, name, base, fit);
      const off = to.map((c, e) => c - at[e]);
      const miss = Math.hypot(...off);
      if (miss < best.miss) best = { fit, miss };
      if (miss < 0.002) break;
      const step = reachStep(rig, name, base, fit, at, off);
      fit = fit.map(function (f, k) {
        const t = Math.max(-0.35, Math.min(0.35, step[k]));
        return Math.max(-1.3, Math.min(1.3, f + t));
      });
    }
    return best;
  }

  /** As reachFrom, from the pose as it is and, when that falls short, from a bent and from a straighter arm. */
  function reachSpot(rig, name, base, to) {
    let best = { fit: [0, 0, 0], miss: Infinity };
    [
      [0, 0, 0],
      [0.5, -0.8, 0],
      [-0.5, 0.6, 0],
    ].forEach(function (start) {
      if (best.miss < 0.01) return;
      const got = reachFrom(rig, name, base, to, start);
      if (got.miss < best.miss) best = got;
    });
    return best.fit;
  }

  /**
   * Once per look, before the pose: how much the arms turn so both hands rest on the thighs, the knees or the
   * chest as they are drawn.
   * @param {object} rig the figure
   * @param {string} name the pose about to be struck (nothing happens when its hands do not rest on the body)
   * @param {number} phase its phase
   * @param {object} body { J: the model's joints in metres, pose(rig, name, phase): strikes the plain posture,
   *   round: how far (m) the hand may come off the knee so the forearm clears a round thigh, rests: the fits,
   *   kept here } of the look the figure wears
   */
  function fit(rig, name, phase, body) {
    const as = RESTS[name];
    if (!as) return;
    body.rests = body.rests || {};
    if (!body.rests[as]) body.rests[as] = aside(rig, () => measureRest(rig, as, phase, body));
  }

  /** The turns of the arms for fit(), from the pose as it is drawn. */
  function measureRest(rig, name, phase, body) {
    body.pose(rig, name, phase);
    const base = { arm: rig.armL.rotation.clone(), fore: rig.foreL.rotation.clone() };
    rig.group.updateMatrixWorld(true);
    const to = restSpot(rig, name, handAt(rig, name, base, [0, 0, 0]), body);
    return reachSpot(rig, name, base, to);
  }

  /** After the pose: bring the arms and the palms to where fit() found them, by a share w. */
  function rest(rig, name, w, body) {
    if (RESTS[name]) turnArms(rig, body.rests[RESTS[name]], w);
    setPalms(rig, name, w);
  }

  /** Turn both arms by a fit. */
  function turnArms(rig, fit, w) {
    ["L", "R"].forEach(function (s) {
      rig["arm" + s].rotation.x += fit[0] * w;
      rig["fore" + s].rotation.x += fit[1] * w;
      rig["fore" + s].rotation.y += (s === "L" ? fit[2] : -fit[2]) * w;
    });
  }

  F.PrayerHands = { palms: setPalms, fit, rest, fullSize, aside };
})((window.KQ = window.KQ || {}));
