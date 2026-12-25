/* ============================================================================
 * FILE: shop-hours.js
 * PURPOSE: Opening hours in the missions (G.ShopHours): a shop that is shut sells nothing, also not for a mission; the
 *          tracker then says when to come back, and whoever walks up to the shut shop hears it there.
 * BUSINESS CONTEXT: features/kampung-quest-town-life/requirements.md (AC-S1..S4). No fail state: the mission waits as
 *   long as it takes (it is not put on hold and its bubble clock stands still); a night's sleep at home makes the
 *   time go by.
 * DEPENDENCIES: KQ.Stores (hours), KQ.Counters (which store a counter belongs to), ui-core.js. Classic script.
 * HOW TO TEST: tests/kampung-quest-shop-hours.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  /** How near its place (m) the hero hears that a shop is shut, and how far away he must go to hear it again. */
  const NEAR = 6;
  const AWAY = 14;
  let told = null;

  /** 8.5 (hours) as "8:30". */
  const clock = (h) => Math.floor(h) + ":" + String(Math.round((h % 1) * 60)).padStart(2, "0");

  /** The store behind a counter, a stall or a shop id, or null (a place without hours is always open). */
  function storeOf(id) {
    const plain = id.replace("stall_", "");
    const c = KQ.Counters.get(id) || KQ.Counters.get(plain);
    return KQ.Stores.get(c ? c.store : id) || null;
  }

  /** When a place opens again ("8:00"), or null while it is open (`minute` = of the day, now when left out). */
  function opensAt(id, minute) {
    const rec = storeOf(id);
    if (!rec || KQ.Stores.isOpen(rec, minute ?? S().sim.clock.minute)) return null;
    return clock(rec.hours[0]);
  }

  /**
   * What the mission in hand waits for: { at: "8:00", id } when all that can be done now is to buy something in shops that
   * are shut (the first to open of them), else null.
   * @param {object|null} prog Missions.progress()
   */
  function waitOf(prog) {
    if (!prog || prog.paused || !prog.options.length) return null;
    const shut = prog.options.map((o) => ({
      id: o.target,
      at: o.type === "buy" ? opensAt(o.target) : null,
    }));
    if (shut.some((o) => !o.at)) return null;
    const now = S().sim.clock.minute / 60;
    const until = (o) => (storeOf(o.id).hours[0] - (now % 24) + 24) % 24; // hours from now, also over midnight
    return shut.sort((a, b) => until(a) - until(b))[0];
  }

  /** The words of the step, with the time to come back when its shop is shut. */
  function label(prog) {
    const wait = waitOf(prog);
    return prog.label + (wait ? " (opens at " + wait.at + ")" : "");
  }

  /** Is the shop shut? Then say when it opens, and return true. */
  function shut(id) {
    const at = opensAt(id);
    if (!at) return false;
    const wait = waitOf(S().sim.missions.progress());
    const mine = wait && storeOf(wait.id) === storeOf(id);
    G.UI.toast(
      mine
        ? "Closed now. Come back at " + at + ", your mission waits!"
        : "Closed now. It opens at " + at + ".",
      "hint",
      mine ? 4200 : 2600,
    );
    return true;
  }

  /** The word at the shutters: when to come back, and what to do until then (a bed takes the hero through the night). */
  function comeBack(wait) {
    const now = S().sim.clock.minute;
    const night = G.HomeSleep.isNight(now);
    const day = night && now > 12 * 60 ? "tomorrow at " : "at ";
    const until = night
      ? "Sleep at home, and it will soon be open."
      : "There is a lot to do until then.";
    return "Closed now. Come back " + day + wait.at + "! " + until;
  }

  /** Called every quarter second from the mission steps: a word at the shutters, once a visit. Returns waitOf(). */
  function update(prog) {
    const wait = waitOf(prog);
    const poi = wait && S().world.pois[wait.id];
    if (!poi) told = null;
    if (!poi) return wait;
    const d =
      G.U.dist(S().player.pos.x, S().player.pos.z, poi.pos.x, poi.pos.z) - (poi.radius || 0);
    if (d > AWAY) told = null;
    if (d > NEAR || told === wait.id) return wait;
    told = wait.id;
    G.UI.toast(comeBack(wait), "hint", 5600);
    return wait;
  }

  G.ShopHours = { opensAt, waitOf, label, shut, update };
})((window.KQ = window.KQ || {}));
