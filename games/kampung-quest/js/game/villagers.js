/* ============================================================================
 * FILE: villagers.js (game)
 * PURPOSE: Puts the ten villagers in the world (KQ.Game.Villagers): the figure of today's look, their place in
 *          Makkah or Madinah, a change of clothes when a new day starts, and how many are drawn at once.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-5, AC-7). In the kampung they follow
 *   routines like the cast; in the holy cities they stroll round one place. The low tier has a budget of 400
 *   draw calls, so only the nearest few are shown there.
 * DEPENDENCIES: js/sim/villagers.js, js/figures/villager-cast.js, collide.js; used by npc-manager.js.
 * HOW TO TEST: tests/kampung-quest-villagers.spec.mjs; hook __kq.villagers().
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const V = KQ.Sim.Villagers;
  /** Villagers drawn at once and how far (m) they are seen, by quality tier. */
  const SHOWN = { low: [3, 34], med: [7, 55], high: [10, 70] };
  /** Seconds between two rankings of who is near. */
  const RANK_EVERY = 0.5;

  const region = () => (KQ.region === "haramain" ? "haramain" : "kampung");
  const isOne = (id) => Object.prototype.hasOwnProperty.call(V.PEOPLE, id);

  /** Name today's look as the figure of each villager of this region; returns their ids. */
  function cast(day) {
    const ids = V.villagersOf(region());
    ids.forEach(function (id) {
      KQ.Figures.CAST[id] = KQ.Figures.VILLAGERS[V.lookOf(id, region(), day)];
      KQ.Sim.CHAT[id] = V.chatOf(id, region());
    });
    return ids;
  }

  /** The figure a villager should wear now. */
  const specNow = (M, A) =>
    KQ.Figures.VILLAGERS[V.lookOf(A.id, region(), M.sim.clock.day, M.sim.clock.minute)];

  /** Dress everyone for this day and hour at once (a game starts, or the clock jumps). */
  function dressAll(M) {
    M.agents
      .filter((A) => isOne(A.id) && A.rig.spec !== specNow(M, A))
      .forEach((A) => KQ.Figures.wearVillager(A.rig, specNow(M, A)));
  }

  /** Stand a villager at their place in the city the hero is in, or hide them when they have none there. */
  function settle(M, A, city, placeAt) {
    const at = V.HOLY[city][A.id];
    const poi = at && M.world.pois[at[0]];
    A.roams = true;
    A.hidden = !poi;
    if (at && !poi) return; // the world swaps its places a frame after the hero arrives: try again
    A.city = city;
    A.path = [];
    A.goal = null;
    if (!poi) return;
    const [x, z] = [poi.pos.x + at[1], poi.pos.z + at[2]];
    placeAt(A, x, z, Math.PI, M.world);
    A.show = 1;
    A.goal = { kind: "wander", x: A.x, z: A.z, heading: A.heading, free: true, poi: at[0] };
    A.base = { x: A.x, z: A.z };
  }

  /** Whether a spot in the holy cities is on a street's asphalt. */
  function onRoad(x, z) {
    const W = KQ.WorldParts;
    return W.HolyMakkah.ROADS.concat(W.HolyMadinah.ROADS, W.HolyTaif.ROADS).some(function (r) {
      const [along, across] = r.axis === "x" ? [x, z] : [z, x];
      return along > r.from && along < r.to && Math.abs(across - r.at) < r.w / 2 + 0.6;
    });
  }

  /** A spot to stroll to in a holy city: close to their place, never inside a wall or on a street. */
  function stroll(M, A) {
    const reach = KQ.Sim.NPC_PROFILE[A.id].elder ? 2.2 : 4.5;
    const a = A.rng() * Math.PI * 2;
    const r = 1 + A.rng() * reach;
    const [x, z] = [A.base.x + Math.cos(a) * r, A.base.z + Math.sin(a) * r];
    const spot = G.Collide.freeSpot(M.world.colliders, x, z, 0.45);
    return onRoad(spot.x, spot.z) ? { x: A.base.x, z: A.base.z } : spot;
  }

  /** Whether nobody can see this villager now: not drawn, or behind the camera. */
  function unseen(A) {
    if (A.hidden || !A.group.visible) return true;
    const e = G.S.camera.matrixWorld.elements; // column 2 points back, away from what the camera sees
    return (A.x - e[12]) * e[8] + (A.z - e[14]) * e[10] > 1;
  }

  /** Change clothes when the day or the hour asks for it, out of the player's sight. */
  function maybeChange(M, A) {
    const spec = specNow(M, A);
    if (A.rig.spec !== spec && unseen(A)) KQ.Figures.wearVillager(A.rig, spec);
  }

  /** Mark who is drawn: the nearest few of the tier. The rest live on, unseen. */
  function rank(list, hero) {
    const [most, reach] = SHOWN[(G.S && G.S.quality) || "low"] || SHOWN.low;
    list.forEach((A) => (A.dist = A.hidden ? Infinity : U.dist(A.x, A.z, hero.x, hero.z)));
    list
      .slice()
      .sort((a, b) => a.dist - b.dist)
      .forEach((A, i) => (A.culled = i >= most || A.dist > reach));
  }

  /** Per frame, before the agents move. */
  function step(M, dt, hero, placeAt) {
    M.rankT = (M.rankT || 0) - dt;
    if (M.rankT > 0) return;
    M.rankT = RANK_EVERY;
    const list = M.agents.filter((A) => isOne(A.id));
    const city = region() === "haramain" ? KQ.Holy.cityOf(hero.x) : null;
    list.forEach(function (A) {
      if (city && A.city !== city) settle(M, A, city, placeAt);
      maybeChange(M, A);
    });
    rank(list, hero);
  }

  /** For the test hook: who is here, in what, and whether they are drawn. */
  function debug(M) {
    return M.agents
      .filter((A) => isOne(A.id))
      .map((A) => ({
        id: A.id,
        look: A.rig.spec.id,
        x: A.x,
        z: A.z,
        hidden: A.hidden,
        shown: A.group.visible,
        pose: A.pose,
        goal: A.goal && A.goal.kind,
      }));
  }

  G.Villagers = { cast, dressAll, settle, stroll, step, onRoad, isOne, debug, SHOWN };
})((window.KQ = window.KQ || {}));
