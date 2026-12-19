/* ============================================================================
 * FILE: eat-flow.js
 * PURPOSE: Eating as a short stepper after the food is bought: wash your hands, say Bismillah,
 *          eat with your right hand (tap for each bite), say the Alhamdulillah dua.
 * BUSINESS CONTEXT: AC-H8 (eating becomes a one-card-at-a-time stepper). The food itself is
 *   already eaten (hunger refilled) when this opens, so closing it early never costs anything: no
 *   fail state, no scolding. Every food is halal.
 * DEPENDENCIES: ritual-ui.js (the stepper), player.js (poses), KQ.RITUAL_TEXT.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const BITES = 3;
  const E = { ctl: null, step: 0, bites: 0, item: null, seat: null, dine: null, onEnd: null };
  /** The pose of each step while sitting at a table (the standing poses would leave the legs straight). */
  const SEATED_POSE = { wash: "sit", bismillah: "sit_doa", eat: "sit", alhamdulillah: "sit_doa" };

  /** Ritual text items by id (a missing one is left out, never an error). */
  function texts(ids) {
    const all = KQ.RITUAL_TEXT || {};
    return ids.filter((id) => all[id]).map((id) => Object.assign({ id }, all[id]));
  }

  /** The four steps: id, title, emoji, lines, texts and the hero's pose. */
  const STEPS = [
    {
      id: "wash",
      title: "Wash your hands",
      emoji: "🧼",
      how: ["Wash both hands with soap and water before you eat."],
      texts: [],
      pose: "wudu_hands",
    },
    {
      id: "bismillah",
      title: "Say Bismillah",
      emoji: "🤲",
      how: [
        "Say Bismillah before the first bite.",
        "If you forget, you can say it later: Bismillahi awwalahu wa akhirah.",
      ],
      texts: ["bismillah", "eatForgot"],
      pose: "doa",
    },
    {
      id: "eat",
      title: "Eat with your right hand",
      emoji: "🍽️",
      how: ["Use your RIGHT hand and take small bites. Tap for each bite."],
      texts: [],
      pose: "eat",
      bites: BITES,
    },
    {
      id: "alhamdulillah",
      title: "Say Alhamdulillah",
      emoji: "😊",
      how: ["Thank Allah for your food."],
      texts: ["eatAfter"],
      pose: "doa",
    },
  ];

  /** The card for the current step (with the bite counter on the eating step). */
  function card() {
    const st = STEPS[E.step];
    const last = E.step === STEPS.length - 1;
    const full = !st.bites || E.bites >= st.bites;
    const c = {
      key: "eat-" + st.id,
      kicker: "Eating · step " + (E.step + 1) + " of " + STEPS.length,
      index: E.step,
      total: STEPS.length,
      emoji: st.emoji,
      title: st.title,
      how: st.how,
      texts: texts(st.texts),
      next: { label: last ? "Alhamdulillah!" : full ? "Next" : "Take a bite", cls: "kq-eat-next" },
      chip: { name: "Eating", cue: st.title },
    };
    if (E.item && st.id === "eat") c.picture = G.Pictures.dish(E.item.id, 72);
    if (st.bites) c.counter = { count: E.bites, target: st.bites, unit: "bite", plural: "bites" };
    return c;
  }

  /** Put the hero in the current step's pose (left alone while walking to the seat or sitting down). */
  function pose() {
    if (!S().player.locked) return;
    if (E.seat) {
      if (G.Sit.seated()) S().player.forcedPose = seatedPose();
      return;
    }
    S().player.forcedPose = STEPS[E.step].pose;
  }

  /** The pose for the current step on the current seat (a floor cushion is cross-legged throughout). */
  function seatedPose() {
    return E.seat.pose === "sit_cross" ? "sit_cross" : SEATED_POSE[STEPS[E.step].id];
  }

  /** Redraw the card and the hero's pose. */
  function refresh() {
    if (!E.ctl) return;
    pose();
    E.ctl.show(card());
  }

  /** Next: a bite on the eating step until the plate is done, then on to the next card; the last card finishes. */
  function onNext() {
    const st = STEPS[E.step];
    if (st.bites && E.bites < st.bites) {
      E.bites += 1;
      G.Audio.play("tap");
      if (E.dine) G.Dine.takeBite(E.dine);
      return refresh();
    }
    if (E.step >= STEPS.length - 1) return finish();
    E.step += 1;
    G.Audio.play("pose");
    refresh();
  }

  /** The meal is finished: a happy sound and a kind word. */
  function finish() {
    G.Audio.play("good");
    E.ctl.close("done");
    G.UI.toast("Alhamdulillah! That was yummy.", "good", 3600);
  }

  /** The stepper closed (finished or "Not now"): the dish goes, the hero stands up and gets control back. */
  function onClose() {
    E.ctl = null;
    G.UI.announce("", "caption");
    if (E.dine) G.Dine.end(E.dine);
    E.dine = null;
    if (E.seat) G.Sit.up();
    else G.Player.release(S().player);
    E.seat = null;
    const end = E.onEnd;
    E.onEnd = null;
    if (end) end();
  }

  /** The hero is at the table (or standing with the dish): the plate and the spoon appear. */
  function served() {
    if (!E.ctl || E.dine) return;
    E.dine = G.Dine.begin(S().player.rig, {
      item: E.item && E.item.id,
      extras: E.item && E.item.extras,
      seat: E.seat,
      onBite: () => G.Audio.play(E.how === "drink" ? "sip" : "bite"),
    });
    E.how = E.item ? KQ.Figures.Props.kindFor(E.item.id).how : "hand";
    refresh();
  }

  /** How far the hero will walk to a seat for a meal (a hawker table is always within this of a stall). */
  const SEAT_RANGE = 9;

  /**
   * Open the eating stepper for a food item ({ id, name }). The hero walks to the nearest free seat and sits
   * (a stool, a bench), the dish and a spoon appear; with no seat near they eat standing, dish in hand.
   */
  function start(item, opts) {
    Object.assign(E, { step: 0, bites: 0, item: item || null, dine: null, seat: null });
    E.onEnd = (opts && opts.onEnd) || null;
    const seat = (opts && opts.seat) || G.Sit.findSeat(SEAT_RANGE);
    const P = S().player;
    if (seat && G.Sit.go(seat, served)) E.seat = seat;
    else {
      G.Player.lock(P, null, STEPS[0].pose);
      setTimeout(served, 0);
    }
    E.ctl = G.RitualUI.open({ label: "Eating steps", onNext, onClose });
    refresh();
    return E.ctl;
  }

  G.EatFlow = {
    start,
    steps: () => STEPS.length,
    open: () => Boolean(E.ctl),
    debug: () => ({ seat: E.seat, dine: Boolean(E.dine) }),
  };
})((window.KQ = window.KQ || {}));
