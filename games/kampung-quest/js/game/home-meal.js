/* ============================================================================
 * FILE: home-meal.js
 * PURPOSE: Eating at home (G.HomeMeal): the "Eat" action at the dining table (kampung flat) or the sufra
 *          (Makkah majlis). The hero walks to a free place, sits (on a chair, or cross-legged on the floor),
 *          a home-cooked dish with a glass or coffee and dates appears in front of them, and the usual eating
 *          card runs (G.EatFlow: wash, Bismillah, a right-hand bite per tap, Alhamdulillah) before they stand
 *          up. Food fills like the hawker meal; a home meal is FREE (`COST`: no coin check, so a child with an
 *          empty purse can always eat at home, also when a parent was asked to cook, home-cook.js). The Makkah sufra (floor cloth, a shared
 *          platter of kabsa, the dallah) is laid while anyone is eating.
 * BUSINESS CONTEXT: "make the eating at home work the same way" (features/kampung-quest-homes/
 *   notes-interactions.md). Same gates as the hawker meal: no eating at a prayer or the azan, nothing while
 *   another scene runs, and not when full.
 * DEPENDENCIES: home.js, home-seq.js, home-family.js (the family sits at the same table), eat-flow.js,
 *   seats.js, sit.js, props (figures/props.js).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const Q = () => G.HomeSeq;
  const F = () => KQ.Figures;
  /** The home-cooked dishes: how much they fill, and the side pieces set beside the plate. */
  const DISH = {
    hdb: { id: "home_nasi", name: "Nasi lemak with lauk and teh", hunger: 40, energy: 4 },
    makkah: { id: "home_kabsa", name: "Kabsa, dates and Arabic coffee", hunger: 40, energy: 4 },
  };
  /** What a home meal costs: nothing (the pure rule lives in `Sim.HomeLife.COST`). */
  const COST = { coins: 0 };
  /** The things laid in the middle of the Makkah sufra while anyone eats. */
  const LAID = { home: null, props: [] };

  /** The dish of a home with its side pieces: { id, name, hunger, energy, extras }. */
  function dishFor(home) {
    const base = DISH[home.kind] || DISH.hdb;
    return Object.assign({ extras: home.spots.meal.extras }, base);
  }

  /** Why the hero cannot eat now ("" when they can). */
  function refusal() {
    if (G.PrayerFlow.restBlocked()) return "Prayer time first. Then we can eat.";
    if (!S().sim.needs.canEat()) return "You're too full right now. Maybe later!";
    return "";
  }

  /** Spread the new food over the meters and say so (a free home meal; the same words as the hawker). */
  function fill(item) {
    const r = S().sim.needs.eat(item);
    if (!r.ok) return false;
    G.Nudge.onAte();
    S().hudDirty = true;
    G.UI.toast("Sedap! Food " + Math.round(S().sim.needs.hunger) + " of 100.", "good");
    return true;
  }

  /** The hero is at the seat: the meal begins (the eating card, the dish, the sit). */
  function sitDown(home, seat, item) {
    G.Player.release(S().player);
    const done = () => {
      if (seat.taken === "hero") seat.taken = null;
    };
    if (!G.EatFlow.start(item, { seat, onEnd: done })) done();
  }

  /**
   * The Eat action: walk to a free place at the table and sit down to a home-cooked meal. Returns whether it
   * started.
   */
  function eat() {
    if (!G.Home.canStart() || G.EatFlow.open()) return false;
    const why = refusal();
    if (why) {
      G.Audio.play("hint");
      G.UI.toast(why, "hint", 3400);
      return false;
    }
    const home = G.Home.home();
    const P = S().player;
    const seat = G.Seats.claim(home.spots.meal.seats, P.pos.x, P.pos.z, 30, "hero");
    if (!seat) {
      G.UI.toast("The table is full. Wait for a place!", "hint", 3000);
      return false;
    }
    const item = dishFor(home);
    if (!fill(item)) return false;
    G.Player.lock(P, null, "idle");
    const steps = G.HomeFamily.routeToSeat(home, seat, P.pos).map((pt) => Q().walk(pt));
    Q().play(steps, () => sitDown(home, seat, item), "eat");
    return true;
  }

  /** Is anybody at the table with food (the family, or the hero's eating card)? */
  function diners() {
    return G.EatFlow.open() || G.HomeFamily.members().some((m) => m.dine);
  }

  /** Lay the sufra, a big shared platter and the dallah in the middle of the Makkah table. */
  function lay(home) {
    const t = home.spots.meal.table;
    const put = (kind, dx, dz, y, scale) => {
      const m = F().Props.acquire(kind);
      m.position.set(t.x + dx, y, t.z + dz);
      m.scale.setScalar(scale || 1);
      home.group.add(m);
      LAID.props.push(m);
    };
    put("sufra", 0, 0, 0.022);
    put("kabsa", 0, 0.0, 0.03, 1);
    put("dallah", 0.55, 0.3, 0.03, 1);
    LAID.home = home;
  }

  /** Take the sufra up again. */
  function clear() {
    LAID.props.forEach((m) => F().Props.release(m));
    LAID.props.length = 0;
    LAID.home = null;
  }

  /** Per frame while inside: the Makkah sufra is laid while someone eats and put away after. */
  function update() {
    const home = G.Home.home();
    if (!home || !G.Home.state.inside || home.kind !== "makkah") return clear();
    const on = diners();
    if (on && !LAID.home) lay(home);
    else if (!on && LAID.home) clear();
    return undefined;
  }

  G.HomeMeal = { eat, dishFor, refusal, update, COST, laid: () => LAID.props.length };
})((window.KQ = window.KQ || {}));
