// Kampung Quest — hysterical: the hero runs from the roosters and geese with both arms flailing in the air (PLAY-049,
// features/kampung-quest-flock/, AC-F5). The legs are those of each body's own walk and run; only the arms, the body and
// the head are new, so the feet stay planted. The upper arms lead, the forearms and hands follow a little later, like a
// whip, and the two arms are never quite in step. Loads before animator.js, which builds its pose table once; Pudina's
// straight arms are in block-pose.js.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const TAU = Math.PI * 2;
  const wave = (p, lag, n) => Math.sin((p * (n || 1) - lag) * TAU);

  /** One arm up in the air at phase p; s = 1 left, -1 right. It is raised past the side, so that it clears a big head. */
  function arm(p, s) {
    const q = p + (s > 0 ? 0 : 0.42);
    return {
      arm: [-0.3 + 0.38 * wave(q, 0), 0, s * (2.42 + 0.27 * wave(q, 0.2))],
      fore: [-0.35 + 0.38 * wave(q, 0.16), 0, s * 0.3 * wave(q, 0.3)],
      hand: [0.45 * wave(q, 0.3), 0, s * 0.35 * wave(q, 0.38)],
    };
  }

  /** Both arms, and the body and head thrown about with them, over the legs of `P`. */
  function flail(P, p, lean) {
    const [L, R] = [arm(p, 1), arm(p, -1)];
    const out = Object.assign({}, P, { armL: L.arm, armR: R.arm, foreL: L.fore, foreR: R.fore });
    const body = P.torso || [0, 0, 0];
    return Object.assign(out, {
      handL: L.hand,
      handR: R.hand,
      torso: [body[0] * 0.5 + lean, body[1], 0.07 * wave(p, 0.1)],
      head: [-0.2 - lean + 0.06 * wave(p, 0.2, 2), 0.32 * wave(p, 0.05), 0.08 * wave(p, 0.25)],
    });
  }

  /** Running for dear life. */
  const run = (p, d) => flail(F.POSES.run(p, d), p, 0);
  /** The same at a walk. */
  const walk = (p, d) => flail(F.POSES.walk(p, d), p, -0.04);

  /** On the spot: one foot after the other, looking round for a way out. */
  function idle(p) {
    const s = wave(p, 0);
    const up = (x) => Math.max(0, x) ** 1.3;
    const P = {
      rootY: 0,
      legL: [-0.62 * up(s), 0, 0.05],
      legR: [-0.62 * up(-s), 0, -0.05],
      kneeL: [1.0 * up(s), 0, 0],
      kneeR: [1.0 * up(-s), 0, 0],
      footL: [-0.25 * up(s), 0, 0],
      footR: [-0.25 * up(-s), 0, 0],
      torso: [0, 0.14 * s, 0],
    };
    return flail(P, p, -0.05);
  }

  Object.assign(F.POSES, { panic_run: run, panic_walk: walk, panic_idle: idle });
  /** What the hero does in a panic instead of each of the three usual ways. */
  F.PANIC = { idle: "panic_idle", walk: "panic_walk", run: "panic_run" };
})((window.KQ = window.KQ || {}));
