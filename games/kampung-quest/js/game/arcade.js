/* ============================================================================
 * FILE: arcade.js
 * PURPOSE: The machines of the arcade at Downtown East (G.Arcade): hoops (throw when the pointer is in the green part),
 *          the dance floor (copy the arrows, one more each round) and the claw (stop over a toy and take it). Free, short,
 *          and every game ends with a kind word. Also the red flag of the hedge maze, which one touches at its end.
 * BUSINESS CONTEXT: PLAY-036 ("the idea here is fun").
 * DEPENDENCIES: game-panel.js, player.js, camera.js, audio.js, mission-flow.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;
  const S = () => G.S;
  const Panel = () => G.GamePanel;
  /** Where the hero stands at each machine and which way it is (the machines face west). */
  const PLACE = {
    hoops: { x: 711.9, z: -124.2 },
    dance: { x: 712.6, z: -128.4 },
    claw: { x: 713.4, z: -133 },
  };
  const TOYS = ["a little star", "a blue whale", "a sleepy cat", "a yellow duck", "a green turtle"];
  const ARROWS = ["⬅", "⬆", "⬇", "➡"];
  const NAMES = ["left", "up", "down", "right"];
  let R = null;

  const sound = (id) => G.Audio.play(id);
  const act = (pose) => G.Player.lock(S().player, null, pose);
  /** The pointer goes to and fro over the bar, `time` seconds each way. */
  const swing = (t, time) => 0.5 - 0.5 * Math.cos((t / time) * PI);

  /** The end of a game: a word, again or done. */
  function finish(text) {
    R.phase = "end";
    Panel().meter(null);
    Panel().hint(text);
    sound("good");
    act("hop");
    G.Expr.flash("laugh", 2);
    G.MissionFlow.notify({ type: "take", target: "arcade_" + R.id });
    const { id } = R;
    Panel().buttons([
      { word: "Again", line: "Play again", fn: () => begin(id) },
      { word: "Done", line: "Leave the machine", fn: close, cls: "lit" },
    ]);
  }

  // ------------------------------------------------------------------------------------- hoops
  const hoops = {
    title: "Hoops",
    start() {
      Object.assign(R, { balls: 5, in: 0, wait: 0 });
      this.next("Tap when the pointer is in the green part!");
    },
    next(text) {
      const from = 0.2 + Math.random() * 0.45;
      Object.assign(R, { phase: "aim", zone: [from, from + 0.2] });
      Panel().score([{ text: "🏀 " + R.balls }, { text: "★ " + R.in, on: true }]);
      Panel().hint(text);
      Panel().buttons([{ word: "Throw!", line: "Throw the ball", fn: () => this.press() }]);
      act("idle");
    },
    press() {
      if (R.phase !== "aim") return;
      const at = swing(R.t, 1.1);
      const good = at > R.zone[0] && at < R.zone[1];
      Object.assign(R, { phase: "fly", wait: 0.9, balls: R.balls - 1, in: R.in + (good ? 1 : 0) });
      R.word = good ? "Swish! In it goes!" : "Off the ring! Almost.";
      act("wave");
      sound("jump");
    },
    step(dt) {
      if (R.phase === "aim") return Panel().meter(swing(R.t, 1.1), R.zone);
      if (R.phase !== "fly" || (R.wait -= dt) > 0) return undefined;
      sound(R.word[0] === "S" ? "ding" : "step");
      if (R.balls) return this.next(R.word);
      return finish(R.in + " of 5 went in. " + (R.in > 2 ? "What an aim!" : "Good throwing!"));
    },
  };

  // ------------------------------------------------------------------------------------- the dance floor
  const dance = {
    title: "Dance floor",
    start() {
      R.line = [];
      this.grow("Watch the arrows, then dance them!");
    },
    grow(text) {
      R.line.push(Math.floor(Math.random() * 4));
      if (R.line.length < 2) R.line.push(Math.floor(Math.random() * 4));
      Object.assign(R, { phase: "show", i: -1, wait: 1 });
      Panel().score([{ text: "♪ " + (R.line.length - 2), on: true }]);
      Panel().hint(text);
      this.tiles(-1, true);
    },
    tiles(lit, off) {
      const one = (a, i) => ({ word: a, line: NAMES[i], off: off && i !== lit, cls: "tile" + (i === lit ? " lit" : ""), fn: () => this.press(i) }); // prettier-ignore
      Panel().buttons(ARROWS.map(one));
    },
    press(i) {
      if (R.phase !== "copy") return undefined;
      const right = R.line[R.i] === i;
      act("hop");
      sound(right ? "ding" : "step");
      if (!right) return finish("You danced " + (R.line.length - 2) + " rounds! Lovely moves.");
      R.i += 1;
      if (R.i < R.line.length) return undefined;
      if (R.line.length >= 7) return finish("Five rounds! You are a dance star!");
      return this.grow("Yes! One more arrow. Watch!");
    },
    step(dt) {
      if (R.phase !== "show" || (R.wait -= dt) > 0) return;
      R.dark = !R.dark;
      if (R.dark) {
        R.wait = 0.18;
        this.tiles(-1, true);
        return;
      }
      R.i += 1;
      R.wait = 0.55;
      if (R.i < R.line.length) {
        this.tiles(R.line[R.i], true);
        sound("step");
        return;
      }
      Object.assign(R, { phase: "copy", i: 0 });
      Panel().hint("Your turn! Dance " + R.line.length + " arrows.");
      this.tiles(-1, false);
    },
  };

  // ------------------------------------------------------------------------------------- the claw
  const claw = {
    title: "Claw machine",
    start() {
      Object.assign(R, { tries: 3 });
      this.next("Stop the claw over the toy!");
    },
    next(text) {
      const from = 0.15 + Math.random() * 0.55;
      Object.assign(R, { phase: "aim", zone: [from, from + 0.17] });
      Panel().score([{ text: "Tries " + R.tries, on: true }]);
      Panel().hint(text);
      Panel().buttons([{ word: "Grab!", line: "Let the claw down", fn: () => this.press() }]);
    },
    press() {
      if (R.phase !== "aim") return;
      const at = swing(R.t, 1.6);
      Object.assign(R, { phase: "down", wait: 1.2, got: at > R.zone[0] && at < R.zone[1] });
      R.tries -= 1;
      sound("step");
      Panel().hint("Down it goes...");
    },
    step(dt) {
      if (R.phase === "aim") return Panel().meter(swing(R.t, 1.6), R.zone);
      if (R.phase !== "down" || (R.wait -= dt) > 0) return undefined;
      const toy = TOYS[Math.floor(Math.random() * TOYS.length)];
      if (R.got) return finish("You got " + toy + "! It waves and goes back to its friends.");
      if (R.tries) return this.next("It slipped out. Try again!");
      return finish("The toys were slippery today. The claw says: come back soon!");
    },
  };

  const GAMES = { hoops, dance, claw };

  /** Start the game of a machine (again). */
  function begin(id) {
    R = { id, t: 0, phase: "aim" };
    Panel().meter(null);
    act("idle");
    GAMES[id].start();
  }

  /** Step up to a machine. */
  function open(id) {
    const P = S().player;
    const at = PLACE[id];
    if (R || P.locked || !at) return;
    G.Player.place(P, at.x, at.z, PI / 2, S().world.heightAt);
    Panel().open({ title: GAMES[id].title, onLeave: close });
    G.Camera.shot({ target: { x: at.x + 0.6, y: 0.4, z: at.z }, yaw: PI / 2 + 0.5, pitch: 0.16, dist: 4.6, lift: 1, rate: 4, follow: true }); // prettier-ignore
    begin(id);
  }

  /** Leave, at any time. */
  function close() {
    if (!R) return;
    R = null;
    Panel().close();
    G.Player.release(S().player);
    G.Camera.clearShot();
  }

  /** The flag at the end of the maze. */
  function flag() {
    sound("good");
    G.Expr.flash("laugh", 2);
    G.Party.pop("You found the flag!");
    G.UI.toast("You found the way through the maze! Now find the way out.", "good", 3600);
    G.MissionFlow.notify({ type: "take", target: "maze_flag" });
  }

  /** Every frame. */
  function update(dt) {
    if (!R) return;
    R.t += dt;
    GAMES[R.id].step(dt);
  }

  const debug = () => (R ? Object.assign({ on: true, at: swing(R.t, R.id === "claw" ? 1.6 : 1.1) }, R) : { on: false }); // prettier-ignore
  G.Arcade = { open, close, update, flag, debug, busy: () => R !== null };
})((window.KQ = window.KQ || {}));
