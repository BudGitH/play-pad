/* ============================================================================
 * FILE: order-flow.js
 * PURPOSE: Buying at a counter as a short scene (G.OrderFlow): the hero steps up and asks, the person at the till
 *          greets and takes the money, the cook cooks it (sizzle, flames, steam), the dish is handed over; then the
 *          caller goes on (the eating steps, or the thing goes into the bag). About six seconds, with a Skip button.
 *          It also lets one hear a frying pan when standing near a kitchen.
 * BUSINESS CONTEXT: PLAY-033 ("stalls cooking, serving"). Nothing depends on the scene: the food is paid and the
 *   hunger refilled before it starts, and where nobody is at work (a closed stall) it is simply left out.
 * DEPENDENCIES: crowd-service.js (the counter's own round, told that the hero is the customer), KQ.Sim.Service,
 *   home-seq.js (the scene runner), greetings.js (bubbles), camera.js, audio.js, ride-ui.js (Skip).
 * HOW TO TEST: tests/kampung-quest-shops.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  /** The part of a counter's round that is played for the hero, and how much faster than for the crowd. */
  const FROM = 0.6;
  const TO = 12.3;
  const RATE = 2;
  /** The hero must be this near the counter for the scene (m); a hero moved further off ends it. */
  const NEAR = 4.5;
  const GONE = 1.6;
  const POSES = { wait: "idle", order: "order", pay: "pay", watch: "peek", take: "take" };
  /** The sound of each piece of work at the stove. */
  const SOUND = { press: "sizzle", toss: "sizzle", stir: "sizzle", flip: "sizzle", grill: "sizzle", pull: "pour", scoop: "scoop", stack: "pose", wipe: "pose" }; // prettier-ignore
  const THANKS = { kampung: ["Sekejap ya!", "Coming right up!"], haramain: ["Tafaddal! Coming up!", "Right away!"] }; // prettier-ignore
  const BYE = { kampung: "Here you are. Terima kasih!", haramain: "Here you are. Shukran!" };
  const ENJOY = { kampung: "Here you are. Selamat makan!", haramain: "Here you are. Bil-hana!" };

  let run = null;

  /** The person who takes the hero's order: the neighbour of the cast, else the one at the till, else the cook. */
  function keeper(p) {
    const cast = G.CrowdService.castAt(p.id);
    if (cast) return cast.id;
    const id = ["till", "cook"].map((w) => "service:" + p.id + ":" + w + ":0");
    return id.find((k) => S().crowd.byId.has(k)) || null;
  }

  /** Where the hero stands: at the till, or beside the customer who is being served. */
  function standAt(p) {
    const P = S().player.pos;
    const till = p.c.t.till;
    const others = S().crowd.members.filter((m) => !m.leaving);
    const open = [0, 0.7, -0.7, 1.3, -1.3]
      .map((u) => G.ServicePlan.at(p.c, till + u, 0.62))
      .filter((q) => G.CrowdZones.clear(S().world, q.x, q.z, 0.27))
      .filter((q) => others.every((m) => U.dist(m.x, m.z, q.x, q.z) > 0.55));
    return open.find((q) => U.dist(q.x, q.z, P.x, P.z) < NEAR) || null;
  }

  /** What is said, and the coins: once each, as the round reaches them. */
  function talk(t) {
    const line = (at, fn) => {
      if (t < at || run.said >= at) return;
      run.said = at;
      fn();
    };
    const { who, item } = run;
    const region = KQ.region === "haramain" ? "haramain" : "kampung";
    line(1.6, () => G.Greetings.say("hero", item.name + ", please!", 0, 1.7));
    line(4.2, () => {
      const two = THANKS[region];
      G.Greetings.say(who, two[item.name.length % 2], 0, 1.7);
    });
    line(5.4, () => G.Audio.play("coin"));
    line(7.2, () => G.Audio.play(SOUND[run.work] || "scoop"));
    line(9.2, () => G.Audio.play(run.p.c.kind === "shop" ? "pose" : "ding"));
    line(10.9, () => G.Greetings.say(who, item.keep ? BYE[region] : ENJOY[region], 0, 1.9)); // prettier-ignore
  }

  /** In a shop there is no room beside the counter: from the door side, past the hero, at the person behind the till. */
  function filmShop(p, spot, from) {
    const at = { x: spot.x, y: p.y, z: spot.z };
    G.CamScene.along([at, at], from + Math.PI, 2.6, 0.85);
  }

  /**
   * The camera on the stove's side of the counter, looking along it: the cook at work in front, the person at the till
   * and the hero face to face, the queue behind them.
   */
  function film(p, spot) {
    const { stove } = p.staff;
    const out = G.ServicePlan.facing(p.c).out;
    const [ux, uz] = [Math.cos(out), -Math.sin(out)];
    const side = Math.sign((stove.x - spot.x) * ux + (stove.z - spot.z) * uz) || -1;
    const [cx, cz] = [ux * side + Math.sin(out) * 0.8, uz * side + Math.cos(out) * 0.8]; // from the counter to the camera
    if (p.c.kind === "shop") return filmShop(p, spot, out + side * 0.55);
    const target = { x: spot.x + ux * side * 0.45, y: p.y, z: spot.z + uz * side * 0.45 }; // never inside the counter
    G.Camera.shot({ target, yaw: Math.atan2(-cx, -cz), pitch: 0.2, dist: 3.1, lift: 0.85, rate: 3, seek: () => undefined }); // prettier-ignore
  }

  /** The hero's turn at the counter. */
  function serve() {
    const { p, spot } = run;
    const P = S().player;
    return {
      dur: (TO - FROM) / RATE,
      start() {
        G.CrowdService.host(p, FROM);
        film(p, spot);
      },
      tick(k) {
        if (run.gone) return;
        run.gone = U.dist(P.pos.x, P.pos.z, spot.x, spot.z) > GONE;
        const t = FROM + k * (TO - FROM);
        G.CrowdService.host(p, t);
        const pose = POSES[KQ.Sim.Service.customer(t)];
        if (P.forcedPose !== pose) G.Player.lock(P, null, pose);
        talk(t);
      },
    };
  }

  /** The dish is in the hero's hands: the counter goes on with its own customers. */
  function finish() {
    const { p, done, gone } = run;
    run = null;
    G.CrowdService.host(p, null);
    G.RideUI.skip(false);
    G.Camera.clearShot();
    G.Player.release(S().player);
    if (!gone && done) done();
  }

  /**
   * Play the scene at a counter of the register.
   * @param {string} id the counter; @param {{id, name}} item what was bought; @param {function} done afterwards
   * @returns {boolean} false when there is no scene here (too far, nobody at work, the hero is busy): nothing happened
   */
  function start(id, item, done) {
    const p = id && G.CrowdService.plan(id);
    if (!p || run || S().player.locked || G.Vehicles.mounted() || G.Mounts.riding()) return false;
    const who = keeper(p);
    const spot = who && standAt(p);
    if (!spot) return false;
    const [work] = p.c.t.cook;
    const face = G.ServicePlan.facing(p.c).in;
    run = { p, item, done, who, spot, work, said: 0, gone: false };
    G.Player.lock(S().player, null, "idle");
    G.HomeSeq.play([G.HomeSeq.walk(spot), G.HomeSeq.turn(face, 0.25), serve()], finish, "order");
    G.RideUI.skip(true, "Skip the wait", G.HomeSeq.skip, "Skip");
    return true;
  }

  /* ------------------------------------------------------------------------------- the sound of a kitchen ------------------------------------------------------------------------------- */

  const HEAR = 7;
  let nextSizzle = 1;

  /** Once a frame: near a counter where something is on the fire one hears it now and then. */
  function update(dt) {
    nextSizzle -= dt;
    if (nextSizzle > 0) return;
    nextSizzle = 1.3 + Math.random() * 1.6;
    const P = S().player.pos;
    let near = HEAR;
    G.CrowdService.plans.forEach((p) => {
      const fire = p.c.kind !== "shop" && SOUND[p.c.t.cook[0]] === "sizzle";
      const d = fire ? U.dist(p.c.x, p.c.z, P.x, P.z) : HEAR;
      if (d < near && keeper(p)) near = d;
    });
    if (near < HEAR) G.Audio.sizzle(1 - near / HEAR);
  }

  G.OrderFlow = { start, update, keeper, busy: () => run !== null, debug: () => (run ? { id: run.p.id, said: run.said, who: run.who } : null) }; // prettier-ignore
})((window.KQ = window.KQ || {}));
