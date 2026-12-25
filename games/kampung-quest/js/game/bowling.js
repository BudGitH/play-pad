/* ============================================================================
 * FILE: bowling.js
 * PURPOSE: A game of bowling on the hero's lane at Downtown East (G.Bowling): the ball slides from side to side at the
 *          line, a tap lets it go, the pins tumble. Three turns of two balls; a strike gets a cheer. It costs nothing.
 * BUSINESS CONTEXT: PLAY-036 ("the idea here is fun").
 * DEPENDENCIES: KQ.Sim.Bowling (what falls), pasir-east.js (`P.PasirEast.game`: the pins and the ball as meshes, the
 *   lane), game-panel.js, player.js, camera.js, audio.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;
  const S = () => G.S;
  const Rules = () => KQ.Sim.Bowling;
  const lane = () => KQ.WorldParts.PasirEast.game;
  /** How far the ball slides to each side (m), how long one swing takes (s), how fast it rolls (m/s). */
  const WIDE = 0.4;
  const SWING = 2.6;
  const SPEED = 6.5;
  let R = null;

  /** The words and the score for the state now. */
  function show(text) {
    const { g } = R;
    G.GamePanel.score(
      [0, 1, 2].map((i) => ({ text: i < g.turn ? "●" : "○", on: i === g.turn && !g.done })).concat({ text: String(g.total), on: true }),
    );
    G.GamePanel.hint(text);
  } // prettier-ignore

  /** A fresh ball at the line: it slides, waiting for the tap. */
  function aim(text) {
    Object.assign(R, { phase: "aim", t: R.t || 0, fallen: [] });
    lane().show(R.g.standing);
    G.Player.lock(S().player, null, "idle");
    show(text);
    G.GamePanel.buttons([{ word: "Roll!", line: "Let the ball go", fn: letGo }]);
  }

  /** Let it go. */
  function letGo() {
    if (!R || R.phase !== "aim" || S().paused) return;
    R.at = Math.sin((R.t / SWING) * 2 * PI) * WIDE;
    R.phase = "roll";
    R.d = 0;
    G.Player.lock(S().player, null, "push");
    G.Audio.play("whee");
    G.GamePanel.buttons([{ word: "Roll!", off: true }]);
  }

  /** What to say after a ball. */
  function verdict(res) {
    if (res.strike) return "STRIKE! All ten at once!";
    if (res.spare) return "Spare! Every pin is down.";
    if (res.count === 0) return "So close! Try when the ball is in the middle.";
    return res.count + (res.count === 1 ? " pin down." : " pins down!") + (res.fresh ? "" : " One more ball."); // prettier-ignore
  }

  /** The ball has reached the pins: work out what falls. */
  function hit() {
    R.res = Rules().play(R.g, R.at);
    Object.assign(R, { phase: "fall", t0: 0, fallen: R.res.fallen });
    G.Audio.play(R.res.count ? "jump" : "step");
    if (R.res.strike || R.res.spare) {
      G.Audio.play("good");
      G.Expr.flash("laugh", 2);
      G.Player.lock(S().player, null, "hop");
    }
    show(verdict(R.res));
  }

  /** After the pins have fallen: the next ball, or the end of the game. */
  function next() {
    if (!R.res.done) return aim(R.res.fresh ? "New pins. Tap when the ball is in the middle!" : verdict(R.res)); // prettier-ignore
    R.phase = "end";
    lane().show(R.g.standing);
    show(R.g.total + " pins in three turns. Well played!");
    G.MissionFlow.notify({ type: "take", target: "bowling" });
    G.GamePanel.buttons([
      { word: "Again", line: "Play again", fn: start },
      { word: "Done", line: "Leave the lane", fn: close, cls: "lit" },
    ]);
    return undefined;
  }

  /** Start (or start again). */
  function start() {
    R = { g: Rules().create(), phase: "aim", t: 0 };
    aim("Tap when the ball is in the middle!");
  }

  /** Step up to the lane. */
  function open() {
    const P = S().player;
    if (R || P.locked) return;
    if (!lane()) return void G.UI.toast("The lanes open in a moment.", "hint", 2500); // still being built (stream.js)
    const at = lane().at;
    G.Player.place(P, at.x - 0.55, -126.3, PI, S().world.heightAt);
    G.GamePanel.open({ title: "Bowling", onLeave: close });
    G.Camera.shot({ target: { x: at.x, y: 0.5, z: -128.2 }, yaw: PI, pitch: 0.3, dist: 5.2, lift: 0.9, rate: 4, follow: true }); // prettier-ignore
    start();
  }

  /** Leave the lane, at any time. */
  function close() {
    if (!R) return;
    R = null;
    lane().rest();
    G.GamePanel.close();
    G.Player.release(S().player);
    G.Camera.clearShot();
    G.Camera.snapBehind(S().player.heading);
  }

  const STEP = {
    aim(dt) {
      R.t += dt;
      const x = Math.sin((R.t / SWING) * 2 * PI) * WIDE;
      lane().ball(x, 0, 0);
      G.GamePanel.meter(0.5 + x / WIDE / 2.1, [0.4, 0.6]);
    },
    roll(dt) {
      R.d += SPEED * dt;
      lane().ball(R.at, R.d, R.d / 0.11);
      if (R.d >= lane().reach) hit();
    },
    fall(dt) {
      R.t0 += dt;
      R.d += SPEED * dt * 0.8;
      lane().ball(R.at, R.d, R.d / 0.11);
      lane().tumble(R.fallen, R.t0);
      if (R.t0 > 1.9) next();
    },
    end() {},
  };

  /** Every frame. */
  function update(dt) {
    if (R) STEP[R.phase](dt);
  }

  /** The state for the hooks and tests. */
  const debug = () => ({ on: R !== null, phase: R ? R.phase : "idle", total: R ? R.g.total : 0, turn: R ? R.g.turn : 0 }); // prettier-ignore

  G.Bowling = { open, close, update, letGo, debug, busy: () => R !== null };
})((window.KQ = window.KQ || {}));
