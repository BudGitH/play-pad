/* ============================================================================
 * FILE: effects.js
 * PURPOSE: The extra effects as the game sees them (KQ.Game.Effects): are they on, how strong here and now, draw the
 *          frame, step back when the device is too slow.
 * BUSINESS CONTEXT: PLAY-047. The owner decides in data/effects-looks.js, the same for every player; there is nothing about
 *          them in the menus. In the address, ?fx=1 / ?fx=0 switches them on / off for a look at them.
 * DEPENDENCIES: sim/effects-mood.js (how strong), effects-passes.js (the drawing), world/layout*.js (the boxes of the
 *          places), world/sky.js (sunrise and sunset).
 * DEBUG: __kq.effects() tells whether they are on, the strengths in use and the size of their targets.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const DESK = () => KQ.EFFECTS_LOOKS;
  const MOOD = () => KQ.Sim.EffectsMood;
  /** The files that do the drawing, loaded late (data/files.js). */
  const CODE = ["game/effects-shaders", "game/effects-passes"];
  // TRUST_BOUNDARY: the address (?fx=) -> on or off; anything but 0 or 1 is ignored
  const ASKED = new URLSearchParams(location.search).get("fx");
  /** `tired`: switched off by the frame-rate monitor. `mood`: fixed strengths (tests). */
  const E = {
    passes: null,
    tired: false,
    mood: null,
    asked: ASKED === "1" || (ASKED === "0" ? false : undefined),
  };

  /** Can this browser draw them at all? */
  const supported = () => Boolean(S().renderer && S().renderer.capabilities.isWebGL2);

  /** Has the owner, or the address, switched them on? */
  const wanted = () => (E.asked === undefined ? DESK().enabled : E.asked);

  /** Are they drawn now? */
  function on() {
    const s = S();
    const shows = s.started && wanted() && DESK().qualities.includes(s.quality);
    return Boolean(shows && !E.tired && supported());
  }

  /** A box of the world's layout by its dotted name ("gelam.zone"), or undefined. */
  const boxOf = (name) => name.split(".").reduce((at, key) => at && at[key], KQ.WorldParts.LAYOUT);

  /** How much (0..1) the hero is in each place that has boxes. */
  function nearPlaces() {
    const { x, z } = S().player.pos;
    const near = {};
    Object.entries(DESK().places).forEach(function ([id, place]) {
      const boxes = (place.boxes || []).map(boxOf).filter(Boolean);
      if (boxes.length) near[id] = Math.max(...boxes.map((box) => MOOD().share(x, z, box)));
    });
    return near;
  }

  /** Where the hero is, as effects-mood.js wants it. */
  function where() {
    if (G.Home.state && G.Home.state.inside) return { base: "home", near: {} };
    if (G.VehicleSpots.region() === "haramain") return { base: "haramain", near: {} };
    return { base: "street", near: nearPlaces() };
  }

  /** The strengths here and now. */
  const mood = () => E.mood || MOOD().at(S().sim.clock.minute, KQ.WorldParts.Sky.sun, where());

  /**
   * Go on without the effects: the browser took the graphics memory away (they need the most of it), or they cannot be
   * drawn here.
   */
  function giveUp() {
    if (!on()) return;
    E.tired = true;
    E.passes = null; // its targets are gone, or of no use
  }

  /** Is the drawing code there? It is asked for only when the effects are on: nobody else downloads it. */
  function haveCode() {
    CODE.forEach(KQ.Files.load);
    const missing = CODE.some((name) => KQ.Files.settled(name) && !KQ.Files.has(name));
    if (missing) giveUp(); // no line: the game goes on as without effects
    return CODE.every(KQ.Files.has);
  }

  /** Draw one frame of the town, with the effects when they are on. */
  function render() {
    const s = S();
    if (!on() || !haveCode()) {
      s.renderer.render(s.scene, s.camera);
      return;
    }
    try {
      if (!E.passes) {
        E.passes = G.EffectsPasses.create(s.renderer);
        s.graceT = 2; // the first frames compile the passes: not the device's own pace
      }
      E.passes.draw(s.scene, s.camera, s.world.lights.sun, mood());
    } catch (err) {
      console.warn("[KQ] extra effects switched off:", err);
      if (E.passes) E.passes.free();
      giveUp();
      s.renderer.render(s.scene, s.camera);
    }
  }

  /** The picture quality or the monitor changed something: give their memory back when they are off. */
  function fit() {
    if (E.passes && !on()) E.passes.free();
  }

  /** The game is slow: go without the effects. Returns: were they on, so that this may be enough? */
  function stepBack() {
    if (!on()) return false;
    E.tired = true;
    S().graceT = 2;
    fit();
    G.Loop.resize();
    return true;
  }

  /** For tests: what is on, how strong, and how big. */
  function debug() {
    return {
      on: on(),
      tired: E.tired,
      supported: supported(),
      mood: mood(),
      size: E.passes ? E.passes.size() : null,
    };
  }

  G.Effects = {
    render,
    fit,
    stepBack,
    contextLost: giveUp,
    debug,
    /** The player chose a picture quality: a slow moment before that no longer counts. */
    retry: () => (E.tired = false),
    /** The pixel-ratio cap they ask for; it stays when they step back, or the slow game would get more pixels to draw. */
    sharpness: () => (E.tired || on() ? DESK().sharpness : Infinity),
    /** Tests: on or off whatever the owner's switch says, and with these strengths instead of the hour's. */
    force(value, row) {
      E.asked = value;
      E.mood = row || null;
      fit();
      G.Loop.resize();
    },
  };
})((window.KQ = window.KQ || {}));
