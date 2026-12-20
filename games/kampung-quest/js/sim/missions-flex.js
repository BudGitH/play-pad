/* ============================================================================
 * FILE: missions-flex.js
 * PURPOSE: The pure helpers behind the "less rigid" missions (PLAY-019): steps that can be done in
 *          any order or in more than one way ("any" groups), optional side choices, a hidden spot
 *          that changes by the day ("find" steps), the day's rotating picks, who may offer a
 *          mission, and the data builders the new mission files share.
 * BUSINESS CONTEXT: features/kampung-quest-missions/requirements.md. Nothing here can fail a child:
 *   a group is done when `need` of its options are done (default all), a side choice only ever adds
 *   a little extra, a timeout only ever shelves a mission (it stays on offer), and the daily picks
 *   only choose WHICH of the new missions the neighbours offer today.
 *   Step shapes (all optional on top of the older `type / target / label`):
 *     { type: "any", label, need?, steps: [step, ...] }    do `need` of these, in any order
 *     { type: "find", target: id, spots: [poiId, ...], label }   look for something hidden in one of the spots
 *   Mission fields: `givers` (more people who may offer it), `daily` (rotates), `repeat` (can be
 *   played again on a later day), `area` (which picks bucket), `side` (an optional bonus step).
 * DEPENDENCIES: none (no THREE, no DOM).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/missions-flex.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** Seconds without progress before the tracker offers a hint, and before a mission is put on the shelf. */
  const NUDGE_SECS = 90;
  const PARK_SECS = 600;
  /** How many of an area's daily missions are offered on one day. */
  const PICKS_PER_AREA = 3;

  /** A small stable hash of a string (FNV-1a), used as the day's seed. */
  function hash(text) {
    let h = 2166136261;
    const s = String(text);
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /** A tiny seeded random source in [0, 1) (mulberry32). */
  function seeded(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * The ids chosen for a day: a seeded shuffle of `ids`, the first `n`. The same day and salt
   * always give the same picks; another day gives another mix.
   */
  function dailyPicks(ids, day, n, salt) {
    const rand = seeded(hash(String(salt) + ":" + String(day)));
    const pool = ids.slice();
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const t = pool[i];
      pool[i] = pool[j];
      pool[j] = t;
    }
    return pool.slice(0, Math.max(0, Math.floor(n)));
  }

  /** The hiding spot of a "find" step today (the same for the whole day, another tomorrow). */
  function pickSpot(spots, day, salt) {
    if (!Array.isArray(spots) || spots.length === 0) return null;
    return spots[hash(String(salt) + "@" + String(day)) % spots.length];
  }

  /** Is this step a group of options? */
  function isGroup(step) {
    return Boolean(step) && step.type === "any" && Array.isArray(step.steps);
  }

  /** The options of a step: a group's own steps, or the step itself. */
  function optionsOf(step) {
    return isGroup(step) ? step.steps : step ? [step] : [];
  }

  /** How many options of a group must be done (all of them unless `need` says fewer). */
  function groupNeed(step) {
    if (!isGroup(step)) return 1;
    const n = Math.floor(Number(step.need));
    return n >= 1 && n <= step.steps.length ? n : step.steps.length;
  }

  /** Everyone who may offer a mission: its giver first, then the others. */
  function giversOf(mission) {
    return [mission.giver].concat(mission.givers || []);
  }

  /** The areas of the daily missions among `missions` (area -> mission ids), in a stable order. */
  function areasOf(missions) {
    const out = {};
    missions.forEach(function (m) {
      if (!m.daily) return;
      (out[m.area || "any"] = out[m.area || "any"] || []).push(m.id);
    });
    return out;
  }

  /** The set of mission ids picked for `day`, one bucket of PICKS_PER_AREA per area. */
  function picksFor(missions, day) {
    const areas = areasOf(missions);
    const picked = {};
    Object.keys(areas).forEach(function (area) {
      dailyPicks(areas[area], day, PICKS_PER_AREA, area).forEach((id) => (picked[id] = true));
    });
    return picked;
  }

  /** One mission step: what to do, where or to whom, the label the tracker shows, and extras. */
  function step(type, target, label, extra) {
    return Object.assign({ type, target, label }, extra || {});
  }

  /** A group: do `need` of these steps in any order (all of them when `need` is left out). */
  function any(label, need, steps) {
    return { type: "any", target: steps[0].target, label, need, steps };
  }

  /** A mission from its parts (id, titles, giver, [intro, reminder, thanks], steps, reward, extras). */
  function mission(id, title, titleMs, giver, lines, steps, reward, extra) {
    return Object.assign(
      {
        id,
        title,
        titleMs,
        giver,
        intro: lines[0],
        reminder: lines[1],
        thanks: lines[2],
        steps,
        reward,
        daily: true,
        repeat: true,
        flex: true,
      },
      extra || {},
    );
  }

  KQ.Sim.Flex = {
    NUDGE_SECS,
    PARK_SECS,
    PICKS_PER_AREA,
    hash,
    seeded,
    dailyPicks,
    pickSpot,
    isGroup,
    optionsOf,
    groupNeed,
    giversOf,
    picksFor,
    step,
    any,
    mission,
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
