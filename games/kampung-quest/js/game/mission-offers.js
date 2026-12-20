/* ============================================================================
 * FILE: mission-offers.js
 * PURPOSE: The world offers missions instead of the child hunting for them: a neighbour or helper with
 *          something to ask calls out and waves when the hero walks near ("Wave back" then answers
 *          them), a hidden "find" is noticed when the hero reaches one of its places, helpers who
 *          were walked somewhere go back to their post, and a quiet mission gets a gentle nudge.
 * BUSINESS CONTEXT: PLAY-019 "less rigid missions". No timer fails anything: a nudge is a hint, a long
 *   pause only shelves the mission (the sim never punishes). Offers are rate limited.
 * DEPENDENCIES: KQ.Sim.Missions (offerFor, available, progress), KQ.Sim.Flex, greetings.js, moves.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  /** How close a giver must be to call out, how long before the same person calls again, and the gap between calls. */
  const CALL_RANGE = 11;
  const PERSON_GAP = 75;
  const ANY_GAP = 25;
  const HELPER_FAR = 28;
  const O = { now: 0, last: {}, lastAny: -1e9, lastFind: null, homeT: 0 };

  /** May an offer call out right now (a free hero, nothing running, no sheet)? */
  function calm() {
    const P = S().player;
    const m = S().sim.missions;
    return !(
      P.locked ||
      G.UI.modalOpen() ||
      S().paused ||
      m.active() ||
      m.isPausedNow() ||
      G.Home.state.inside
    );
  }

  /** The line a giver calls out (kids sound like kids, no salaam to non-Muslims). */
  function callLine(A) {
    const prof = KQ.Sim.NPC_PROFILE[A.id] || {};
    if (prof.adult === false) return "Hi! Can you help me?";
    return prof.muslim
      ? "Assalamualaikum! Could you help me?"
      : "Hello! Could you help me, please?";
  }

  /** Is this agent a giver of an available mission right now? */
  function giverAgents() {
    const m = S().sim.missions;
    return S().npcs.agents.filter((A) => !A.hidden && !A.talking && m.offerFor(A.id));
  }

  /** The nearest giver who may call out, or null. */
  function callCandidate(hero) {
    let best = null;
    giverAgents().forEach(function (A) {
      const d = U.dist(hero.x, hero.z, A.x, A.z);
      const rested = O.now - (O.last[A.id] || -1e9) > PERSON_GAP;
      const praying = A.goal && A.goal.kind === "pray";
      if (d <= CALL_RANGE && d > 2.2 && rested && !praying && (!best || d < best.d))
        best = { A, d };
    });
    return best && best.A;
  }

  /** Call out to the hero: a bubble, a wave and the "Wave back" tile. */
  function callOut(A) {
    O.last[A.id] = O.now;
    O.lastAny = O.now;
    G.Greetings.say(A.id, callLine(A), 0, 3.4);
    G.Npcs.wave(A, 2.4);
    G.Moves.setCallout(A.id);
  }

  /** A find step: reaching one of its places tells the mission (the sim answers "found" or "not here"). */
  function checkFind(p) {
    const hero = S().player.pos;
    const pois = S().world.pois;
    let at = null;
    p.options.forEach(function (o) {
      (o.type === "find" && o.spots ? o.spots : []).forEach(function (id) {
        const poi = pois[id];
        if (poi && U.dist(hero.x, hero.z, poi.pos.x, poi.pos.z) <= Math.max(poi.radius || 0, 6))
          at = id;
      });
    });
    if (at && at !== O.lastFind) G.MissionFlow.notify({ type: "find", target: at });
    O.lastFind = at;
  }

  /** Helpers who were walked somewhere (an escort) go back to their post once the hero is far away. */
  function sendHelpersHome() {
    const hero = S().player.pos;
    S().npcs.agents.forEach(function (A) {
      if (!A.guide || !A.home || A.escort) return;
      const away = U.dist(A.x, A.z, A.home.x, A.home.z) > 6;
      if (away && U.dist(hero.x, hero.z, A.x, A.z) > HELPER_FAR) G.Npcs.sendHome(S().npcs, A);
    });
  }

  /** The gentle nudge or the shelving of a quiet mission (the sim decides when; this only says it). */
  function quietTime(kind) {
    if (kind === "nudge") G.UI.toast("Need a hint? Follow the glowing arrow.", "hint", 4200);
    else if (kind === "park")
      G.UI.toast("No rush! I put the mission on hold. Talk to them again any time.", "hint", 5200);
    S().hudDirty = true;
  }

  /** Called every quarter second from the mission steps. */
  function update(dt) {
    O.now += dt;
    const p = S().sim.missions.progress();
    if (p && !p.paused) checkFind(p);
    else O.lastFind = null;
    O.homeT += dt;
    if (O.homeT > 4) {
      O.homeT = 0;
      sendHelpersHome();
    }
    if (!calm() || O.now - O.lastAny < ANY_GAP) return;
    const A = callCandidate(S().player.pos);
    if (A) callOut(A);
  }

  /** Counters for tests. */
  function debug() {
    return { now: O.now, calls: Object.keys(O.last), lastFind: O.lastFind };
  }

  G.MissionOffers = { update, quietTime, debug, callOut };
})((window.KQ = window.KQ || {}));
