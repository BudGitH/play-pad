// Kampung Quest — poses on playground equipment, for the hero (every body) and the crowd's children: on a swing
// ("swing", its phase follows the swing), on the see-saw ("seesaw"), on the merry-go-round ("spin_sit"), down the
// slide with the arms up ("slide"), up a climbing frame ("climb"), astride a spring rider ("spring") and watching
// with a clap ("clap"). Same joint conventions as poses.js (negative x on a thigh or arm raises it forward). Loads
// before animator.js, which builds its pose table once. PLAY-033.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const TAU = Math.PI * 2;

  /** Seated on the swing, hands on the chains; the legs stretch on the way forward and fold on the way back. */
  function swing(p) {
    const out = 0.5 + 0.5 * Math.sin(p * TAU + 1.1);
    return {
      torso: [-0.12 + 0.2 * (1 - out), 0, 0],
      head: [0.05 - 0.1 * out, 0, 0],
      legL: [-1.42 - 0.12 * out, 0, 0.05],
      legR: [-1.42 - 0.12 * out, 0, -0.05],
      kneeL: [1.55 - 1.1 * out, 0, 0],
      kneeR: [1.55 - 1.1 * out, 0, 0],
      armL: [-0.95, 0, 0.42],
      armR: [-0.95, 0, -0.42],
      foreL: [-1.55, 0, 0.1],
      foreR: [-1.55, 0, -0.1],
    };
  }

  /** On the see-saw: both hands on the handle in front, the knees giving a little. */
  function seesaw(p) {
    const s = Math.sin(p * TAU);
    return {
      torso: [0.1 - 0.08 * s, 0, 0],
      head: [-0.06 + 0.06 * s, 0, 0],
      legL: [-1.32, 0, 0.26],
      legR: [-1.32, 0, -0.26],
      kneeL: [1.35 + 0.2 * s, 0, 0],
      kneeR: [1.35 + 0.2 * s, 0, 0],
      armL: [-0.72, 0, 0.06],
      armR: [-0.72, 0, -0.06],
      foreL: [-0.6, -0.1, 0],
      foreR: [-0.6, 0.1, 0],
    };
  }

  /** On the merry-go-round's ring bench, leaning back on both hands, looking about. */
  function spinSit(p) {
    const s = Math.sin(p * TAU);
    return {
      torso: [-0.14, 0, 0.05 * s],
      head: [0, 0.35 * s, 0],
      legL: [-1.4, 0, 0.1],
      legR: [-1.4, 0, -0.1],
      kneeL: [1.2 + 0.18 * s, 0, 0],
      kneeR: [1.2 - 0.18 * s, 0, 0],
      armL: [0.35, 0, 0.36],
      armR: [0.35, 0, -0.36],
      foreL: [-0.1, 0, 0],
      foreR: [-0.1, 0, 0],
    };
  }

  /** Down the slide: sitting with the legs out in front and both arms up. */
  function slide(p, d) {
    const s = Math.sin(p * TAU);
    return {
      rootY: 0.07 - d.hipH,
      torso: [-0.22, 0, 0],
      head: [0.12, 0, 0],
      legL: [-1.5, 0, 0.07],
      legR: [-1.5, 0, -0.07],
      kneeL: [0.14, 0, 0],
      kneeR: [0.14, 0, 0],
      armL: [-2.7 + 0.12 * s, 0, 0.3],
      armR: [-2.7 - 0.12 * s, 0, -0.3],
      foreL: [-0.25, 0, 0],
      foreR: [-0.25, 0, 0],
    };
  }

  /** Climbing: opposite hand and foot reach for the next rung in turn. */
  function climb(p) {
    const s = Math.sin(p * TAU);
    return {
      torso: [0.12, 0.05 * s, 0],
      head: [-0.35, 0, 0],
      legL: [-0.75 - 0.45 * s, 0, 0.12],
      legR: [-0.75 + 0.45 * s, 0, -0.12],
      kneeL: [1.05 + 0.4 * s, 0, 0],
      kneeR: [1.05 - 0.4 * s, 0, 0],
      armL: [-2.2 + 0.4 * s, 0, 0.12],
      armR: [-2.2 - 0.4 * s, 0, -0.12],
      foreL: [-0.45 - 0.2 * s, 0, 0],
      foreR: [-0.45 + 0.2 * s, 0, 0],
    };
  }

  /** Astride a spring rider: knees either side of it, hands on the handle, feet on the bar. */
  function spring(p) {
    const s = Math.sin(p * TAU);
    return {
      torso: [0.12 + 0.08 * s, 0, 0],
      head: [-0.1 - 0.05 * s, 0, 0],
      legL: [-1.18, 0, 0.34],
      legR: [-1.18, 0, -0.34],
      kneeL: [1.5, 0, -0.1],
      kneeR: [1.5, 0, 0.1],
      armL: [-0.75, 0, 0.16],
      armR: [-0.75, 0, -0.16],
      foreL: [-0.55, 0, 0],
      foreR: [-0.55, 0, 0],
    };
  }

  /** Standing and clapping for a friend. */
  function clap(p) {
    const s = 0.5 + 0.5 * Math.sin(p * TAU);
    return {
      torso: [0.03, 0, 0],
      head: [0, 0.1 * (s - 0.5), 0],
      armL: [-0.62, 0, 0.02 + 0.12 * s],
      armR: [-0.62, 0, -0.02 - 0.12 * s],
      foreL: [-1.0, -0.5 + 0.35 * s, 0],
      foreR: [-1.0, 0.5 - 0.35 * s, 0],
    };
  }

  const NEW = { swing, seesaw, spin_sit: spinSit, slide, climb, spring, clap };
  Object.assign(F.POSES, NEW);
  F.CROWD_RATES = F.CROWD_RATES || {};
  Object.assign(F.CROWD_RATES, {
    swing: 0.37,
    seesaw: 0.33,
    spin_sit: 0.2,
    slide: 0.6,
    climb: 0.9,
    spring: 1,
    clap: 1.9,
  });
})((window.KQ = window.KQ || {}));
