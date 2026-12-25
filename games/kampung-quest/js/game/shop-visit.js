/* ============================================================================
 * FILE: shop-visit.js
 * PURPOSE: Exploring a shop (G.ShopVisit): the hero walks to three things and looks at them up close, a card tells
 *          something true about each, then he or she makes or tries something with the shopkeeper: chooses colours, taps
 *          to stir, knot, pour, and sees it grow in the hands. At the end a stamp for the bag and the way to the till.
 * BUSINESS CONTEXT: PLAY-033 ("every shop has an experience where they can buy, look at things, as well as go through the
 *   experience"). No fail state: "Not now" at any time, nothing costs coins, a closed shop says when it opens.
 * DEPENDENCIES: KQ.Sim.Visit (the rules), KQ.SHOP_VISITS (the words), KQ.ShopSpots (where to stand), visit-stage.js,
 *   visit-show.js, visit-staff.js (the nurse, the doctor, the barber), ritual-ui.js (the card), shop-buy.js (the till).
 * HOW TO TEST: tests/kampung-quest-visits.spec.mjs, tests/kampung-quest-clinic.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const PREFIX = "look_";
  /** What the shopkeeper says at the door, and when the making starts. */
  const HELLO = { kampung: "Selamat datang! Have a look round.", haramain: "Ahlan wa sahlan! Look as long as you like." }; // prettier-ignore
  const COME = { kampung: "Come, let me show you!", haramain: "Come, try it yourself!" };

  /** The visit that is on: { rec, def, v (the sim), ctl (the card), room, place, ready (the hero has arrived) }. */
  let on = null;

  const nice = (sign) => sign.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

  /* ------------------------------------------------------------------------------- the card ------------------------------------------------------------------------------- */

  /** "stitch" -> "stitches", "try" -> "tries", "day" -> "days". */
  const plural = (w) =>
    /[^aeiou]y$/.test(w) ? w.slice(0, -1) + "ies" : w + (/(ch|sh|s|x)$/.test(w) ? "es" : "s");

  /** The label of the big button on a card. */
  function nextLabel(c) {
    if (c.kind === "tap" && c.count < c.target) return c.act;
    if (c.kind === "end") return "Finish";
    return c.ready ? "Next" : "Pick one";
  }

  /** The smaller buttons: straight to the making, or to the till at the end. */
  function extrasOf(c) {
    if (c.kind === "see") return [{ id: "jump", label: on.def.make.title, icon: "hand" }];
    if (c.kind === "end" && on.till) return [{ id: "till", label: "See what they sell", icon: "bag" }]; // prettier-ignore
    if (c.kind === "end" && on.def.more) return [{ ...on.def.more, id: "more" }];
    return [];
  }

  /** The stepper's card (ritual-ui.js) for a card of the sim. */
  function cardOf(c) {
    const name = nice(on.rec.sign);
    const out = {
      key: "visit-" + c.page,
      kicker: name,
      index: c.page,
      total: c.total,
      emoji: c.emoji,
      title: c.title,
      how: c.lines,
      choices: c.choices,
      note: c.note,
      canBack: c.back && c.kind !== "end",
      extras: extrasOf(c),
      next: { label: nextLabel(c), disabled: !c.ready, cls: "kq-visit-next" },
      chip: { name, cue: c.title },
    };
    if (c.kind === "tap" && c.target > 1) {
      out.counter = { count: c.count, target: c.target, unit: c.unit, plural: plural(c.unit) };
    }
    return out;
  }

  /* ------------------------------------------------------------------------------- the scene ------------------------------------------------------------------------------- */

  /** Does the card show a thing of the shop (and not the hero with something in the hands)? */
  const looks = (c) => c.kind === "see" || Boolean(c.step && c.step.film === "thing");

  /** The pose at a place: looking at a thing, sitting, or at work with what is in the hands. */
  function pose() {
    const P = S().player;
    if (!P.locked || !on.ready) return;
    const want = on.spot.seat ? "sit" : looks(on.v.card()) ? "look" : "idle";
    if (P.forcedPose !== want) G.Player.lock(P, null, want);
  }

  /** Walk to the place of the card that is on (once per place) and point the camera. */
  function stage() {
    const c = on.v.card();
    const where = c.where || "make";
    if (on.where !== where) {
      const spot = where === "make" ? on.rec.make : on.rec.spots[where];
      Object.assign(on, { where, ready: false, spot: G.VisitStage.standing(spot) });
      G.VisitStage.go(on.room, on.spot, arrive);
    }
    G.VisitStaff.follow(c);
    talk(c, where);
    if (looks(c)) return G.VisitStage.filmThing(on.spot);
    const look = on.v.look();
    const frame = (c.step && c.step.frame) || (look.model ? G.VisitShow.holdOf(look) : "none");
    return G.VisitStage.filmHero(on.spot, frame);
  }

  /** What the shopkeeper, the nurse or the doctor says when a card comes on (once for each card). */
  function talk(c, where) {
    if (on.said === c.page) return;
    on.said = c.page;
    const [part, words] = (c.step && c.step.host) || [];
    if (words) return tell(G.VisitStaff.who(part), words);
    if (where === "make" && on.def.see && !on.came) {
      on.came = true;
      tell(on.who, COME[on.rec.region]);
    }
    return undefined;
  }

  /** A bubble over somebody, when somebody is there. */
  function tell(who, words) {
    if (who) G.Greetings.say(who, words, 0.6, 2.6);
  }

  /** The hero stands before it. */
  function arrive() {
    if (!on) return;
    on.ready = true;
    pose();
  }

  /** Everything anew after a tap: the card, the thing in the hands, the scene. */
  function refresh() {
    const see = on.v.card().kind === "see";
    G.VisitShow.show(see ? { model: null } : on.v.look()); // the hands are empty while looking round
    on.ctl.show(cardOf(on.v.card()));
    stage();
    pose();
  }

  /* ------------------------------------------------------------------------------- the buttons ------------------------------------------------------------------------------- */

  /** The big button. */
  function onNext() {
    const { step } = on.v.card();
    if (step && step.tap && !on.ready) G.VisitStage.hurry();
    const did = on.v.next();
    if (did === "end") return on.ctl.close("done");
    if (did === "wait") return undefined;
    if (did === "tap") {
      answer(step);
    } else {
      G.Audio.play("pose");
      if (on.v.card().kind === "end") stamp();
    }
    return refresh();
  }

  /** A tap of the work: its sound, the thing in the hands, the hero's face and voice; a bell at the last one. */
  function answer(step) {
    G.Audio.play(step.sound || "tap");
    G.VisitShow.tap();
    if (step.face) G.Expr.flash(step.face, 0.9);
    if (step.cry) G.Greetings.say("hero", step.cry, 0, 0.9);
    if (step.sound === "snip") G.RitualLook.puff(5);
    if (step.bell && on.v.card().count >= step.tap) G.Audio.play(step.bell);
  }

  /** A picture was tapped. */
  function onChoose(id) {
    const did = on.v.choose(id);
    if (!did) return;
    const { step, choices } = on.v.card();
    if (step.art === "scent") G.RitualLook.puff(6, [choices.find((c) => c.on).emoji]); // a smell one can see
    G.Audio.play(did === "chosen" ? "tap" : "hint");
    if (did === "chosen") G.VisitShow.tap();
    refresh();
  }

  /** "Make your own batik" straight away, or on to the till (or what else the shop does) at the end. */
  function onExtra(id) {
    if (id === "jump") {
      on.v.jump();
      return refresh();
    }
    const { till, def } = on;
    if (id === "more") on.then = () => G.Interact.open(def.more.open); // once the hero has got up
    on.ctl.close("done");
    return id === "more" ? undefined : G.ShopBuy.open(till);
  }

  /** The visit is complete: a stamp in the bag, and a little pocket money the first time. */
  function stamp() {
    const { sim } = S();
    const V = KQ.Sim.Visit;
    const id = V.idOf(on.rec.region, on.rec.sign);
    G.Audio.play("good");
    G.Expr.flash("laugh", 2);
    if (on.def.heals) heal();
    if (!sim.visits.add(id)) return;
    sim.economy.add(V.REWARD);
    S().hudDirty = true;
    const all = V.all(on.rec.region);
    const n = all.filter((s) => sim.visits.has(s.id)).length;
    G.UI.toast("Places explored: " + n + " of " + all.length + ". " + V.REWARD + " coins for you!", "good", 4200); // prettier-ignore
  }

  /** The check-up is done: rested and full of energy. */
  function heal() {
    S().sim.needs.checkup();
    S().hudDirty = true;
    G.UI.toast("All better! Your energy is full.", "good", 3000);
  }

  /** The card is closed (finished, or "Not now"): hands free, camera back, up from a seat. */
  function onClose() {
    const { then } = on;
    on = null;
    G.VisitShow.end();
    G.VisitStaff.end();
    G.Camera.clearShot();
    G.VisitStage.halt(function () {
      G.Player.release(S().player);
      if (then) then();
    });
  }

  /* ------------------------------------------------------------------------------- starting ------------------------------------------------------------------------------- */

  /** The person who serves here (somebody of the cast, or the crowd's shopkeeper), who does the talking. */
  function keeper(id) {
    const plan = G.CrowdService.plan(id);
    return plan ? G.OrderFlow.keeper(plan) : null;
  }

  /** The interactable of the till of a shop that sells something, or null. */
  function tillOf(rec) {
    if (!KQ.Counters.get(rec.id)) return null;
    const goods = KQ.Sim.Goods.sells(rec.sign);
    if (!goods.length) return null;
    return (goods.some((g) => !g.keep) ? "cafe_" : "shop_") + rec.id;
  }

  /** Start exploring the shop of an interactable ("look_<shop>"). Returns false when it cannot start now. */
  function start(target) {
    const rec = KQ.ShopSpots.get(target.replace(PREFIX, ""));
    const trade = rec && KQ.Sim.Visit.of(rec.region, rec.sign);
    const def = trade && KQ.Sim.Visit.suited(trade, G.Hero.isGirl());
    if (!def || on || S().player.locked || G.HomeSeq.busy()) return false;
    if (G.ShopHours.shut(rec.id)) return false;
    G.Player.lock(S().player, null, "idle");
    on = { rec, def, v: KQ.Sim.Visit.open(def), room: G.VisitStage.begin(rec), where: null, ready: false, spot: null, said: -1, came: false, who: keeper(rec.id), till: tillOf(rec) }; // prettier-ignore
    on.ctl = G.RitualUI.open({
      label: def.see ? "Exploring " + nice(rec.sign) : def.make.title,
      cls: "kq-visit",
      onNext,
      onChoose,
      onExtra,
      onClose,
      onBack() {
        if (on.v.back()) refresh();
      },
    });
    G.VisitShow.begin();
    if (rec.crew) G.VisitStaff.begin(rec);
    if (rec.crew && def.see) on.who = G.VisitStaff.who("helper");
    if (on.who) G.Greetings.say(on.who, HELLO[rec.region], 0.3, 2.6);
    refresh();
    const mine = on;
    G.VisitShow.load((ok) => ok && on === mine && refresh());
    return true;
  }

  /** Once a frame: the thing follows the hands once the hero stands still. */
  function update(dt) {
    if (on) G.VisitShow.update(dt, on.ready);
    G.VisitStaff.update(dt, Boolean(on) && on.ready);
  }

  /** End the visit that is on, as "Not now" does (somebody wants to pray). Returns whether there was one. */
  function leave() {
    if (!on) return false;
    on.ctl.close();
    return true;
  }

  G.ShopVisit = {
    start,
    leave,
    update,
    nice,
    open: () => Boolean(on),
    debug: () => (on ? { sign: on.rec.sign, where: on.where, ready: on.ready, card: on.v.card().kind, page: on.v.card().page, spot: on.spot, show: G.VisitShow.debug() } : null), // prettier-ignore
  };
})((window.KQ = window.KQ || {}));
