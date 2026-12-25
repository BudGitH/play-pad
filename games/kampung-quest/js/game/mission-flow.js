/* ============================================================================
 * FILE: mission-flow.js
 * PURPOSE: Glue between the mission state machine (KQ.Sim.Missions), the world and the UI:
 *          talking to neighbours (offer, remind, deliver, thank, small talk), proximity "goto"
 *          steps, picking things up, rewards, the giver stars and the marker position.
 * BUSINESS CONTEXT: AC-11 (>= 8 missions, tracker, world marker, minimap arrow), AC-12 (polite
 *   Assalamualaikum / Waalaikumsalam), business rule 2 (missions pause while a prayer is blocking:
 *   the sim refuses to accept or progress, and the NPC says "let's pray first").
 * DEPENDENCIES: KQ.Sim.Missions / Economy, ui-dialogue.js, npc-manager.js, collectibles.js, names.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const chat = {};
  /** Where each kind of pick-up counts as "collected" (everything else is the park). */
  const COLLECT_AT = { litter: "playground", pebble: "muzdalifah" };

  /** Shortcut to the pure sim on the shared game state. */
  function sim() {
    return S().sim;
  }

  /** The current step of the active mission, or null when there is no active mission. */
  function activeStep() {
    const prog = sim().missions.progress();
    const mission = sim().missions.active();
    return prog && mission ? mission.steps[prog.stepIndex] : null;
  }

  /** The item id the hero carries for the current step (a deliver option), or null. */
  function carryItem() {
    const prog = sim().missions.progress();
    if (!prog || prog.stepIndex === 0 || prog.paused) return null;
    const opt = prog.options.find((o) => o.type === "deliver" && o.item);
    return opt ? opt.item : null;
  }

  /** What the hero is carrying for the current step, as words (or null). */
  function carrying() {
    const item = carryItem();
    return item ? G.Names.itemName(item) : null;
  }

  /** The profile (name, muslim) of a neighbour or guide agent. */
  function profileOf(A) {
    return KQ.Sim.NPC_PROFILE[A.id];
  }

  /** The 'Mission done! +N coins and a sticker' message for a completion result. */
  function rewardText(res) {
    const names = res.reward.stickers
      .map((id) => (KQ.Sim.STICKERS.find((s) => s.id === id) || {}).name)
      .filter(Boolean);
    return (
      "Mission done! +" +
      res.reward.coins +
      " coins" +
      (res.reward.bonus > 0 ? " (" + res.reward.bonus + " bonus!)" : "") +
      (names.length ? " and a sticker: " + names.join(", ") : "")
    );
  }

  /** Feedback for the small results: a side bonus, one option of a group, a gentle miss. */
  function applySmall(res) {
    if (res.side) {
      G.Audio.play("coin");
      G.UI.toast("Bonus done! A little extra at the end.", "gold", 2600);
    } else if (res.optionDone) {
      const p = sim().missions.progress();
      G.Audio.play("good");
      G.UI.toast("Got one! " + p.count + " of " + p.need + ". Any order is fine.", "good", 2600);
    } else {
      G.Audio.play("coin");
      const p = sim().missions.progress();
      G.UI.toast("Got it! " + p.count + " of " + p.need, "good", 2000);
    }
  }

  /** A mission is done: the coins go in the purse and the party starts (`lines` = the giver's thanks to show). */
  function complete(res, quiet) {
    sim().economy.add(res.reward.coins);
    if (quiet === true) return G.UI.toast(rewardText(res), "gold", 5600);
    G.UI.announce(rewardText(res));
    return G.Party.start(res, quiet === "talk" ? null : res.lines);
  }

  /**
   * Show feedback for a notify() result and return it unchanged. quiet: true = words at the top only; "talk" = the
   * giver says the thanks in a talk, so the party leaves them out.
   */
  function applyResult(res, quiet) {
    if (res && res.miss) G.UI.toast("Not here... keep looking around!", "hint", 2400);
    if (!res || !res.changed) return res;
    S().hudDirty = true;
    if (res.completed) {
      complete(res, quiet);
    } else if (res.stepDone) {
      G.Audio.play("good");
      G.UI.toast("Step done! Next: " + G.ShopHours.label(sim().missions.progress()), "good");
    } else if (!res.gate) applySmall(res);
    return res;
  }

  /**
   * Report a world event (talk, goto, buy, collect) to the mission machine and apply its result;
   * returns the result.
   */
  function notify(event, quiet) {
    const res = sim().missions.notify(event);
    if (res && event.type === "course") res.gate = true; // mission-course.js shows the count itself
    return applyResult(res, quiet);
  }

  /**
   * Open the offer dialogue for a mission; accepting starts it, 'Later' leaves it for another time.
   */
  function offer(A, mission) {
    const m = mission;
    G.Dialogue.open({
      id: A.id,
      name: A.name,
      muslim: profileOf(A).muslim,
      lines: m.intro,
      choices: [
        { label: "Waalaikumsalam! Yes", primary: true, onPick: () => accept(m, A) },
        { label: "Later" },
      ],
      onClose: () => G.Npcs.endTalk(A),
    });
  }

  /** Someone whose race was run today chats, and would love to see it again. */
  function offerAgain(A, m) {
    const best = sim().missions.bestOf(m.id);
    const time = best ? " Your best time is " + Math.round(best) + " seconds." : "";
    G.Dialogue.open({
      id: A.id,
      name: A.name,
      muslim: profileOf(A).muslim,
      lines: [chatLine(A), m.title + ", once more?" + time],
      choices: [
        { label: "Yes, again!", primary: true, onPick: () => accept(m, A) },
        { label: "Not now" },
      ],
      onClose: () => G.Npcs.endTalk(A),
    });
  }

  /**
   * Accept a mission in the sim, with a toast and sound (or the sim's gentle hint if it refuses,
   * e.g. during prayer).
   */
  function accept(m, A) {
    const res = sim().missions.accept(m.id);
    if (!res.ok) {
      G.UI.toast(res.hint, "hint");
      return;
    }
    G.Audio.play("good");
    G.UI.dismissToast("first-friend");
    const seen = sim().missions.completed().indexOf(m.id) !== -1;
    G.UI.toast((seen ? "Once more: " : "New mission: ") + m.title, "gold", 4200);
    const wait = G.ShopHours.waitOf(sim().missions.progress());
    if (wait) G.UI.toast("The shop opens at " + wait.at + ". No hurry!", "hint", 4200);
    if (m.beat) G.UI.toast("Beat the bubble for a bonus. No rush, though!", "hint", 4200);
    S().hudDirty = true;
    if (A) G.Moves.pointWay(A);
  }

  /** Open a plain dialogue with an NPC and release them from the talk when it closes. */
  function say(A, lines) {
    G.Dialogue.open({
      id: A.id,
      name: A.name,
      muslim: profileOf(A).muslim,
      lines,
      onClose: () => G.Npcs.endTalk(A),
    });
  }

  /** The NPC's next small-talk line, cycling through their lines on repeat visits. */
  function chatLine(A) {
    chat[A.id] = (chat[A.id] || 0) + 1;
    G.Hi.noteTalk(A.id); // small talk is a friendly hello too
    const line = KQ.Sim.Missions.chatLine(A.id, chat[A.id] - 1);
    return Array.isArray(line) ? line.join(" ") : line;
  }

  /**
   * Talk to an NPC for the active step: notify the sim, and say its reply or the completion lines.
   */
  function stepTalk(A, opt) {
    const res = notify({ type: opt.type, target: A.id, item: opt.item }, "talk");
    if (opt.type === "deliver") G.Moves.handOver(A, opt.item);
    const lines = res.completed
      ? KQ.Sim.Missions.completionLines(res.mission, A.id)
      : [KQ.Sim.Missions.stepReply(A.id, res.line)];
    say(A, lines.length ? lines : ["Terima kasih!"]);
  }

  /** A quick step (Push!): no dialogue page, the neighbour calls out and the count goes up. */
  function quickStep(A, prog) {
    const calls = ["Heave!", "Heave-ho!", "Almost there!", "Yes! It moves!"];
    const res = notify({ type: prog.type, target: A.id });
    G.Greetings.say(A.id, calls[Math.min(prog.count, calls.length - 1)], 0, 1.6);
    G.Npcs.wave(A, 1.2);
    G.Audio.play("tap");
    if (res.stepDone) G.Greetings.say(A.id, "Hooray! It's moving!", 1.2, 2.4);
  }

  /** Is this option a talk or a delivery to this person? */
  function isStepFor(opt, npcId) {
    return (opt.type === "talk" || opt.type === "deliver") && opt.target === npcId;
  }

  /** Start a conversation with an NPC agent. */
  function talk(A) {
    const m = sim().missions;
    const prog = m.progress();
    const paused = m.isPausedNow();
    if (prog && prog.quick && prog.target === A.id && prog.type === "talk" && !paused) {
      return quickStep(A, prog);
    }
    const opt = prog ? prog.options.find((o) => isStepFor(o, A.id)) : null;
    G.Npcs.startTalk(A);
    const P = S().player;
    P.heading = Math.atan2(A.x - P.pos.x, A.z - P.pos.z);
    G.Player.sync(P);
    const isStepTarget = Boolean(opt);
    if (isStepTarget && !paused) return stepTalk(A, opt);
    const giver = m.offerFor(A.id);
    if (paused && (giver || isStepTarget)) {
      return say(A, ["It's prayer time. Let's pray first, then carry on, InsyaAllah!"]);
    }
    if (!prog && giver) return offer(A, giver);
    const active = m.active();
    if (active && KQ.Sim.Flex.giversOf(active).indexOf(A.id) !== -1) return say(A, active.reminder);
    const again = prog || paused ? null : m.againFor(A.id);
    if (again) return offerAgain(A, again);
    say(A, [chatLine(A)]);
  }

  /** Proximity "goto" steps (and the world-bound verbs: ride and escort are checked by MissionSteps). */
  function checkGoto() {
    const prog = sim().missions.progress();
    if (!prog || prog.paused) return;
    const hero = S().player.pos;
    prog.options.forEach(function (o) {
      const poi = o.type === "goto" ? S().world.pois[o.target] : null;
      if (poi && U.dist(hero.x, hero.z, poi.pos.x, poi.pos.z) <= Math.max(poi.radius, 3)) {
        notify({ type: "goto", target: o.target });
      }
    });
  }

  /** The hero picked up a collectible (can or litter): remove it and notify the collect step. */
  function pickup(item) {
    G.Collectibles.take(S().collect, item);
    const target = COLLECT_AT[item.kind] || "park";
    G.Audio.play("tap");
    notify({ type: "collect", target, item: item.kind });
  }

  /** Stars over the heads of neighbours who have a mission to give. */
  function syncStars() {
    const m = sim().missions;
    const free = !m.active() && !m.isPausedNow() && !G.ShopVisit.open();
    const givers = free ? m.available().flatMap((x) => KQ.Sim.Flex.giversOf(x)) : [];
    S().npcs.agents.forEach(function (A) {
      const praying = Boolean(A.goal && A.goal.kind === "pray");
      G.Markers.starFor(S().markers, A).visible =
        !A.hidden && !praying && givers.indexOf(A.id) !== -1;
    });
  }

  /** The nearest of the live options that point at a place or a person: { x, z } or null. */
  function nearestOption(prog) {
    const hero = S().player.pos;
    let best = null;
    prog.options.forEach(function (o) {
      const at = optionPos(o, prog);
      const d = at ? U.dist(hero.x, hero.z, at.x, at.z) : Infinity;
      if (at && (!best || d < best.d)) best = { x: at.x, z: at.z, d };
    });
    return best;
  }

  /** The steps on the move know their own place: a gate, a ride, a runaway, a passenger. */
  const GO = {
    mount: (o) => G.MissionCourse.target(o),
    course: (o) => G.MissionCourse.target(o),
    chase: () => G.MissionChase.target(),
    lift: (o) => G.MissionLift.target(o),
  };

  /** Where one option is: a neighbour, a place, today's hidden spot (once hinted) or the nearest pick-up. */
  function optionPos(o, prog) {
    const world = S().world;
    if (GO[o.type]) return GO[o.type](o);
    if (o.type === "find")
      return prog.pick && world.pois[prog.pick] ? poiPos(world.pois[prog.pick]) : null;
    if (o.markerKind === "npc") return npcPos(o.target);
    const poi = world.pois[o.target] || gameThere(o, world) || trainThere(o, world);
    return poi ? poiPos(poi) : null;
  }

  /** Things to do that are not places themselves: where the way to each leads. */
  const DO_AT = [
    [/^play_(raft|racer)$/, "water_park"],
    [/^play_birds$/, "bird_tower"],
    [/^play_/, "playground_483"],
    [/^bowling$/, "east_bowling"],
    [/^arcade_/, "east_arcade"],
    [/^maze_flag$/, "pasir_maze"],
  ];

  /** The place of a ride or a game ("take" play_raft, bowling ...), or null. */
  function gameThere(o, world) {
    const row = o.type === "take" && DO_AT.find((r) => r[0].test(o.target));
    return (row && world.pois[row[1]]) || null;
  }

  /** A "take" step to another holy city's station points at the station here: that is where the ride begins. */
  function trainThere(o, world) {
    if (o.type !== "take" || !world.city) return null;
    const R = KQ.WorldParts.RAIL;
    const city = world.city();
    const cable = ["cable_makkah", "taif_station"];
    if (cable.indexOf(o.target) !== -1) return world.pois[cable[city === "taif" ? 1 : 0]] || null;
    const far = [R.makkah, R.madinah].some((r) => r.id === o.target);
    return far && R[city] ? world.pois[R[city].id] : null;
  }

  /** A place's { x, z }. */
  function poiPos(poi) {
    return { x: poi.pos.x, z: poi.pos.z };
  }

  /** Where a neighbour is, or the door of the place they are indoors at. */
  function npcPos(id) {
    const A = S().npcs.byId[id];
    if (A && !A.hidden) return { x: A.x, z: A.z };
    const home = A && A.goal && A.goal.home ? S().world.pois[A.goal.home] : null;
    if (home) return poiPos(home);
    return A ? { x: A.x, z: A.z } : null;
  }

  /** World position of the active mission target ({x, z, y}) or null. */
  function targetPos() {
    const prog = sim().missions.progress();
    if (!prog || prog.paused) return null;
    if (prog.type === "collect") {
      const hero = S().player.pos;
      const items = G.Collectibles.available(S().collect).sort(
        (a, b) => U.dist(hero.x, hero.z, a.x, a.z) - U.dist(hero.x, hero.z, b.x, b.z),
      );
      if (items[0]) return { x: items[0].x, z: items[0].z };
    }
    const best = nearestOption(prog);
    return best ? { x: best.x, z: best.z } : null;
  }

  G.MissionFlow = {
    talk,
    accept,
    npcPos,
    notify,
    checkGoto,
    pickup,
    syncStars,
    targetPos,
    carrying,
    carryItem,
    applyResult,
    activeStep,
    stepTarget: (hero) => G.MissionSteps.stepTarget(hero),
    pressStep: (t) => G.MissionSteps.pressStep(t),
  };
})((window.KQ = window.KQ || {}));
