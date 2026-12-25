/* ============================================================================
 * FILE: mosque-day.js
 * PURPOSE: The day of a neighbourhood mosque (no THREE, no DOM): when people come for each of the five
 *          prayers, how many places in the rows are taken at a minute, when they leave again, and who is
 *          reading there in between.
 * BUSINESS CONTEXT: PLAY-044. The mosque is always open: people stream in for every prayer, most of all for
 *          Maghrib and Isyak in the evening, and somebody is there at any hour, also in the middle of the night.
 * DEPENDENCIES: KQ.PRAYER_TIMES (the times); KQ.Sim.Crowd.hash01 (a stable draw).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/mosque-day.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** Game minutes: people come from GATHER before the azan, pray for PRAY, and go home within LEAVE after it. */
  const GATHER = 28;
  const PRAY = 20;
  const LEAVE = 14;
  /** How much of the hall each prayer fills. */
  const SHARE = { subuh: 0.5, zohor: 0.65, asar: 0.55, maghrib: 1, isyak: 1 };
  /** Between the prayers now and then somebody still comes in: this share of the stream of a full prayer. */
  const TRICKLE = 0.12;
  /** This many readers are in the hall at every hour of the day and the night. */
  const ALWAYS = 2;

  /** "HH:MM" as minutes, or NaN. */
  function toMin(text) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(text || ""));
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  }

  let day = null;

  /** The prayers of the day: [{ name, at, share }], worked out once for a table of times (asked for each person). */
  function prayers() {
    const t = KQ.PRAYER_TIMES || {};
    if (!day || day.of !== t) day = { of: t, list: listOf(t) };
    return day.list;
  }

  /** The same, from a table of times. */
  function listOf(t) {
    return Object.keys(SHARE)
      .map((name) => ({ name, at: toMin(t[name]), share: SHARE[name] }))
      .filter((p) => Number.isFinite(p.at));
  }

  /** The minute of the day, 0..1439.99. */
  const wrap = (minute) => (((Number(minute) || 0) % 1440) + 1440) % 1440;

  /**
   * What is going on in the mosque: { phase, name, since, share }. `since` = minutes after the azan (before it
   * negative); phase "gather", "pray", "leave" or "quiet".
   */
  function state(minute) {
    const now = wrap(minute);
    const p = prayers().find((q) => now >= q.at - GATHER && now < q.at + PRAY + LEAVE);
    if (!p) return { phase: "quiet", name: null, since: 0, share: 0 };
    const since = now - p.at;
    const phase = since < 0 ? "gather" : since < PRAY ? "pray" : "leave";
    return { phase, name: p.name, since, share: p.share };
  }

  /**
   * Is place `rank` of `n` in the rows taken? The rows fill from the front; people leave one by one.
   * @param {string} key the place's id (steady draw for when this person goes)
   */
  function placeTaken(key, rank, n, minute) {
    const s = state(minute);
    if (s.phase === "quiet" || rank >= Math.round(n * s.share)) return false;
    const from = -GATHER * 0.9 + (GATHER * 0.88 * rank) / Math.max(1, n * s.share);
    const until = PRAY + LEAVE * (0.1 + 0.85 * KQ.Sim.Crowd.hash01(key + ":" + s.name));
    return s.since >= from && s.since < until;
  }

  /** Is reader `i` in the hall? The first ones always; more after Subuh and in the evening. */
  function readerHere(i, minute) {
    if (i < ALWAYS) return true;
    const hour = wrap(minute) / 60;
    const busy = hour >= 18.5 && hour < 22 ? 0.85 : hour >= 5.5 && hour < 21 ? 0.4 : 0.15;
    return KQ.Sim.Crowd.slotActive("reader:" + i, busy, minute);
  }

  /** The stream at the gate, 0..1 each way: { in, out }. */
  function flow(minute) {
    const s = state(minute);
    if (s.phase === "quiet") return { in: TRICKLE, out: TRICKLE };
    const coming = s.since < 4;
    const going = s.since >= PRAY - 1;
    return { in: coming ? Math.max(0.3, s.share) : 0, out: going ? s.share : 0 };
  }

  KQ.Sim.MosqueDay = { GATHER, PRAY, LEAVE, ALWAYS, prayers, state, placeTaken, readerHere, flow };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
