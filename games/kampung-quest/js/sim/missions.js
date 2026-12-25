/* ============================================================================
 * FILE: missions.js
 * PURPOSE: Mission state machine: accept, step matching from world events, rewards,
 *          pause while a prayer is blocking, snapshot/restore.
 * BUSINESS CONTEXT: AC-11 and business rule 2: when a prayer is due, new mission
 *   progress pauses (accepting AND progressing); the active mission is kept and
 *   resumes after the prayer. There is no fail state - missions can be abandoned
 *   and re-accepted at any time.
 *   Event contract for notify(): { type: goto|talk|buy|deliver|collect|greet|mount|course|chase|lift, target: poi/npc id,
 *   item?: string, count?: number, who?: string (a person's id: a counted step takes each once) }.
 * DEPENDENCIES: missions-data.js, missions-more.js, missions-flex.js (+ missions-sg / -hajj), missions-go.js, course.js (KQ.Sim.MISSIONS, MISSIONS_FLEX, STICKERS, CHAT).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/missions.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  const Flex = KQ.Sim.Flex;
  const MISSIONS = KQ.Sim.MISSIONS.concat(KQ.Sim.MISSIONS_FLEX || []);
  const STICKERS = KQ.Sim.STICKERS;
  const PAUSED_HINT = "It's prayer time - let's pray first, then carry on, InsyaAllah!";
  /** Steps whose target is a neighbour or guide (everything else points at a place). */
  const NPC_STEP_TYPES = ["talk", "deliver"];

  /** Find a mission definition by id, or null for an unknown id. */
  function missionById(id) {
    return MISSIONS.find((m) => m.id === id) || null;
  }

  /** The game day the tracker plays on (a whole number from the host, 1 when it gives none). */
  function today(M) {
    const d = typeof M.today === "function" ? Number(M.today()) : 1;
    return Number.isFinite(d) ? Math.floor(d) : 1;
  }

  /** Every mission of this tracker's region, whether or not the world has its places. */
  function inRegion(M) {
    return MISSIONS.filter((m) => (m.region || "kampung") === M.region && (M.flex || !m.flex));
  }

  /**
   * The missions this tracker can offer: those of its region (default the kampung) whose places
   * exist in this world (a mission may list `needs`, e.g. a camel yard another build adds).
   */
  function offered(M) {
    const has = typeof M.hasPoi === "function" ? M.hasPoi : () => true;
    return inRegion(M).filter((m) => (m.needs || []).every((id) => has(id)));
  }

  /** The course a mission's stars are timed on, or null. */
  const courseOf = (m) => (m.medal && KQ.Sim.COURSES ? KQ.Sim.COURSES[m.medal] || null : null);

  /** Has this mission been done (a repeatable one: done on today's game day)? */
  function isDone(M, m) {
    return m.repeat ? M.plays[m.id] === today(M) : M.completed.indexOf(m.id) !== -1;
  }

  /** Is this mission on offer today (an everyday one always; a rotating one when it is picked)? */
  function onOffer(M, m, picks) {
    return !m.daily || M.allDay || Boolean(picks[m.id]);
  }

  /** Is this a real sticker id? Unknown ids are never stored (untrusted save input). */
  function stickerKnown(id) {
    return STICKERS.some((s) => s.id === id);
  }

  /** Missions pause while the host flag is set or a prayer is blocking (business rule 2). */
  function isPaused(M) {
    return M.paused || (typeof M.isPaused === "function" && Boolean(M.isPaused()));
  }

  /** The step the active mission is waiting on, or null when none is active. */
  function currentStep(M) {
    const mission = M.active ? missionById(M.active.id) : null;
    return mission ? mission.steps[M.active.step] : null;
  }

  /** Missions that could be started now: on offer today, not done, not the active one. */
  function available(M) {
    const picks = Flex.picksFor(inRegion(M), today(M));
    return offered(M).filter(
      (m) => m.id !== (M.active && M.active.id) && !isDone(M, m) && onOffer(M, m, picks),
    );
  }

  /** The missions the board shows: the everyday ones, today's picks, and anything done or active. */
  function board(M) {
    const picks = Flex.picksFor(inRegion(M), today(M));
    return offered(M).filter(
      (m) => onOffer(M, m, picks) || isDone(M, m) || (M.active !== null && M.active.id === m.id),
    );
  }

  /** Does this person give the mission? */
  const gives = (m, npcId) => Flex.giversOf(m).indexOf(npcId) !== -1;

  /** The mission this person would offer now: the one the player came for, theirs, or one they may also give. */
  function offerFor(M, npcId) {
    const mine = available(M).filter((m) => gives(m, npcId));
    const pick = (test) => mine.find(test);
    return pick((m) => m.id === M.wanted) || pick((m) => m.giver === npcId) || mine[0] || null;
  }

  /** A race or ride of this person that was done today and can be run again for a better time, or null. */
  function againFor(M, npcId) {
    const mine = offered(M).filter((m) => m.again && gives(m, npcId) && isDone(M, m));
    return mine.find((m) => m.id === M.wanted) || mine[0] || null;
  }

  /** Remember where the hidden thing of a "find" step is today (the same all day). */
  function enter(M) {
    const step = currentStep(M);
    M.active.pick =
      step && step.type === "find" ? Flex.pickSpot(step.spots, today(M), M.active.id) : null;
  }

  /** The refusal for a mission that cannot start, or null. */
  function refusal(M, id) {
    if (isPaused(M)) return PAUSED_HINT;
    const mission = missionById(id);
    if (!mission || offered(M).indexOf(mission) === -1) return "I don't know that mission.";
    if (isDone(M, mission) && !mission.again)
      return mission.repeat
        ? "You did this one today - come back tomorrow!"
        : "You already did this one - well done!";
    if (!onOffer(M, mission, Flex.picksFor(inRegion(M), today(M))))
      return "That one is for another day.";
    return M.active ? "Let's finish your current mission first." : null;
  }

  /** Start a mission and hand back its intro; refuses politely while paused, done, unknown or another is active. */
  function accept(M, id) {
    const no = refusal(M, id);
    if (no) return { ok: false, hint: no };
    const mission = missionById(id);
    M.active = { id, step: 0, count: 0, clock: 0, idle: 0, nudged: false };
    M.active.done = [];
    M.active.sub = {};
    M.active.side = false;
    M.wanted = null;
    enter(M);
    return { ok: true, mission, lines: mission.intro.slice() };
  }

  /** Does a world event satisfy this step (same type and target, and the same item when both name one)? */
  function stepMatches(step, event) {
    if (!step || !event || step.type !== event.type || step.target !== event.target) return false;
    return !step.item || !event.item || step.item === event.item;
  }

  /** Does an event satisfy this option (a "find" step only matches the spot hidden today)? */
  function optionMatches(M, opt, event) {
    if (opt.type === "find") return event.type === "find" && event.target === M.active.pick;
    return stepMatches(opt, event);
  }

  /** The index of the first undone option of the current step that the event satisfies, or -1. */
  function matchOption(M, step, event) {
    const opts = Flex.optionsOf(step);
    const group = Flex.isGroup(step);
    for (let i = 0; i < opts.length; i += 1) {
      const skip = group && M.active.done.indexOf(i) !== -1;
      if (!skip && optionMatches(M, opts[i], event)) return i;
    }
    return -1;
  }

  /** The sticker id for a prayer's star. */
  function prayerStickerId(name) {
    return "prayer_" + name;
  }

  /**
   * The reward for finishing a prayer or a qada: the prayer's star sticker and NEVER coins (owner
   * decision: worship does not earn in-game money). Returns `{ coins: 0, newSticker }`.
   */
  function awardPrayer(M, name) {
    return { coins: 0, newSticker: grantStickers(M, [prayerStickerId(name)]).length === 1 };
  }

  /** Add known stickers the hero does not own yet, returning only the newly added ones. */
  function grantStickers(M, ids) {
    const added = [];
    ids.forEach(function (id) {
      if (stickerKnown(id) && M.stickers.indexOf(id) === -1) {
        M.stickers.push(id);
        added.push(id);
      }
    });
    return added;
  }

  /** The stars for the run that just ended (without a clock, done is three), and whether it beat an older best time. */
  function rate(M, mission) {
    const def = courseOf(mission);
    if (!def) return { stars: 3, secs: null, best: null, record: false };
    const secs = Math.max(1, Math.round(M.active.clock * 10) / 10);
    const before = M.best[mission.id] || null;
    const record = before === null || secs < before;
    if (record) M.best[mission.id] = secs;
    const three = (time) => KQ.Sim.Course.stars(def, time) === 3;
    return {
      stars: KQ.Sim.Course.stars(def, secs),
      gold: three(secs) && !(before && three(before)),
      secs,
      best: before,
      record: record && before !== null,
    };
  }

  /** Coins for a mission done again on the same day (the fun is the time, not the purse). */
  const AGAIN_COINS = 2;
  /** Extra coins for the first time a timed course earns three stars. */
  const STAR_COINS = 3;

  /** Finish the active mission: record it, grant the reward stickers and describe the result for the UI. */
  function complete(M, mission) {
    const fast = Boolean(mission.beat) && M.active.clock <= mission.beat.secs;
    const sideCoins = M.active.side && mission.side ? mission.side.coins || 0 : 0;
    const run = rate(M, mission);
    const base = isDone(M, mission) ? AGAIN_COINS : mission.reward.coins;
    M.active = null;
    if (M.completed.indexOf(mission.id) === -1) M.completed.push(mission.id);
    if (mission.repeat) M.plays[mission.id] = today(M);
    const newStickers = grantStickers(M, mission.reward.stickers);
    const bonus = (fast ? mission.beat.coins : 0) + (run.gold ? STAR_COINS : 0);
    return {
      changed: true,
      stepDone: true,
      completed: true,
      mission,
      run,
      reward: {
        coins: base + bonus + sideCoins,
        stickers: newStickers,
        bonus,
        side: sideCoins,
      },
      lines: mission.thanks.slice(),
    };
  }

  /** Does the clock of a timed course run? From its first checkpoint on. */
  function clockRuns(M) {
    const step = currentStep(M);
    return Boolean(step && step.timed && M.active.count > 0);
  }

  /** The clock of the course under way: { secs, three, two } (its star times), or null. */
  function runClock(M) {
    const mission = M.active ? missionById(M.active.id) : null;
    const def = mission && clockRuns(M) ? courseOf(mission) : null;
    return def ? Object.assign({ secs: M.active.clock }, KQ.Sim.Course.times(def)) : null;
  }

  /**
   * Count free-play seconds on the active mission: the "beat the bubble" clock (only a mission with
   * one uses it) and the quiet-time clock. Paused time never counts and nothing is ever lost:
   * returns "nudge" once (a hint is due) or "park" (a mission left untouched for a long while is put
   * back on the shelf, still on offer), else null. `waiting` = the shop the step needs is shut: that counts for neither.
   */
  function tick(M, dt, waiting) {
    const mission = M.active ? missionById(M.active.id) : null;
    if (!mission || isPaused(M) || waiting || !(dt > 0)) return null;
    if (mission.beat || clockRuns(M)) M.active.clock += dt;
    M.active.idle += dt;
    if (M.active.idle >= Flex.PARK_SECS && !mission.beat) {
      M.active = null;
      return "park";
    }
    if (M.active.idle < Flex.NUDGE_SECS || M.active.nudged) return null;
    M.active.nudged = true;
    return "nudge";
  }

  /** Seconds left of the bubble bonus for the active mission, or null when it has none. */
  function bubbleLeft(M) {
    const mission = M.active ? missionById(M.active.id) : null;
    if (!mission || !mission.beat) return null;
    return Math.max(0, mission.beat.secs - M.active.clock);
  }

  /**
   * Is this a repeat hello to a person already counted for this step? A counted step ("Say hi to 5
   * people") takes each person (`event.who`, an id) once, so greeting the same neighbour five times
   * does not finish it. An event with no `who` always counts. Remembers the person otherwise.
   */
  function repeatPerson(M, step, event) {
    if (event.who === undefined || event.who === null || !(step.count > 1)) return false;
    const seen = M.active.seen || (M.active.seen = []);
    if (seen.indexOf(event.who) !== -1) return true;
    seen.push(event.who);
    return false;
  }

  /** Progress was made: the quiet-time clock starts again. */
  function touch(M) {
    M.active.idle = 0;
    M.active.nudged = false;
  }

  /** Move to the next step (or finish the mission) and describe it. */
  function advance(M, mission, line) {
    const A = M.active;
    A.step += 1;
    A.count = 0;
    A.seen = null;
    A.done = [];
    A.sub = {};
    touch(M);
    if (A.step >= mission.steps.length) return complete(M, mission);
    enter(M);
    return { changed: true, stepDone: true, completed: false, mission, line: line || null };
  }

  /** How many a counted event adds (at least one). */
  function gain(event) {
    return Number.isFinite(event.count) && event.count > 0 ? Math.floor(event.count) : 1;
  }

  /** A plain (not grouped) step took an event: count it, and advance when it is complete. */
  function progressPlain(M, mission, step, event) {
    M.active.count = Math.min(step.count || 1, M.active.count + gain(event));
    if (M.active.count < (step.count || 1)) {
      touch(M);
      return { changed: true, stepDone: false, completed: false, mission };
    }
    return advance(M, mission, step.line);
  }

  /** One option of a group took an event: count it, mark it done, and advance when `need` are done. */
  function progressGroup(M, mission, step, idx, event) {
    const A = M.active;
    const opt = step.steps[idx];
    A.sub[idx] = Math.min(opt.count || 1, (A.sub[idx] || 0) + gain(event));
    touch(M);
    if (A.sub[idx] < (opt.count || 1))
      return { changed: true, stepDone: false, completed: false, mission };
    A.done.push(idx);
    if (A.done.length < Flex.groupNeed(step))
      return {
        changed: true,
        stepDone: false,
        completed: false,
        mission,
        optionDone: true,
        line: opt.line || null,
      };
    return advance(M, mission, opt.line || step.line);
  }

  /** Did the event hit the mission's optional side choice (once)? Marks it when it did. */
  function takeSide(M, mission, event) {
    if (!mission.side || M.active.side || !stepMatches(mission.side, event)) return false;
    M.active.side = true;
    touch(M);
    return true;
  }

  /** A gentle "not here" for a find step: the event named one of its spots but not today's. */
  function missResult(M, step, event) {
    const spots = step.type === "find" ? step.spots : null;
    const miss = Boolean(spots) && event.type === "find" && spots.indexOf(event.target) !== -1;
    return { changed: false, stepDone: false, completed: false, miss };
  }

  /** Feed a world event to the active mission; advances a step (counting collects) and completes it on the last one. */
  function notify(M, event) {
    const none = { changed: false, stepDone: false, completed: false };
    const step = currentStep(M);
    if (!step || !event || isPaused(M)) return none;
    const mission = missionById(M.active.id);
    const side = takeSide(M, mission, event);
    const idx = matchOption(M, step, event);
    const opt = idx < 0 ? null : Flex.optionsOf(step)[idx];
    if (!opt || repeatPerson(M, opt, event)) {
      return side
        ? {
            changed: true,
            stepDone: false,
            completed: false,
            mission,
            side: true,
            line: mission.side.line || null,
          }
        : missResult(M, step, event);
    }
    const res = Flex.isGroup(step)
      ? progressGroup(M, mission, step, idx, event)
      : progressPlain(M, mission, step, event);
    return side ? Object.assign(res, { side: true }) : res;
  }

  /** One option of the current step as the tracker view shows it. */
  function optionView(M, opt, index, have) {
    return {
      index,
      type: opt.type,
      target: opt.target,
      item: opt.item || null,
      label: opt.label,
      verb: opt.verb || null,
      quick: Boolean(opt.quick),
      who: opt.who || null,
      count: have,
      need: opt.count || 1,
      spots: opt.spots || null,
      at: opt.at || null,
      from: opt.from || null,
      r: opt.r || null,
      ride: opt.ride || null,
      markerKind: NPC_STEP_TYPES.indexOf(opt.type) === -1 ? "poi" : "npc",
    };
  }

  /** The options of the current step that are not done yet, as views. */
  function liveOptions(M, step) {
    const group = Flex.isGroup(step);
    return Flex.optionsOf(step)
      .map((opt, i) => optionView(M, opt, i, group ? M.active.sub[i] || 0 : M.active.count))
      .filter((v) => !(group && M.active.done.indexOf(v.index) !== -1));
  }

  /** The tracker view of the active mission (title, step index and count, label), or null when idle. */
  function progress(M) {
    const step = currentStep(M);
    if (!step) return null;
    const mission = missionById(M.active.id);
    const group = Flex.isGroup(step);
    const opts = liveOptions(M, step);
    const first = opts[0];
    const hinted = M.active.idle >= Flex.NUDGE_SECS;
    return {
      id: mission.id,
      title: mission.title,
      stepIndex: M.active.step,
      stepCount: mission.steps.length,
      count: group ? M.active.done.length : M.active.count,
      need: group ? Flex.groupNeed(step) : step.count || 1,
      type: first.type,
      target: first.target,
      label: step.label,
      item: first.item,
      verb: first.verb,
      quick: first.quick,
      who: first.who,
      markerKind: first.markerKind,
      paused: isPaused(M),
      group,
      options: opts,
      hinted,
      pick: hinted ? M.active.pick : null,
      spot: M.active.pick || null,
      follow: step.follow || null,
      passed: step.type === "course" ? (M.active.seen || []).slice() : null,
      side: mission.side ? { label: mission.side.label, done: M.active.side } : null,
    };
  }

  /**
   * Does this NPC have something to say about a mission right now? True when they can give a
   * mission (none is active) or when the active step is to talk to / deliver to them.
   */
  function wantsTalk(M, npcId) {
    if (!M.active) return offerFor(M, npcId) !== null;
    const step = currentStep(M);
    return Boolean(
      step &&
        liveOptions(M, step).some(
          (o) => NPC_STEP_TYPES.indexOf(o.type) !== -1 && o.target === npcId,
        ),
    );
  }

  /** Whole game days only, for known repeatable missions (untrusted save input). */
  function cleanPlays(raw) {
    const out = {};
    const src = raw && typeof raw === "object" ? raw : {};
    Object.keys(src).forEach(function (id) {
      const mission = missionById(id);
      const day = Math.floor(Number(src[id]));
      if (mission && mission.repeat && day >= 1) out[id] = day;
    });
    return out;
  }

  /** Seconds between one and an hour, or null. */
  function cleanSecs(raw) {
    const n = Number(raw);
    return Number.isFinite(n) && n >= 1 && n <= 3600 ? Math.round(n * 10) / 10 : null;
  }

  /** Best times of known timed missions (untrusted save input). */
  function cleanBest(raw) {
    const out = {};
    const src = raw && typeof raw === "object" ? raw : {};
    Object.keys(src).forEach(function (id) {
      const mission = missionById(id);
      const secs = cleanSecs(src[id]);
      if (mission && courseOf(mission) && secs) out[id] = secs;
    });
    return out;
  }

  /**
   * Clean a mission-tracker snapshot read from storage: unknown ids and bad counts are dropped.
   * @param {*} raw untrusted value parsed from localStorage
   * @returns {object} a snapshot that is safe to hand to the tracker
   */
  // TRUST_BOUNDARY: localStorage -> mission tracker (untrusted; unknown ids and counts are dropped)
  function sanitizeSnapshot(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const unique = (list, known) =>
      (Array.isArray(list) ? list : []).filter((id, i, all) => known(id) && all.indexOf(id) === i);
    const completed = unique(
      src.completed,
      (id) => typeof id === "string" && Boolean(missionById(id)),
    );
    const stickers = unique(src.stickers, (id) => typeof id === "string" && stickerKnown(id));
    const clean = { active: cleanActive(src.active, completed), completed, stickers };
    const plays = cleanPlays(src.plays);
    if (Object.keys(plays).length) clean.plays = plays;
    const best = cleanBest(src.best);
    if (Object.keys(best).length) clean.best = best;
    return clean;
  }

  /** The saved group progress of an active step, clamped into range: { done: [...], sub: {...} }. */
  function cleanGroup(raw, step) {
    const opts = Flex.optionsOf(step);
    const done = indexSet(Array.isArray(raw.done) ? raw.done : [], opts.length);
    const sub = {};
    const saved = raw.sub && typeof raw.sub === "object" ? raw.sub : {};
    opts.forEach(function (opt, i) {
      const n = Math.floor(Number(saved[i])) || 0;
      if (n > 0 && done.indexOf(i) === -1) sub[i] = Math.min((opt.count || 1) - 1, n);
    });
    return { done, sub };
  }

  /** Whole, distinct indexes below `limit`. */
  function indexSet(list, limit) {
    const out = [];
    list.forEach(function (v) {
      const n = Math.floor(Number(v));
      if (Number.isInteger(n) && n >= 0 && n < limit && out.indexOf(n) === -1) out.push(n);
    });
    return out;
  }

  /** The lowest whole number that is not in the list. */
  function firstMissing(list) {
    let n = 0;
    while (list.indexOf(n) !== -1) n += 1;
    return n;
  }

  /** Validate a saved active mission: known id, not already done, step and count clamped into range. */
  function cleanActive(raw, completed) {
    const mission =
      raw && typeof raw === "object" && typeof raw.id === "string" ? missionById(raw.id) : null;
    if (!mission || (!mission.repeat && completed.indexOf(mission.id) !== -1)) return null;
    const stepIndex = Math.min(
      mission.steps.length - 1,
      Math.max(0, Math.floor(Number(raw.step)) || 0),
    );
    const step = mission.steps[stepIndex];
    const need = Flex.isGroup(step) ? 1 : step.count || 1;
    const count = Math.min(need - 1, Math.max(0, Math.floor(Number(raw.count)) || 0));
    const out = { id: mission.id, step: stepIndex, count };
    if (raw.side === true) out.side = true;
    if (courseOf(mission) && cleanSecs(raw.clock)) out.clock = cleanSecs(raw.clock);
    if (step.type === "course") {
      const seen = indexSet(Array.isArray(raw.seen) ? raw.seen : [], need);
      while (seen.length < count) seen.push(firstMissing(seen)); // a save from before the places were kept
      out.seen = seen.slice(0, count);
    }
    if (!Flex.isGroup(step)) return out;
    const group = cleanGroup(raw, step);
    if (group.done.length) out.done = group.done;
    if (Object.keys(group.sub).length) out.sub = group.sub;
    return out;
  }

  /** Load a saved mission snapshot into the tracker after cleaning it. */
  function restore(M, raw) {
    const clean = sanitizeSnapshot(raw);
    const base = { clock: 0, idle: 0, nudged: false, done: [], sub: {}, side: false };
    M.active = clean.active ? Object.assign(base, clean.active) : null;
    M.completed = clean.completed;
    M.stickers = clean.stickers;
    M.plays = clean.plays || {};
    M.best = clean.best || {};
    if (M.active) enter(M);
  }

  /** The raw tracker state for the options given. */
  function newTracker(opts) {
    return {
      active: null,
      completed: [],
      stickers: [],
      plays: {},
      best: {},
      wanted: null,
      allDay: false,
      flex: opts.flex !== false,
      today: opts.today,
      paused: Boolean(opts.paused),
      isPaused: opts.isPaused,
      region: opts.region || (typeof KQ.region === "string" ? KQ.region : "kampung"),
      hasPoi: opts.hasPoi,
    };
  }

  /** The saved shape of the tracker (the clocks are not saved). */
  function snapshot(M) {
    const a = M.active;
    const out = {
      active: a ? { id: a.id, step: a.step, count: a.count } : null,
      completed: M.completed.slice(),
      stickers: M.stickers.slice(),
    };
    if (a && a.done.length) out.active.done = a.done.slice();
    if (a && Object.keys(a.sub).length) out.active.sub = Object.assign({}, a.sub);
    if (a && a.side) out.active.side = true;
    if (a && currentStep(M).type === "course" && a.count) out.active.seen = (a.seen || []).slice();
    if (a && a.clock >= 1 && courseOf(missionById(a.id))) out.active.clock = Math.round(a.clock);
    if (Object.keys(M.best).length) out.best = Object.assign({}, M.best);
    if (Object.keys(M.plays).length) out.plays = Object.assign({}, M.plays);
    return out;
  }

  /** The part of the tracker for giving and timing (PLAY-035). */
  function goApi(M) {
    return {
      againFor: (npcId) => againFor(M, npcId),
      /** The mission the player goes to a giver for: it is offered first there. */
      wanted: () => M.wanted,
      want(id) {
        M.wanted = id;
      },
      runClock: () => runClock(M),
      bestOf: (id) => M.best[id] || null,
    };
  }

  /**
   * Create the mission tracker.
   * @param {{paused?:boolean, isPaused?:Function, region?:string, hasPoi?:Function, today?:Function, flex?:boolean}} [options]
   *   isPaused is polled on every call (typically () => prayer.isBlockingMissions()); region picks
   *   the missions offered (default KQ.region); hasPoi(id) says whether the world has a place;
   *   flex:false leaves out the PLAY-019 missions (the older catalogue alone); today() is the game day (rotating missions and daily replays follow it).
   */
  function create(options) {
    const M = newTracker(options || {});
    return Object.assign(goApi(M), {
      available: () => available(M),
      /** Every mission this region offers (done or not). */
      offered: () => offered(M),
      /** What the board shows: everyday missions, today's picks, and what is done or active. */
      board: () => board(M),
      offerFor: (npcId) => offerFor(M, npcId),
      isDone: (id) => Boolean(missionById(id)) && isDone(M, missionById(id)),
      /** QA switch: offer every rotating mission today. */
      setAllDay(on) {
        M.allDay = Boolean(on);
      },
      today: () => today(M),
      tick: (dt, waiting) => tick(M, dt, waiting),
      bubbleLeft: () => bubbleLeft(M),
      accept: (id) => accept(M, id),
      active: () => (M.active ? missionById(M.active.id) : null),
      notify: (event) => notify(M, event),
      progress: () => progress(M),
      abandon() {
        const had = Boolean(M.active);
        M.active = null;
        return had;
      },
      setPaused(value) {
        M.paused = Boolean(value);
      },
      isPausedNow: () => isPaused(M),
      wantsTalk: (npcId) => wantsTalk(M, npcId),
      completed: () => M.completed.slice(),
      stickers: () => M.stickers.slice(),
      grantSticker: (id) => grantStickers(M, [id]).length === 1,
      awardPrayer: (name) => awardPrayer(M, name),
      snapshot: () => snapshot(M),
      restore: (raw) => restore(M, raw),
    });
  }

  /** Small-talk line for an NPC (cycles through its lines by `index`). */
  function chatLine(npcId, index) {
    const lines = Object.prototype.hasOwnProperty.call(KQ.Sim.CHAT, npcId)
      ? KQ.Sim.CHAT[npcId]
      : null;
    if (!lines) return KQ.Sim.SALAM.greet;
    const n = Number.isFinite(index) ? Math.abs(Math.floor(index)) : 0;
    return lines[n % lines.length];
  }

  /** A neighbour's display name ("Atuk"), or their id when unknown. */
  function npcName(npcId) {
    const profile = KQ.Sim.NPC_PROFILE && KQ.Sim.NPC_PROFILE[npcId];
    return profile ? profile.name : npcId;
  }

  /**
   * What a neighbour says to a finished talk / deliver step with no authored line: a Malay thank-you
   * for Muslim neighbours, plain English for the others (never a salam reply the hero did not earn).
   */
  function fallbackReply(npcId) {
    const profile = KQ.Sim.NPC_PROFILE && KQ.Sim.NPC_PROFILE[npcId];
    return profile && profile.muslim ? "Terima kasih!" : "Thank you!";
  }

  /** The target neighbour's reply to a talk / deliver step: its authored line, else the profile fallback. */
  function stepReply(npcId, line) {
    return line || fallbackReply(npcId);
  }

  /**
   * The pages shown when the LAST step of a mission (a talk / deliver to `targetId`) completes it:
   * the target's own authored reply first, then the giver's thanks, each attributed to the giver
   * ("Atuk says: ...") when the giver is not the one standing there.
   */
  function completionLines(mission, targetId) {
    const last = mission.steps[mission.steps.length - 1];
    if (mission.giver === targetId) return (last.line ? [last.line] : []).concat(mission.thanks);
    const prefix = npcName(mission.giver) + " says: ";
    return [stepReply(targetId, last.line)].concat(mission.thanks.map((t) => prefix + t));
  }

  /**
   * The child's reply button for a line: 'Thank you!' to a Waalaikumsalam (never a second salam),
   * 'Waalaikumsalam!' to an Assalamualaikum, "You're welcome!" to a thank-you, else a friendly
   * 'Thank you!' (Muslim neighbour) / 'Hello!'.
   */
  function replyLabel(line, muslim) {
    const text = String(line).toLowerCase();
    if (text.indexOf("waalaikumsalam") === 0) return "Thank you!";
    if (text.indexOf("assalamualaikum") === 0) return "Waalaikumsalam!";
    if (/thank|terima kasih|jazakallah/.test(text)) return "You're welcome!";
    return muslim ? "Thank you!" : "Hello!";
  }

  KQ.Sim.Missions = {
    create,
    chatLine,
    sanitizeSnapshot,
    stepReply,
    completionLines,
    replyLabel,
    prayerSticker: prayerStickerId,
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
