/* ============================================================================
 * FILE: gait-folk.js
 * PURPOSE: How the kit-built people walk, run and wave: planted feet, a body that glides instead of bouncing,
 *          and a greeting hand that stays clear of a large head.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-9, AC-10): the owner found the run too
 *   bouncy and saw the waving hand go into the head.
 * HOW IT WORKS: the hips keep almost one height; each ankle follows a path (back along the ground, then lifted
 *   forward) and the hip and knee are solved to reach it, so a sole neither slides up nor sinks. Lengths come from
 *   the figure's own dims, so an elder and a small girl both step as far as their legs allow. Angles are figure
 *   x-rotations: a negative hip is forward, a positive ankle points the toes.
 * DEPENDENCIES: none. Called by poses.js for dims with `folk`. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const TAU = Math.PI * 2;
  /**
   * hold: share of the cycle a foot is down; reach: step in front and behind, height: hips over the ground and
   * lift: how high the ankle swings (shares of the leg); bob: how far the hips rise and fall (figure units).
   */
  const WALK = { hold: 0.6, front: 0.36, behind: 0.42, height: 0.965, lift: 0.13, bob: 0.0025 };
  const RUN = { hold: 0.42, front: 0.42, behind: 0.62, height: 0.9, lift: 0.46, bob: 0.0055 };
  /** Shorter steps in a long skirt or robe, so the knees stay inside the cloth; shorter still in a wide one. */
  const SKIRT = 0.5;
  /** The cloth's reach round the shins (figure units) up to which a skirt keeps that step. */
  const HEM = 0.115;
  const RUN_TIP = 0.05;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => t * t * (3 - 2 * t);

  /** How far an ankle rises when the foot tips by `pitch` over its toes (or back over its heel). */
  const onToes = (d, pitch) => (pitch > 0 ? d.toe : d.heel) * Math.abs(Math.sin(pitch));

  /** Where an ankle is at its own phase q (0 = the foot lands): forward, up, and the pitch of the sole. */
  function ankleAt(q, g, d, leg, k) {
    const front = g.front * leg * k;
    const behind = -g.behind * leg * k;
    if (q < g.hold) {
      const t = q / g.hold;
      const off = clamp((t - 0.6) / 0.4, 0, 1); // the heel leaves the ground first
      const pitch = 0.42 * off * k;
      return { z: front + (behind - front) * t, up: onToes(d, pitch), pitch };
    }
    const t = (q - g.hold) / (1 - g.hold);
    const arc = Math.sin(Math.PI * t ** 0.8);
    const pitch = 0.42 * k * (1 - t) ** 1.5 - 0.14 * k * t * t;
    return {
      z: behind + (front - behind) * ease(t),
      up: Math.max(leg * g.lift * k * arc, onToes(d, pitch)),
      pitch,
    };
  }

  /** The three joints of a leg whose ankle is at `a` under hips at height `h` tipped by `tip`. */
  function solve(d, a, h, tip) {
    const [l1, l2] = [d.thigh, d.shin - d.ankleH];
    const y = h - d.ankleH - a.up;
    const L = clamp(Math.hypot(y, a.z), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4);
    const aim = Math.atan2(-a.z, y);
    const at = Math.acos(clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1));
    const fold = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - L * L) / (2 * l1 * l2), -1, 1));
    const hip = aim - at - tip;
    return { hip, knee: fold, foot: a.pitch - (tip + hip + fold) };
  }

  /** Both legs and the hips of a gait at phase p. */
  function legs(p, d, g, tip) {
    const k = d.longSkirt ? SKIRT * Math.min(1, HEM / d.hemR) : 1;
    const leg = d.thigh + d.shin - d.ankleH;
    const h = d.hipH - leg * (1 - g.height) * k + g.bob * Math.cos((p - g.hold / 2) * TAU * 2);
    const one = (q) => solve(d, ankleAt(q - Math.floor(q), g, d, leg, k), h, tip);
    const [L, R] = [one(p), one(p + 0.5)];
    return {
      rootY: h - d.hipH,
      legL: [L.hip, 0, 0.02],
      legR: [R.hip, 0, -0.02],
      kneeL: [L.knee, 0, 0],
      kneeR: [R.knee, 0, 0],
      footL: [L.foot, 0, 0],
      footR: [R.foot, 0, 0],
    };
  }

  /** A calm walk at phase p (0 = the left foot lands). */
  F.folkWalk = function (p, d) {
    const s = Math.cos(p * TAU); // the left leg is in front at 0, so the right arm is
    const out = 0.1 + (d.armOut || 0);
    return Object.assign(legs(p, d, WALK, 0), {
      hips: [0, -0.07 * s, 0],
      armL: [0.04 + 0.36 * s, 0, out],
      armR: [0.04 - 0.36 * s, 0, -out],
      foreL: [-0.28 + 0.14 * s, 0, 0],
      foreR: [-0.28 - 0.14 * s, 0, 0],
      torso: [0.025, 0.12 * s, 0],
      head: [-0.02, -0.05 * s, 0],
    });
  };

  /** An easy run at phase p (0 = the left foot lands). */
  F.folkRun = function (p, d) {
    const s = Math.cos(p * TAU + 0.2);
    const out = 0.16 + (d.armOut || 0) * 0.8;
    return Object.assign(legs(p, d, RUN, RUN_TIP), {
      hips: [RUN_TIP, -0.09 * s, 0],
      armL: [0.2 + 0.58 * s, 0, out],
      armR: [0.2 - 0.58 * s, 0, -out],
      foreL: [-1.45 + 0.2 * s, -0.2, 0],
      foreR: [-1.45 - 0.2 * s, 0.2, 0],
      torso: [0.12, 0.17 * s, 0],
      head: [-0.12, -0.08 * s, 0],
    });
  };

  /** Saying hi: the upper arm out to the side, the forearm up beside the head and swaying, the palm to the front. */
  F.folkWave = function (p, d) {
    const s = Math.sin(p * TAU * 2);
    return {
      armR: [0, 0.4, -1.72 - 0.05 * s],
      foreR: [0, 0, -0.86 + 0.26 * s],
      handR: [0, 1.1, -0.08 + 0.12 * s],
      armL: [0.02, 0, 0.1 + (d.armOut || 0)],
      head: [-0.03, -0.08, 0.05],
      torso: [0, -0.04, 0.02],
    };
  };
})((window.KQ = window.KQ || {}));
