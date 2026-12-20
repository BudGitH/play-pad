/* ============================================================================
 * FILE: home-cook.js
 * PURPOSE: "Ask Ibu (Umm) to cook" (G.HomeCook). The child asks; the mother walks to the stove, stirs a steaming
 *          pot for about 12 seconds, calls everybody to the table, and the usual free home meal runs (G.HomeMeal
 *          for the hero: wash, Bismillah, bites, Alhamdulillah; the family eats beside them).
 * BUSINESS CONTEXT: kids pointed out that a child who has not finished missions has no coins to buy food. A
 *   home meal asked of a parent is FREE: there is no coin check anywhere on this path (`Sim.HomeLife.COST`
 *   is 0 coins; `tests/kampung-quest-quality-family.spec.mjs` asserts the purse is unchanged). When the hero is
 *   Hungry and inside the flat the Action control offers it wherever they stand (`hungryTarget`, rank
 *   `Actions.RANK.hungry`), and the stove has its own prompt. Same gates as every meal: no cooking during the
 *   azan or a prayer, none when the hero is full.
 * DEPENDENCIES: home.js, home-family.js (direct / release), home-meal.js, greetings.js, sim/home-life.js,
 *   (the pot is built here from three small meshes; no prop pool is needed).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const HL = () => KQ.Sim.HomeLife;
  /** The hob's front-left burner (local), the cook's pot sits on it. */
  const BURNER = { x: 10.78, y: 0.95, z: -0.44 };
  /** The cooking prompt at the stove (local) and how far it reaches. */
  const ASK = { x: 11.0, z: -1.4, range: 2.3 };
  /** After the call to the table: the family eats for this many seconds at least / at most. */
  const EAT_MIN = 6;
  const EAT_MAX = 150;
  /** How long a hero who cannot sit down yet is waited for before the family eats without them. */
  const HERO_WAIT = 25;
  const C = {
    on: false,
    stage: "",
    t: 0,
    cooked: 0,
    cook: null,
    home: null,
    pot: null,
    steam: [],
    meal: 0,
    waited: 0,
    seen: false,
    retry: 0,
  };

  /** Add the stove's prompt to the home's interactables, once (before they are wired in). */
  function install(home) {
    if (home.cookInstalled) return;
    home.cookInstalled = true;
    const o = home.origin;
    home.inside.push({
      id: "home_cook",
      poi: "home",
      pos: new THREE.Vector3(ASK.x + o.x, 0, ASK.z + o.z),
      label: "Ask for a meal",
      range: ASK.range,
    });
  }

  /** Is a meal being cooked or eaten because of the ask? */
  const active = () => C.on;

  /** Why the hero cannot ask now ("" when they can): busy, a prayer, or already full. No coin check. */
  function refusal() {
    if (C.on) return "Dinner is on the way!";
    if (G.HomeTv && G.HomeTv.active()) return "Get up from the show first.";
    return G.HomeMeal.refusal();
  }

  /**
   * The "ask for a meal" target the Action control offers to a hungry hero anywhere in the flat, or null. It is
   * pointed at the cook (so the world arrow shows where dinner will come from).
   */
  function hungryTarget() {
    const home = G.Home.home();
    const cook = home && cookMember();
    const state = {
      inside: G.Home.state.inside,
      hungry: S().sim.needs.isHungry(),
      busy: G.HomeSeq.busy() || S().player.locked,
      blocked: G.PrayerFlow.restBlocked(),
      cooking: C.on || (G.HomeTv && G.HomeTv.active()),
    };
    if (!cook || !HL().offerCook(state)) return null;
    return {
      kind: "obj",
      id: "home_cook",
      label: "Ask for a meal",
      aria: "Ask " + cook.name + " to cook for you",
      x: cook.x,
      z: cook.z,
      dist: 30,
      enabled: true,
      h: 1.9, // above an adult's head, like Say hi's pointer
      rank: KQ.Sim.Actions.RANK.hungry,
    };
  }

  /** The family member who cooks (the mother), or undefined. */
  function cookMember() {
    const role = HL().cookOf(G.HomeFamily.members().map((m) => m.role));
    return G.HomeFamily.members().find((m) => m.role === role);
  }

  /** The hero asks for a meal. Returns whether it started. */
  function press() {
    if (!G.Home.canStart()) return false;
    const why = refusal();
    const cook = cookMember();
    if (why || !cook) {
      G.Audio.play("hint");
      G.UI.toast(why || "Nobody is home to cook right now.", "hint", 3400);
      return false;
    }
    Object.assign(C, {
      on: true,
      stage: "walk",
      t: 0,
      cooked: 0,
      waited: 0,
      cook,
      home: G.Home.home(),
      meal: 0,
    });
    G.HomeFamily.direct({ [cook.id]: { act: "cook" } });
    const line =
      G.Home.home().kind === "makkah"
        ? "Okay, habibi! I will cook for you."
        : "Okay, sayang! I will cook for you.";
    G.Greetings.say(cook.id, line, 0.2, 4);
    G.UI.toast(cook.name + " is going to cook. It is free!", "good", 3600);
    return true;
  }

  /** A small steel pot (25 cm across, 17 cm tall) with a dark inside and two handles, and four steam puffs, built once. */
  function ensureProps(home) {
    if (C.pot && C.pot.parent === home.group) return;
    const g = new THREE.Group();
    g.name = "home-pot";
    const steel = new THREE.MeshStandardMaterial({
      color: 0xb9c0c8,
      roughness: 0.35,
      metalness: 0.6,
      side: THREE.DoubleSide,
    });
    const profile = [
      [0, 0],
      [0.11, 0],
      [0.125, 0.02],
      [0.125, 0.17],
      [0.11, 0.17],
    ].map((p) => new THREE.Vector2(p[0], p[1]));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 20), steel));
    const food = new THREE.Mesh(
      new THREE.CircleGeometry(0.115, 20),
      new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.8 }),
    );
    food.rotation.x = -Math.PI / 2;
    food.position.y = 0.14;
    g.add(food);
    [-1, 1].forEach((s) => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.03), steel);
      h.position.set(s * 0.15, 0.14, 0);
      g.add(h);
    });
    const o = home.origin;
    g.position.set(BURNER.x + o.x, BURNER.y, BURNER.z + o.z);
    g.visible = false;
    home.group.add(g);
    C.pot = g;
    C.steam = [0, 1, 2, 3].map((i) => puff(g, i));
  }

  /** One steam sprite on a soft white blob texture (shared). */
  function puff(parent, i) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: blob(), transparent: true, opacity: 0, depthWrite: false }),
    );
    s.userData.i = i;
    s.scale.setScalar(0.1);
    parent.add(s);
    return s;
  }

  let blobTex = null;
  /** A soft round white gradient. */
  function blob() {
    if (blobTex) return blobTex;
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(16, 16, 1, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
    blobTex = new THREE.CanvasTexture(c);
    return blobTex;
  }

  /** Steam rises, widens and fades in turn (strength 0..1 from the pure rule). */
  function animateSteam(k) {
    C.steam.forEach((s) => {
      const ph = (C.t * 0.55 + s.userData.i / C.steam.length) % 1;
      s.position.set(
        Math.sin(ph * 9 + s.userData.i) * 0.05,
        0.22 + ph * 0.8,
        Math.cos(ph * 7) * 0.04,
      );
      s.scale.setScalar(0.16 + ph * 0.4);
      s.material.opacity = k * 0.55 * Math.sin(ph * Math.PI);
    });
  }

  /** Has the cook reached the stove (standing there, not walking)? */
  function atStove() {
    const m = C.cook;
    const at = G.HomeFamily.stoveOf(C.home);
    return m.act === "cook" && m.path.length === 0 && Math.hypot(m.x - at.x, m.z - at.z) < 0.5;
  }

  /** Per frame, from home.js. */
  function update(dt) {
    if (!C.on) return;
    C.t += dt;
    if (!G.Home.state.inside) return stop();
    if (C.stage === "meal") return meal(dt);
    return cooking(dt);
  }

  /** Walk to the stove, then cook for COOK_SECONDS with the steam; then call everybody. */
  function cooking(dt) {
    ensureProps(C.home);
    C.waited += dt;
    const rule = HL();
    const here = atStove();
    if (rule.cookStage(C.cooked, here, C.waited) !== "walk") C.cooked += dt;
    C.stage = rule.cookStage(C.cooked, here, C.waited);
    C.pot.visible = C.stage === "cooking";
    animateSteam(rule.steam(C.cooked));
    if (C.stage === "ready") return callToTable();
    return undefined;
  }

  /** The food is ready: the pot goes, the family and the hero go to the table. */
  function callToTable() {
    C.pot.visible = false;
    C.stage = "meal";
    C.meal = 0;
    C.seen = false;
    C.retry = 0;
    const makkah = C.home.kind === "makkah";
    G.Greetings.say(
      C.cook.id,
      makkah ? "Tafaddal, everybody! Food is ready!" : "Makan, everybody! Food is ready!",
      0,
      4,
    );
    G.Audio.play("good");
    heroEats();
    const eat = {};
    G.HomeFamily.members().forEach((m) => (eat[m.id] = { act: "eat" }));
    G.HomeFamily.direct(eat);
  }

  /** The hero's own meal: the free home meal, if they can sit down now (else it is tried again for a while). */
  function heroEats() {
    if (!G.Home.canStart() || G.EatFlow.open()) return false;
    return G.HomeMeal.eat();
  }

  /**
   * The family eats; it ends when the hero's meal card has closed (a hero who cannot sit down is retried for
   * HERO_WAIT seconds, then the family eats alone), or after EAT_MAX; then everybody carries on.
   */
  function meal(dt) {
    C.meal += dt;
    C.retry -= dt;
    const busy = G.EatFlow.open() || G.HomeSeq.busy();
    if (busy) C.seen = true;
    if (!C.seen && !busy && C.meal < HERO_WAIT && C.retry <= 0) {
      C.retry = 0.5;
      heroEats();
    }
    const over = C.seen ? !busy && C.meal > EAT_MIN : C.meal > HERO_WAIT + EAT_MIN;
    if (over || C.meal > EAT_MAX) stop();
  }

  /** The meal is over (or the hero left): the family goes back to its routine, the pot is away. */
  function stop() {
    if (C.pot) C.pot.visible = false;
    if (C.on && G.HomeFamily.members().length) G.HomeFamily.release();
    Object.assign(C, { on: false, stage: "", cook: null });
  }

  /** What a test can see. */
  function debug() {
    return {
      on: C.on,
      stage: C.stage,
      cooked: Number(C.cooked.toFixed(1)),
      cook: C.cook ? C.cook.id : null,
      pot: Boolean(C.pot && C.pot.visible),
      steam: C.steam.map((s) => Number(s.material.opacity.toFixed(2))),
      coins: S().sim.economy ? S().sim.economy.coins : null,
    };
  }

  G.HomeCook = { install, press, update, stop, leave: stop, refusal, hungryTarget, debug, active };
})((window.KQ = window.KQ || {}));
