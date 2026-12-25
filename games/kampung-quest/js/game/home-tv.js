/* ============================================================================
 * FILE: home-tv.js
 * PURPOSE: "Watch TV" with the family (G.HomeTv). In the kampung flat the hero sits on the sofa facing the TV
 *          and Ibu, Ayah and Adik join (the child on the rug in front); the TV shows a small animated picture.
 *          In the Makkah flat there is no TV: "Sit together" gathers the family on the majlis cushions with
 *          dates and Arabic coffee. Everybody sits on a real seat (F.SeatFit through G.Sit / G.HomeFamily), the
 *          hero can get up at any time (the "Get up" chip or any movement) and the picture ends by itself
 *          after a couple of minutes or when a prayer is due.
 * BUSINESS CONTEXT: kids asked to "sit down and watch TV together" with their parents (owner feedback
 *   2026-12-20, features/kampung-quest-quality/). Same gates as a meal: no TV during the azan or a prayer.
 * DEPENDENCIES: home.js, home-family.js (direct / release), home-seq.js, sit.js, input.js, greetings.js,
 *   sim/home-life.js (gatherPlan), figures/props.js (the majlis tray).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const F = () => KQ.Figures;
  const PI = Math.PI;
  /** The picture's size in pixels, how often it is redrawn, and how long one sitting lasts at most (seconds). */
  const CW = 160;
  const CH = 100;
  const FPS = 8;
  const MAX_WATCH = 150;
  /** Where things are in the flat (local coordinates): the TV's screen face, the rug spot for a child, the tray. */
  const SCREEN = { x: 2.876, y: 0.8875, z: -6.9, w: 1.1, h: 0.62 };
  const RUG_SPOT = { x: 5.35, z: -5.95, y: 0.1, heading: -PI / 2, pose: "sit_cross" };
  const TV_ASK = { x: 5.8, z: -6.9, range: 2.6 };
  const MAJLIS_ASK = { x: 5.0, z: -6.9, range: 2.8 };
  const TRAY = { x: 4.6, z: -8.4, y: 0.39 };
  const T = {
    on: false,
    phase: "",
    t: 0,
    shown: 0,
    seat: null,
    plan: null,
    ids: [],
    screen: null,
    cushion: null,
    ctx: null,
    tex: null,
    tray: [],
    chip: null,
    home: null,
  };

  /** The home's kind ("hdb" has a TV; "makkah" has the majlis). */
  const isTv = (home) => home.kind !== "makkah";

  /** Add the two asks of the flat's living room to the home's interactables, once (before they are wired in). */
  function install(home) {
    if (home.tvInstalled) return;
    home.tvInstalled = true;
    const o = home.origin;
    const at = isTv(home) ? TV_ASK : MAJLIS_ASK;
    home.inside.push({
      id: isTv(home) ? "home_tv" : "home_majlis",
      poi: "home",
      pos: new THREE.Vector3(at.x + o.x, 0, at.z + o.z),
      label: isTv(home) ? "Watch TV" : "Sit together",
      range: at.range,
    });
  }

  /** Why the hero cannot sit down with the family now ("" when they can): the prayer gate of every home game. */
  function refusal() {
    if (T.on) return "We are already sitting together.";
    if (G.HomeCook && G.HomeCook.active()) return "Dinner is almost ready!";
    return G.PrayerFlow.restBlocked() ? "Prayer time first. Then we can sit together." : "";
  }

  /** The hero's seat kind and index, from a seat object of the meal places. */
  function placeOf(home, seat) {
    const meal = home.spots.meal;
    const sofa = meal.sofa.indexOf(seat);
    if (sofa >= 0) return { kind: "sofa", i: sofa };
    const cushion = meal.cushion.indexOf(seat);
    return cushion >= 0 ? { kind: "cushion", i: cushion } : null;
  }

  /** The seat object of a place: a sofa seat, a cushion, or the rug spot in front of the TV. */
  function seatOf(home, p) {
    const meal = home.spots.meal;
    if (p.kind === "sofa") return meal.sofa[p.i];
    if (p.kind === "cushion") return meal.cushion[p.i];
    const o = home.origin;
    return Object.assign({}, RUG_SPOT, { x: RUG_SPOT.x + o.x, z: RUG_SPOT.z + o.z, taken: null });
  }

  /** The places of this home and who holds them now (to keep people where they already sit). */
  function roomOf(home) {
    const meal = home.spots.meal;
    return isTv(home) ? { sofa: meal.sofa.length, floor: 1 } : { cushion: meal.cushion.length };
  }

  /** The main places' indices, best first: next to where the family already sits, else nearest to the hero. */
  function heroOrder(home) {
    const P = S().player.pos;
    const list = home.spots.meal.sofa.length ? home.spots.meal.sofa : home.spots.meal.cushion;
    const held = G.HomeFamily.members()
      .map((m) => m.seat)
      .filter((s) => s && list.indexOf(s) >= 0);
    const near = (s, pts) => Math.min(...pts.map((p) => Math.hypot(s.x - p.x, s.z - p.z)));
    return list
      .map((s, i) => ({ i, k: held.length ? near(s, held) + 0.01 * near(s, [P]) : near(s, [P]) }))
      .sort((a, b) => a.k - b.k)
      .map((e) => e.i);
  }

  /** Who sits where: the pure plan turned into seat objects ({hero, members: {memberId: seat}}). */
  function planFor(home) {
    const members = G.HomeFamily.members();
    const now = {};
    members.forEach((m) => {
      const p = m.seat && placeOf(home, m.seat);
      if (p) now[m.role] = p;
    });
    const plan = KQ.Sim.HomeLife.gatherPlan(
      members.map((m) => m.role),
      roomOf(home),
      now,
      heroOrder(home),
    );
    const out = { hero: plan.hero && seatOf(home, plan.hero), members: {} };
    members.forEach((m) => {
      const p = plan.members[m.role];
      if (p) out.members[m.id] = seatOf(home, p);
    });
    return out;
  }

  /** The hero asks to sit with the family. Returns whether it started. */
  function press() {
    if (!G.Home.canStart()) return false;
    const why = refusal();
    if (why) {
      G.Audio.play("hint");
      G.UI.toast(why, "hint", 3400);
      return false;
    }
    const home = G.Home.home();
    const plan = planFor(home);
    if (!plan.hero) return false;
    begin(home, plan);
    return true;
  }

  /** Send the family to their places, then walk the hero to theirs. */
  function begin(home, plan) {
    const direct = {};
    Object.keys(plan.members).forEach((id) => (direct[id] = { act: "tv", seat: plan.members[id] }));
    T.on = true;
    T.phase = "gather";
    T.t = 0;
    T.home = home;
    T.plan = plan;
    T.ids = Object.keys(direct);
    G.HomeFamily.direct(direct);
    plan.hero.taken = "hero";
    G.HomeFamily.frontApproach(plan.hero, home);
    greet(home);
    const P = S().player;
    G.Player.lock(P, null, "idle");
    G.HomeSeq.play([G.HomeSeq.wait(1.0)], sit, "tv");
  }

  /** The family's welcome (a bubble over a parent). */
  function greet(home) {
    const parent = G.HomeFamily.members().find((m) => !m.kid);
    if (!parent) return;
    const line = isTv(home)
      ? "Come, sit with us. The show is starting!"
      : "Come, sit with us for dates and coffee.";
    G.Greetings.say(parent.id, line, 0.2, 4);
  }

  /** The hero walks to the approach and sits (the same measured fit as at the table). */
  function sit() {
    const P = S().player;
    G.Player.release(P);
    if (!T.on || !G.Sit.go(T.plan.hero, seated)) return abort();
    return undefined;
  }

  /** Seated: the picture starts and the way to get up appears. */
  function seated() {
    T.phase = "watch";
    T.t = 0;
    T.shown = 0;
    if (isTv(T.home)) showScreen(true);
    else setTray(true);
    chip(true);
    G.Say(
      "home-tv",
      isTv(T.home) ? "Tap Get up when you want to stop." : "Tap Get up when you want to stop.",
    );
  }

  /** Something went wrong before the hero sat: give everybody their day back. */
  function abort() {
    finish(true);
  }

  /** The TV screen: a plane just in front of the set's glass, with the animated picture on a canvas. */
  function ensureScreen(home) {
    if (T.screen && T.screen.parent === home.group) return T.screen;
    disposeScreen();
    const c = document.createElement("canvas");
    c.width = CW;
    c.height = CH;
    T.ctx = c.getContext("2d");
    T.tex = new THREE.CanvasTexture(c);
    T.tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshBasicMaterial({ map: T.tex, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), mat);
    mesh.name = "home-tv-screen";
    const o = home.origin;
    mesh.position.set(SCREEN.x + o.x, SCREEN.y, SCREEN.z + o.z);
    mesh.rotation.y = PI / 2;
    home.group.add(mesh);
    T.screen = mesh;
    return mesh;
  }

  /** Free the previous home's screen (texture, material, geometry) before a new home builds its own. */
  function disposeScreen() {
    if (!T.screen) return;
    if (T.screen.parent) T.screen.parent.remove(T.screen);
    T.screen.geometry.dispose();
    T.screen.material.dispose();
    if (T.tex) T.tex.dispose();
    T.screen = null;
    T.tex = null;
  }

  /** The picture: sky, sun, two clouds, rolling hills, a bouncing ball and a hopping chick; redrawn at FPS. */
  function paint(t) {
    const c = T.ctx;
    const sky = c.createLinearGradient(0, 0, 0, CH);
    sky.addColorStop(0, "#5ab8ff");
    sky.addColorStop(1, "#cdeeff");
    c.fillStyle = sky;
    c.fillRect(0, 0, CW, CH);
    c.fillStyle = "#ffd84a";
    c.beginPath();
    c.arc(128, 22 + Math.sin(t) * 1.5, 11 + Math.sin(t * 3) * 0.6, 0, PI * 2);
    c.fill();
    cloud(c, ((t * 9) % 220) - 30, 24);
    cloud(c, ((t * 6 + 90) % 220) - 30, 40);
    hills(c);
    chick(c, 40 + ((t * 18) % 90), 70 - Math.abs(Math.sin(t * 5)) * 12);
    ball(c, 128, 86 - Math.abs(Math.sin(t * 3.2)) * 26);
  }

  /** A puffy white cloud. */
  function cloud(c, x, y) {
    c.fillStyle = "#fff";
    [
      [0, 0, 9],
      [9, -3, 11],
      [20, 0, 9],
      [10, 3, 10],
    ].forEach((p) => {
      c.beginPath();
      c.arc(x + p[0], y + p[1], p[2], 0, PI * 2);
      c.fill();
    });
  }

  /** Two rolling green hills. */
  function hills(c) {
    c.fillStyle = "#5fcf6a";
    c.beginPath();
    c.ellipse(30, 104, 80, 34, 0, 0, PI * 2);
    c.fill();
    c.fillStyle = "#3fb85a";
    c.beginPath();
    c.ellipse(130, 108, 70, 30, 0, 0, PI * 2);
    c.fill();
  }

  /** A round yellow chick with a beak and an eye. */
  function chick(c, x, y) {
    c.fillStyle = "#ffe14d";
    c.beginPath();
    c.arc(x, y, 9, 0, PI * 2);
    c.fill();
    c.fillStyle = "#ff9a2e";
    c.beginPath();
    c.moveTo(x + 8, y - 1);
    c.lineTo(x + 14, y + 1);
    c.lineTo(x + 8, y + 3);
    c.fill();
    c.fillStyle = "#222";
    c.beginPath();
    c.arc(x + 3, y - 3, 1.5, 0, PI * 2);
    c.fill();
  }

  /** A red and white beach ball. */
  function ball(c, x, y) {
    c.fillStyle = "#ff5a5a";
    c.beginPath();
    c.arc(x, y, 8, 0, PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(x, y, 8, 0.2, 1.4);
    c.lineTo(x, y);
    c.fill();
  }

  /** A round floor cushion under the child on the rug (one mesh, made once, shown while the family sits). */
  function floorCushion(home, on) {
    if (!on) {
      if (T.cushion) T.cushion.visible = false;
      return;
    }
    if (!T.cushion || T.cushion.parent !== home.group) {
      const geo = new THREE.CylinderGeometry(0.3, 0.32, 0.1, 20);
      const mat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.95 });
      T.cushion = new THREE.Mesh(geo, mat);
      T.cushion.name = "home-tv-cushion";
      T.cushion.receiveShadow = true;
      home.group.add(T.cushion);
    }
    const o = home.origin;
    T.cushion.position.set(RUG_SPOT.x + o.x, 0.07, RUG_SPOT.z + o.z);
    T.cushion.visible = true;
  }

  /** Show or hide the picture (the set's own dark glass is under it). */
  function showScreen(on) {
    floorCushion(T.home, Boolean(on && T.home && isTv(T.home)));
    if (on) {
      ensureScreen(T.home).visible = true;
      paint(0);
      T.tex.needsUpdate = true;
    } else if (T.screen) T.screen.visible = false;
  }

  /** Dates and a pinch of Arabic coffee on the majlis tray while the family sits together. */
  function setTray(on) {
    T.tray.forEach((m) => F().Props.release(m));
    T.tray = [];
    if (!on) return;
    const o = T.home.origin;
    [
      ["dates", 5.3, 0.3],
      ["coffee", 5.65, 0.1],
    ].forEach((k) => {
      const m = F().Props.acquire(k[0]);
      m.position.set(TRAY.x + o.x + (k[1] - 5.4), TRAY.y + 0.0, TRAY.z + o.z + k[2] * 0.3 - 0.15);
      T.home.group.add(m);
      T.tray.push(m);
    });
  }

  /** The "Get up" chip: one fixed control, bottom centre above the dock (never over a person). */
  function chip(on) {
    if (!T.chip) {
      T.chip = G.U.el("button", { cls: "kq-getup", type: "button", text: "Get up" });
      T.chip.style.cssText =
        "position:absolute;left:50%;transform:translateX(-50%);bottom:104px;min-width:130px;min-height:48px;padding:8px 22px;" +
        "border-radius:24px;border:0;background:#fff;color:#1f3a6a;font:700 17px system-ui,sans-serif;z-index:70;display:none;" +
        "box-shadow:0 2px 8px #0005;";
      T.chip.addEventListener("click", () => stop());
      S().root.appendChild(T.chip);
    }
    T.chip.style.display = on ? "block" : "none";
    if (on) T.chip.setAttribute("aria-label", "Get up and stop watching");
  }

  /** Is the hero trying to walk away (the joystick or the keys), once they have settled? */
  function wantsUp() {
    return T.t > 1.2 && G.Input.move().mag > 0.4;
  }

  /** Per frame, from home.js: the picture, and the reasons to end the sitting. */
  function update(dt) {
    if (!T.on) return;
    T.t += dt;
    if (!G.Home.state.inside) return finish(true);
    if (T.phase !== "watch") return undefined;
    if (isTv(T.home)) animate();
    if (G.PrayerFlow.restBlocked()) return stop("Prayer time soon. Let's get ready!");
    if (T.t > MAX_WATCH) return stop("That was a nice show!");
    if (wantsUp()) stop();
    return undefined;
  }

  /** Redraw the picture at FPS (a canvas upload each frame would waste the budget). */
  function animate() {
    const n = Math.floor(T.t * FPS);
    if (n === T.shown) return;
    T.shown = n;
    paint(T.t);
    T.tex.needsUpdate = true;
  }

  /** The hero gets up (a kind word optional); the family goes back to their routine. */
  function stop(line) {
    if (!T.on || T.phase === "rise") return;
    T.phase = "rise";
    chip(false);
    if (line) G.UI.toast(line, "hint", 3200);
    if (!G.Sit.busy()) return finish(false);
    G.Sit.up(() => finish(false));
  }

  /** Everything off: picture, tray, chip; the seat is free; the family released. */
  function finish(leaving) {
    chip(false);
    showScreen(false);
    setTray(false);
    if (T.plan && T.plan.hero && T.plan.hero.taken === "hero") T.plan.hero.taken = null;
    if (T.ids.length) G.HomeFamily.release(T.ids);
    if (leaving && G.HomeSeq.busy()) G.HomeSeq.skip();
    if (leaving && !G.Home.state.inside) G.Player.release(S().player);
    Object.assign(T, { on: false, phase: "", plan: null, ids: [], home: null });
  }

  /** The hero left the flat or the world reset: drop the sitting at once. */
  function leave() {
    if (T.on) finish(true);
  }

  /** What a test can see. */
  function debug() {
    return {
      on: T.on,
      phase: T.phase,
      t: Number(T.t.toFixed(1)),
      screen: Boolean(T.screen && T.screen.visible),
      tray: T.tray.length,
      chip: Boolean(T.chip && T.chip.style.display !== "none"),
      ids: T.ids.slice(),
    };
  }

  G.HomeTv = { install, press, update, stop, leave, refusal, debug, active: () => T.on };
})((window.KQ = window.KQ || {}));
