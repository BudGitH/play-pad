/* ============================================================================
 * FILE: shots.js
 * PURPOSE: The camera shots for wudu and prayer: a close-up that shows the action clearly (the hands at
 *          the tap, the face for qiyam), a side view for ruku and sujud, a front view for qiyam and
 *          tashahhud, and an over-the-shoulder view from behind. The child cycles through three of
 *          them with "Change view".
 * BUSINESS CONTEXT: AC-H8. Pure maths (no DOM, no THREE): given where the hero stands and faces, it
 *   returns the frame the scripted-shot API (KQ.Game.Camera.shot) eases to.
 * DEPENDENCIES: none at load; used by prayer-flow.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});

  /** The view each kind of step opens with: a side view for the bowing and low postures, a front view for standing ones. */
  const DEFAULT_VIEW = {
    takbir: "front",
    qiyam: "front",
    itidal: "front",
    qunut: "front",
    ruku: "side",
    sujud: "side",
    julus: "side",
    tasyahud_awal: "front",
    tasyahud_akhir: "front",
    salam_r: "front",
    salam_l: "front",
  };
  /** Low postures look at the hero's middle, not their head. */
  const LOW = { sujud: 0.32, julus: 0.42, tasyahud_awal: 0.45, tasyahud_akhir: 0.45, ruku: 0.55 };
  /** Bent down, the hero reaches this far ahead of where he stands (m): the middle of the picture goes with him. */
  const REACHES = { sujud: 0.4, ruku: 0.3 };
  const NAMES = {
    close: "Close-up",
    front: "Front",
    side: "Side",
    behind: "Behind",
    above: "Above",
  };

  /** Is this a wudu pose name (the wudu cards pass the pose, the prayer cards the posture type)? */
  const isWudu = (kind) => String(kind).indexOf("wudu_") === 0;

  /**
   * The views to cycle through for a kind of step, the opening one first: three, or two when the hero
   * faces a wall (`walled`: at a tap the camera cannot stand in front of the hero, so the shot is
   * framed from behind, over the shoulder, and the "behind" angle is left out).
   */
  function views(kind, walled) {
    const first = isWudu(kind) ? "close" : DEFAULT_VIEW[kind] || "front";
    const pool = isWudu(kind) ? ["close", "side", "behind"] : ["front", "side", "behind"];
    const all = [first].concat(pool.filter((v) => v !== first));
    return walled ? ["side", "close"] : all; // from the side the hands, the tap and the stream all show
  }

  /**
   * The frame for a view. `spot` = { x, y, z, heading } of the hero; `kind` the step (for the look-at
   * height). yaw is where the camera looks: behind the hero = their heading, in front = heading + PI.
   */
  function frame(view, spot, kind) {
    const lift = LOW[kind] || (isWudu(kind) ? 0.62 : 0.68);
    const h = spot.heading;
    const on = REACHES[kind] || 0;
    const target = { x: spot.x + Math.sin(h) * on, y: spot.y, z: spot.z + Math.cos(h) * on };
    const base = { target, lift, rate: 2.8 };
    // the close-up keeps the head to the waist in shot: at 1.35 m it filled the phone with the face (Camera.shot clamps to 2.2 m too)
    if (view === "close")
      return Object.assign(base, { yaw: h + Math.PI - 0.4, pitch: 0.1, dist: 2.2 });
    if (view === "side")
      return Object.assign(base, { yaw: h + Math.PI / 2, pitch: 0.07, dist: 2.5 });
    if (view === "behind") return Object.assign(base, { yaw: h + 0.5, pitch: 0.2, dist: 2.6 });
    // over the heads of a full row, when nothing lower sees the hero
    if (view === "above")
      return Object.assign(base, { yaw: h + Math.PI - 0.5, pitch: 0.85, dist: 2.9 });
    return Object.assign(base, { yaw: h + Math.PI - 0.15, pitch: 0.08, dist: 2.2 });
  }

  G.Shots = { views, frame, NAMES, DEFAULT_VIEW };
})((window.KQ = window.KQ || {}));
