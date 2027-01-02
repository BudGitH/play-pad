// Kampung Quest — apply poses to a figure rig and crossfade between them.
// KQ.Figures.pose(rig, name, phase01, weight) blends the rig toward a pose (weight 1 = snap).
// KQ.Figures.Animator(rig) -> { play(name, fadeSec, rate), update(dt), setRate(r), current() }.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});

  /** Every pose name in the contract, in a sensible showcase order. */
  F.POSE_NAMES = [
    "idle",
    "walk",
    "run",
    "sit",
    "sit_doa",
    "sit_cross",
    "eat",
    "wave",
    "talk",
    "carry",
    "lie",
    "wudu_hands",
    "wudu_face",
    "wudu_feet",
    "wudu_mouth",
    "wudu_nose",
    "wudu_head",
    "wudu_ears",
    "takbir",
    "qiyam",
    "ruku",
    "itidal",
    "sujud",
    "julus",
    "salam_r",
    "salam_l",
    "doa",
  ];

  /** Loop speed (phase cycles per second) per pose. */
  const RATES = {
    idle: 0.22,
    walk: 1.7,
    run: 2.6,
    panic_idle: 2.1,
    panic_walk: 1.7,
    panic_run: 2.6,
    wave: 0.9,
    talk: 0.55,
    eat: 0.4,
    lie: 0.12,
    wudu_hands: 0.7,
    wudu_face: 0.5,
    wudu_feet: 0.6,
    wudu_mouth: 0.6,
    wudu_nose: 0.6,
    wudu_head: 0.5,
    wudu_ears: 0.5,
  };

  /**
   * Move a joint's rotation a fraction w of the way toward a target [x, y, z] (w = 1 sets it
   * outright).
   */
  function blendJoint(node, t, w) {
    const r = node.rotation;
    r.x += (t[0] - r.x) * w;
    r.y += (t[1] - r.y) * w;
    r.z += (t[2] - r.z) * w;
  }

  /**
   * Pose functions by name, built once: poses.js and prayer-poses.js load before this file, so the
   * table is complete here. A Map lookup never reaches an inherited property such as "constructor".
   */
  const POSE_MAP = new Map(
    Object.keys(F.POSES)
      .filter((k) => typeof F.POSES[k] === "function")
      .map((k) => [k, F.POSES[k]]),
  );

  const IDLE = F.POSES.idle;

  /**
   * Pose a rig.
   * @param {object} rig figure rig (group.userData.rig)
   * @param {string} name a name from POSE_NAMES (unknown names fall back to idle)
   * @param {number} phase01 loop phase 0..1
   * @param {number} [weight=1] 0..1 blend from the rig's current state toward the pose
   */
  F.pose = function (rig, name, phase01, weight) {
    const found = POSE_MAP.get(name);
    const P =
      typeof found === "function" ? found(phase01 || 0, rig.dims) : IDLE(phase01 || 0, rig.dims);
    const w = weight === undefined ? 1 : Math.max(0, Math.min(1, weight));
    const parts = F.POSE_PARTS;
    const neutral = parts.neutralFor(rig.dims);
    parts.JOINTS.forEach(function (k) {
      blendJoint(rig[k], P[k] || neutral[k] || parts.ZERO, w);
    });
    const s = rig.dims.scale;
    rig.root.position.y += ((P.rootY || 0) * s - rig.root.position.y) * w;
    rig.root.position.z += ((P.rootZ || 0) * s - rig.root.position.z) * w;
    if (F.isDaniV2(rig)) F.poseFeet(rig, name, w, P); // Dani v2 has ankles
    turnCap(rig, found, w);
    seatSkirt(rig);
  };

  /**
   * A skirt's standing bell hangs rigid from the hips, so a seated woman would sit in a drum. While her thighs are
   * level and her shins hang (a chair, a bench, a stool) the hips wear the lap sheet over the thighs that falls at the
   * knees instead; cross-legged and kneeling postures (a floor sit, the julus) keep the bell, which then rests on the floor.
   */
  function seatSkirt(rig) {
    const own = rig.hips.geometry;
    if (own !== rig.hipsStand && own !== rig.hipsSeated) {
      rig.hipsStand = own; // dressed in another look (wardrobe, ihram): its hips are the standing ones
      rig.hipsSeated = null;
      rig.shinSeated = null;
    }
    if (!rig.hipsSeated) return;
    const l = rig.legL.rotation;
    const lapped = l.x < -1.2 && Math.abs(l.z) < 0.2 && rig.kneeL.rotation.x < 1.8;
    rig.hips.geometry = lapped ? rig.hipsSeated : rig.hipsStand;
    if (!rig.shinSeated) return;
    [rig.kneeL, rig.kneeR].forEach((k, i) => {
      const g = lapped ? rig.shinSeated[i] : rig.shinStand[i];
      if (k.geometry !== g) k.geometry = g;
    });
  }

  /**
   * A peaked cap is worn peak-back, and a hat with a brim all round comes off, for the prayer postures
   * (F.capBack poses), so the forehead can reach the floor in sujud. Everything else puts it back as it was.
   * At the wheel of a car every hat comes off and tall hair is pressed down (rig.hatOff). Swapped once the blend is half
   * way (the hair under the cap stays where it is). The kit's figures have their hats in one skin (villager-rig.js).
   */
  function turnCap(rig, poseFn, w) {
    if (!rig.headSpec || rig.villager || !(rig.capPeak || rig.hatOff || rig.capTurned)) return;
    const roof = Boolean(rig.hatOff) && poseFn === F.POSES.drive;
    const bare = roof || rig.hatOff === "chair";
    const bareIn = roof ? "roof" : "chair";
    const want = bare ? bareIn : F.Hats.offIn(rig.headSpec.type, poseFn) && "prayer";
    if (want === (rig.capTurned || false) || w < 0.5) return;
    rig.capTurned = want;
    const turned = function (spec) {
      if (!want || (bare && !F.Hats.is(spec.type))) return spec;
      return bare ? F.bareHead(spec) : F.prayerHead(spec);
    };
    rig.accessory.geometry = F.headPieceGeometry(turned(rig.headSpec));
    if (F.isDaniV2(rig)) F.daniRefitHead(rig, turned(rig.wornHead || rig.headSpec), roof);
  }

  /** Drop from the figure origin up to where the seat touches its thighs in the sit / eat poses. */
  F.seatDrop = function (rig) {
    return (rig.dims.hipH - rig.dims.legD / 2) * rig.dims.scale;
  };

  /**
   * Record the rig's current joint rotations and root offsets so a new pose can fade in from them.
   */
  function snapshot(rig) {
    const snap = { rootY: rig.root.position.y, rootZ: rig.root.position.z };
    F.POSE_PARTS.JOINTS.forEach(function (k) {
      const r = rig[k].rotation;
      snap[k] = [r.x, r.y, r.z];
    });
    return snap;
  }

  /** Put a recorded snapshot back on the rig (the start of a cross-fade). */
  function applySnapshot(rig, snap) {
    F.POSE_PARTS.JOINTS.forEach(function (k) {
      rig[k].rotation.set(snap[k][0], snap[k][1], snap[k][2]);
    });
    rig.root.position.y = snap.rootY;
    rig.root.position.z = snap.rootZ;
  }

  /**
   * A neighbour blinks every 3 to 6 seconds (a random offset per figure): the eyes shut for about a
   * tenth of a second by repainting the face region, then go back to the face they had. Nobody starts a blink
   * while `rig.distant`: it sends the whole picture to the graphics card twice, for eyes too small to see.
   */
  function blink(rig, dt) {
    const spec = rig.faceSpec;
    if (!spec || (spec.proportion === "chibi" && !F.isDaniV2(rig)) || rig.blinkWait === null)
      return;
    if (rig.blinkWait === undefined) rig.blinkWait = 1 + Math.random() * 5;
    rig.blinkWait -= dt;
    if (rig.blinkWait > 0 || (rig.distant && !rig.blinkShut)) return;
    if (rig.blinkShut) {
      rig.blinkShut = false;
      if (rig.expression === "blink") F.setExpression(rig, rig.blinkBack || "happy");
      rig.blinkWait = 3 + Math.random() * 3;
      return;
    }
    rig.blinkBack = rig.expression || "happy";
    if (F.setExpression(rig, "blink")) {
      rig.blinkShut = true;
      rig.blinkWait = 0.12;
    } else rig.blinkWait = 3 + Math.random() * 3;
  }

  /** Smoothstep easing for 0..1, so pose fades start and end gently. */
  function smooth(x) {
    return x * x * (3 - 2 * x);
  }

  /** How much faster a cycle runs for this body (the block hero's short legs, block-pose.js). */
  const paceOf = (rig, name) => (rig.pace ? rig.pace(name) : 1);

  /**
   * Crossfading pose player for one rig.
   * @param {object} rig
   */
  F.Animator = function (rig) {
    let cur = { name: "idle", phase: 0, rate: RATES.idle };
    let from = null;
    let fade = 0;
    let fadeDur = 0;
    let rateScale = 1;
    return {
      /**
       * Switch to a named pose or cycle, cross-fading from the current look over fadeSec (default
       * 0.25 s); a repeat call is ignored.
       */
      play: function (name, fadeSec, rate) {
        if (name === cur.name && rate === undefined) return;
        from = snapshot(rig);
        fadeDur = fadeSec === undefined ? 0.25 : fadeSec;
        fade = 0;
        cur = {
          name: name,
          phase: name === cur.name ? cur.phase : 0,
          rate: rate || RATES[name] || 0.3,
        };
      },
      /** Put the current cycle at phase 0..1 (a pose that follows a swing, not the clock). */
      setPhase: (p) => (cur.phase = p),
      /** Scale the playback speed of the current cycle (e.g. to match walking speed). */
      setRate: function (r) {
        rateScale = r;
      },
      /**
       * Advance the cycle by dt seconds and pose the rig, blending from the snapshot while a fade
       * is running.
       */
      update: function (dt) {
        blink(rig, dt);
        cur.phase = (cur.phase + dt * cur.rate * rateScale * paceOf(rig, cur.name)) % 1;
        fade += dt;
        if (from && fade < fadeDur) {
          applySnapshot(rig, from);
          F.pose(rig, cur.name, cur.phase, smooth(fade / fadeDur));
        } else {
          from = null;
          F.pose(rig, cur.name, cur.phase, 1);
        }
        // a game-side hand / foot fitter (eating, steering, pedalling) runs on top of the pose, every frame
        if (rig.post) rig.post(dt);
      },
      /** Name of the pose or cycle being played. */
      current: function () {
        return cur.name;
      },
    };
  };
})((window.KQ = window.KQ || {}));
