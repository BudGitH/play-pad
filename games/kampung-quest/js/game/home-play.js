/* ============================================================================
 * FILE: home-play.js
 * PURPOSE: The small things to do at home (G.HomePlay): water the plant, feed the fish, wash and hang the laundry, fan and
 *          lights, a drink from the fridge, the toy train, a drawing for the fridge, the shelf with the keepsakes.
 * BUSINESS CONTEXT: PLAY-037 H3, H4 ("definitely being able to interact ... make it more like a home"). Nothing costs coins
 *   or gives any, nothing can go wrong, and a prayer that is due comes first.
 * DEPENDENCIES: sim/home-state.js (what stays), world/home-things.js (what is seen), home-draw.js, centre-actions.js (words).
 * HOW TO TEST: tests/kampung-quest-home-play.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const state = () => S().sim.home;
  const today = () => S().sim.clock.day;
  /** Seconds each thing lasts. */
  const LAST = { food: 7, wash: 7, hang: 3.2, train: 14 };
  const FAN_SPEED = 9;
  const TRAIN_SPEED = 1.1;
  const H = { home: null, things: null, t: 0, food: 0, wash: 0, hang: 0, train: 0, spin: 0, a: 0, b: 0, c: 0, size: 1 }; // prettier-ignore

  /** [id, spot of home-things.js, how near] of every thing to do; the lamps share the fan's switches (`install`). */
  const ASKS = [
    ["home_plant", "plant", 1.2],
    ["home_fish", "fish", 1.1],
    ["home_rack", "rack", 1.1],
    ["home_laundry", "washer", 1.0],
    ["home_drink", "fridge", 0.9],
    ["home_draw", "draw", 0.75],
    ["home_shelf", "shelf", 1.0],
    ["home_train", "train", 1.0],
    ["home_fan", "lights", 0.8],
  ];

  /** Join the flat's actions to its interactables, once a home; and show what the state says, on every visit. */
  function install(home) {
    if (H.home !== home) {
      H.home = home;
      H.things = KQ.WorldParts.HomeThings.create(home);
      const { spots } = H.things;
      const { x, z } = home.origin;
      const at = ([ax, az]) => new THREE.Vector3(ax + x, 0, az + z);
      ASKS.forEach(([id, spot, range]) =>
        home.inside.push({ id, poi: "home", pos: at(spots[spot].ask), label: id, range }),
      );
      const lamps = { id: "home_lamps", poi: "home", pos: at(spots.lights.ask), label: "Lights", range: 0.8, beside: "home_fan" }; // prettier-ignore
      home.inside.push(lamps);
    }
    Object.assign(H, { food: 0, wash: 0, hang: 0, train: 0 });
    show();
  }

  /** Put everything where the saved state has it. */
  function show() {
    const s = state().get();
    H.size = KQ.Sim.HomeState.plantSize(s.grown);
    H.things.grow(H.size);
    H.things.hang(state().wash() === "hung" ? 1 : 0);
    H.things.drum(0, false);
    H.things.train(H.c);
    H.things.art(G.HomeDraw.canvasOf(s.art));
    S().world.setLamps(s.lamps);
    fillShelf();
  }

  /* ------------------------------------------------------------------------------- the shelf ------------------------------------------------------------------------------- */

  /** What the hero has bought here, in the order of the shops. */
  const mine = () => KQ.Sim.Goods.keepsakes(KQ.region).filter((g) => S().sim.keepsakes.has(g.id));

  /** A keepsake's picture without its plate, as an image that loads (drawn by us in goods-art.js, no outside data). */
  function imageOf(id) {
    const svg = G.Pictures.dish(id, 96);
    svg.querySelectorAll('circle[cx="20"][cy="20"]').forEach((c, i) => i < 2 && c.remove());
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svg.setAttribute("width", "96");
    svg.setAttribute("height", "96");
    const text = new XMLSerializer().serializeToString(svg);
    return new Promise(function (done) {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
    });
  }

  /** Stand the keepsakes on the shelf (the twelve newest shops' when there are more). */
  function fillShelf() {
    const { things } = H;
    H.shown = 0;
    things.shelf([]);
    Promise.all(
      mine()
        .slice(-12)
        .map((g) => imageOf(g.id)),
    ).then(function (images) {
      const good = images.filter(Boolean);
      H.shown = good.length;
      if (H.things === things) things.shelf(good);
    });
  }

  /** Look at the shelf: its things by name. */
  function shelf() {
    face("shelf");
    const box = U.el(
      "div",
      { cls: "kq-menu kq-shelf-sheet" },
      G.UI.header("My shelf"),
      ...G.Screens.keepsakeShelf(S().sim),
    );
    G.UI.openSheet({ el: box, label: "My shelf" });
  }

  /* ------------------------------------------------------------------------------- doing things ------------------------------------------------------------------------------- */

  /** Turn the hero to a thing. */
  function face(spot) {
    const P = S().player;
    const at = H.things.spots[spot].at;
    P.heading = Math.atan2(at[0] + H.home.origin.x - P.pos.x, at[2] + H.home.origin.z - P.pos.z);
    G.Player.sync(P);
  }

  /** Something small in the hero's right hand while he does a thing. */
  function inHand(name, seconds, size) {
    const hold = S().player.rig.holdR;
    if (!hold) return;
    const g = new THREE.Group();
    KQ.WorldParts.Env.pieces(name, {}).forEach(({ key, geometry }) =>
      g.add(new THREE.Mesh(geometry, H.home.mats[key] || H.home.mats.plastic)),
    );
    g.scale.setScalar(size);
    hold.add(g);
    S().after(seconds, function () {
      hold.remove(g);
      g.children.forEach((m) => m.geometry.dispose());
    });
  }

  /** Water the plant: it grows on the first water of a day. */
  function plant() {
    face("plant");
    G.Player.lockFor(S().player, 2.2, "carry");
    inHand("watering_can", 2.2, 0.75);
    G.Audio.play("splash");
    S().after(0.8, () => G.Audio.play("splash"));
    const grew = state().water(today());
    S().after(1.6, () =>
      tell(grew ? "Look, it grew a little!" : "Your plant says thank you.", grew ? "good" : "tap"),
    );
  }

  /** Feed the fish. */
  function fish() {
    face("fish");
    G.Player.lockFor(S().player, 1.6, "carry");
    H.food = LAST.food;
    const first = state().feed(today());
    tell(first ? "Yum! The fish come up to eat." : "Just a tiny bit more. They like you!", "splash"); // prettier-ignore
  }

  /** The washing machine: only worn clothes go in. */
  function laundry() {
    if (H.wash > 0) return tell("The machine is still washing.", "hint");
    if (state().wash() !== "dirty") return tell("The clothes are clean. The rack stands by the window.", "hint"); // prettier-ignore
    face("washer");
    G.Player.lockFor(S().player, 1, "carry");
    H.wash = LAST.wash;
    state().launder();
    return tell("Round and round it goes!", "splash");
  }

  /** The rack: hang what is clean, fold what is dry. */
  function rack() {
    const at = state().wash();
    if (at === "dirty" || H.wash > 0)
      return tell(H.wash > 0 ? "Wait until the machine is done." : "Put the washing in the machine first.", "hint"); // prettier-ignore
    face("rack");
    const hung = state().launder() === "hung";
    G.Player.lockFor(S().player, hung ? LAST.hang : 1.6, "carry");
    if (hung) H.hang = LAST.hang;
    else H.things.hang(0);
    return tell(hung ? "Shirts, socks, sarong ... all up!" : "Dry already! All folded away.", "good"); // prettier-ignore
  }

  /** A cold drink from the fridge. */
  function drink() {
    const P = S().player;
    face("fridge");
    const hand = G.Dine.begin(P.rig, { item: "bottled_water", auto: true });
    G.Player.lockFor(P, 3.4, "idle");
    tell("Bismillah... Ahh, so cold!", "sip");
    S().after(3.4, () => G.Dine.end(hand, true));
  }

  /** Let the wooden train run. */
  function train() {
    H.train = LAST.train;
    tell("Choo choo! All aboard!", "hint");
  }

  /** The two wall switches. */
  function flip(what) {
    const on = state().toggle(what);
    if (what === "lamps") S().world.setLamps(on);
    G.Audio.play("tap");
  }

  /** Sit down at the desk and draw; the picture goes on the fridge. */
  function draw() {
    G.Sit.go(H.home.spots.desk, () =>
      G.HomeDraw.open(state().get().art, function (strokes) {
        const art = state().draw(strokes);
        H.things.art(G.HomeDraw.canvasOf(art));
        G.Sit.up();
        if (art.length) tell("Lovely! It hangs on the fridge now.", "good");
        G.Loop.save();
      }),
    );
  }

  /** A sound and a line. */
  function tell(text, sound) {
    G.Audio.play(sound);
    G.UI.toast(text, sound === "hint" ? "hint" : "good", 3000, "home-play");
  }

  const RUN = {
    home_plant: plant,
    home_fish: fish,
    home_laundry: laundry,
    home_rack: rack,
    home_drink: drink,
    home_train: train,
    home_shelf: shelf,
    home_draw: draw,
    home_fan: () => flip("fan"),
    home_lamps: () => flip("lamps"),
  };

  /** Do the thing with this id; a prayer that is due comes first. */
  function press(id) {
    if (!H.things || !G.Home.canStart()) return false;
    if (G.PrayerFlow.restBlocked()) {
      tell("Prayer time first. This can wait.", "hint");
      return false;
    }
    RUN[id]();
    return true;
  }

  /* ------------------------------------------------------------------------------- moving ------------------------------------------------------------------------------- */

  /** Count a timer down; the part that is left, 1 to 0. */
  function left(key, dt) {
    H[key] = Math.max(0, H[key] - dt);
    return H[key] / LAST[key];
  }

  /** Per frame while the hero is at home. */
  function update(dt) {
    if (!H.things) return;
    const still = G.Settings.reduced();
    H.t += dt;
    H.things.swim(still ? 0 : H.t, left("food", dt));
    H.spin = U.damp(H.spin, state().get().fan && !still ? FAN_SPEED : 0, 1.4, dt);
    if (H.spin > 0.01) H.things.fan.turn((H.a += H.spin * dt));
    H.things.fan.clear(S().camera.position, S().player.pos);
    grow(dt);
    if (H.hang > 0) H.things.hang(1 - left("hang", dt));
    if (H.train > 0) roll(dt);
    if (H.wash > 0) wash(dt);
  }

  /** The plant reaches its new size slowly. */
  function grow(dt) {
    const to = KQ.Sim.HomeState.plantSize(state().get().grown);
    if (Math.abs(to - H.size) < 0.001) return;
    H.size = U.damp(H.size, to, 1.2, dt);
    H.things.grow(H.size);
  }

  /** The train gathers way, runs and comes to a stop. */
  function roll(dt) {
    const k = left("train", dt);
    H.c += TRAIN_SPEED * Math.min(1, k * 6, (1 - k) * 8 + 0.05) * dt;
    H.things.train(H.c);
  }

  /** The machine turns, and says when it is done. */
  function wash(dt) {
    left("wash", dt);
    H.b += 5 * dt;
    H.things.drum(H.b, H.wash > 0);
    if (H.wash > 0) return;
    G.Audio.play("ding");
    G.UI.toast("All clean! Hang them on the rack by the window.", "good", 3600, "home-play");
  }

  /** What a test can see. */
  function debug() {
    const { food, wash: washing, hang, train: running, spin, size, shown } = H;
    return Object.assign({ food, washing, hang, running, spin, size, shown }, state().snapshot());
  }

  G.HomePlay = { install, press, update, debug };
})((window.KQ = window.KQ || {}));
