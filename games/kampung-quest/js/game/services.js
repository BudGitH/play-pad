/* ============================================================================
 * FILE: services.js
 * PURPOSE: What happens at each place: hawker stall, mini-mart, barber, clinic, library,
 *          recycling and the bus stop bench, plus the one-tap Rest (home door, bench,
 *          or anywhere when Tired).
 * BUSINESS CONTEXT: AC-10 (eat to refill hunger; rest at home refills energy; barber changes the
 *   hair piece; the clinic check-up refills energy; the library gives a story card; coins never go
 *   negative), AC-11 (a bought item for the active "buy" step is carried, not eaten), edge case
 *   "coins exactly 0 -> 'You need N more coins - try helping Pakcik Rahman!'".
 * DEPENDENCIES: KQ.Sim.Economy / Needs, ui-menus.js, mission-flow.js, player.js, seats.js,
 *   order-flow.js (being served), shop-hours.js (closed shops), KQ.Counters.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const STORIES = [
    [
      "Sang Kancil and the crocodiles",
      [
        "Sang Kancil, the clever mousedeer, wanted to cross the river to eat the sweet fruit on the other side.",
        "'Crocodiles!' he called. 'The king wants to count you. Line up from here to the bank!'",
        "The crocodiles lined up, and Sang Kancil hopped across on their backs, counting, one, two, three... all the way to the fruit trees.",
        "Sang Kancil used his head, not his strength. Being clever and kind is the best way.",
      ],
    ],
    [
      "The Helpful Hawker",
      [
        "Every morning, Abang Ali opened his stall before the sun was up.",
        "One day a little girl had only two coins and a big, hungry tummy. 'Roti prata kosong?' smiled Abang Ali. 'Just enough!'",
        "She shared her prata with her little brother, and Abang Ali smiled even more.",
      ],
    ],
    [
      "Why we say Bismillah",
      [
        "Before we eat, we say 'Bismillah', in the name of Allah.",
        "It reminds us that our food is a gift. We thank Allah for it, and we thank the people who made it.",
        "When we finish, we say 'Alhamdulillah'. Thank you, Allah.",
      ],
    ],
  ];
  let storyIdx = 0;

  /**
   * Shortcut to the pure sim objects (economy, needs, missions, outfit) on the shared game state.
   */
  function sim() {
    return S().sim;
  }

  /** Does the active step want exactly this item bought at this place? */
  function wantedByMission(placeId, itemId) {
    const prog = sim().missions.progress();
    if (!prog || prog.paused) return false;
    return prog.options.some((o) => o.type === "buy" && o.target === placeId && o.item === itemId);
  }

  /**
   * Play a short happy pose (wave, etc.) on the hero after a purchase or play, then give control
   * back (unless something else holds the hero, then there is no pose).
   */
  function happy(pose, seconds) {
    G.Player.lockFor(S().player, seconds, pose);
  }

  /**
   * Turn the economy's buy result into feedback: sound, mission notification, toast and a wave;
   * returns {ok, hint} for the sheet.
   */
  function buyResult(res, placeId, item, forMission, counter) {
    if (!res.ok) {
      G.Audio.play("hint");
      return { ok: false, hint: res.hint };
    }
    G.Audio.play("coin");
    G.MissionFlow.notify({ type: "buy", target: placeId, item: item.id });
    S().hudDirty = true;
    let hint = res.hint;
    if (forMission) G.UI.toast("You are carrying " + item.name + " for the mission.", "good", 4200);
    else if (item.hunger > 0) {
      G.Nudge.onAte();
      G.UI.toast("Sedap! " + foodLine(), "good");
      hint += " " + foodLine(); // the sheet announces this hint last, so it must carry the level
    }
    const after = () => {
      if (!forMission && item.hunger > 0) G.EatFlow.start(item);
      else happy("wave", 1.6);
    };
    if (!G.OrderFlow.start(counter, item, after)) after();
    return { ok: true, hint };
  }

  /** The spoken food level after eating, e.g. "Food 100 of 100." (the same words as the needs ring). */
  function foodLine() {
    return "Food " + Math.round(sim().needs.hunger) + " of 100.";
  }

  /**
   * Buy an item at a place; a bought item wanted by the active mission is carried (no needs
   * change), otherwise it is eaten. `counter`: whose people serve the hero (KQ.Counters), if any.
   */
  function buyAt(placeId, item, counter) {
    const forMission = wantedByMission(placeId, item.id);
    const options = forMission ? {} : { needs: sim().needs };
    return buyResult(sim().economy.buy(item.id, options), placeId, item, forMission, counter);
  }

  /**
   * Build the item-tag function that labels items the active mission wants ('For <giver>') in a
   * shop sheet.
   */
  function tagFor(placeId) {
    return function (item) {
      if (!wantedByMission(placeId, item.id)) return "";
      const m = sim().missions.active();
      return "For " + G.Names.npc(m.giver);
    };
  }

  /**
   * Open the hawker stall menu for a counter, with an intro that says whether the hero is already
   * full. A closed stall says when it opens, also to somebody on a mission (shop-hours.js).
   */
  function stall(counterId) {
    const poiId = counterId.replace("counter_", "stall_");
    const counter = KQ.Counters.get(poiId) ? poiId : poiId.replace("stall_", "");
    const info = G.Names.STALL[poiId] || ["Hawker stall", null];
    const items = KQ.Sim.MENU.filter((m) => m.stall === poiId);
    if (G.ShopHours.shut(counter)) return;
    G.Menus.itemSheet({
      title: info[0],
      items,
      coins: () => sim().economy.coins,
      tagFor: tagFor(poiId),
      onBuy: (item) => buyAt(poiId, item, counter),
      intro: sim().needs.canEat()
        ? "Tap a picture to buy it."
        : "You are full already, but you can still buy for a mission.",
    });
  }

  /** Open the mini-mart (kedai runcit) sheet of halal shop items. */
  function minimart(placeId) {
    const at = typeof placeId === "string" ? placeId : "minimart";
    if (G.ShopHours.shut(at)) return;
    G.Menus.itemSheet({
      title: at === "mall_kiosk" ? "Mall kiosk" : "Mini-mart (Kedai runcit)",
      halal: true,
      items: KQ.Sim.SHOP,
      coins: () => sim().economy.coins,
      tagFor: tagFor(at),
      onBuy: (item) => buyAt(at, item),
    });
  }

  /** Open a souq kiosk's sheet: dates to carry home or to share (PLAY-019). */
  function souq(placeId) {
    if (G.ShopHours.shut(placeId)) return;
    G.Menus.itemSheet({
      title: "Souq kiosk",
      halal: true,
      items: KQ.Sim.SOUQ,
      coins: () => sim().economy.coins,
      tagFor: tagFor(placeId),
      onBuy: (item) => buyAt(placeId, item),
      intro: "Dates are sweet and good for you. Tap a picture to buy.",
    });
  }

  /**
   * Open the barber sheet: picking a new look spends the price (or shows the short-by message) and
   * applies the outfit.
   */
  function barber() {
    if (G.Hero.isGirl()) return girlAtBarber();
    if (!KQ.Sim.Hero.dresses(G.Hero.current().gender)) return blockAtBarber();
    G.Menus.barber({
      onClose: inTheChair(),
      price: KQ.Sim.SERVICES.barber.price,
      current: () => sim().outfit,
      coins: () => sim().economy.coins,
      onPick(look) {
        const cur = sim().outfit;
        if (cur.hair === look.hair && cur.hat === look.hat)
          return { ok: false, hint: "You already have this look. Looking good!" };
        const price = KQ.Sim.SERVICES.barber.price;
        const have = sim().economy.coins;
        if (!sim().economy.spend(price))
          return { ok: false, hint: KQ.Sim.Economy.shortMessage(price - have) };
        sim().outfit = { hair: look.hair, hat: look.hat };
        sim().umrah.setCut("none"); // a new look from the barber replaces the tahallul haircut
        G.Player.applyOutfit(S().player, sim().outfit);
        S().player.rig.hatOff = false; // the new look goes on in the chair
        G.Audio.play("snip");
        G.RitualLook.puff(7);
        G.Audio.play("good");
        S().hudDirty = true;
        return { ok: true, hint: "Handsome! Looking sharp." };
      },
    });
  }

  /**
   * The hero walks to the free chair at the mirrors and sits while the sheet of haircuts is open. Returns what to do when
   * it closes: get up again. Nothing to do when the hero is held by something else.
   */
  function inTheChair() {
    const rec = KQ.ShopSpots.get("barber");
    const P = S().player;
    if (!rec || P.locked || G.HomeSeq.busy()) return undefined;
    const room = G.VisitStage.begin(rec);
    const spot = G.VisitStage.standing(rec.spots.chair);
    G.Player.lock(P, null, "idle");
    G.VisitStage.go(room, spot, () => undefined);
    G.VisitStage.filmHero(spot, "worn");
    return function () {
      G.Camera.clearShot();
      G.VisitStage.halt(() => G.Player.release(P));
    };
  }

  /** The barber's cuts are boys' cuts: the girl hero is sent (kindly) to the tailor for her hair or hijab, free. */
  function girlAtBarber() {
    G.Menus.card({
      title: "Barber",
      paragraphs: [
        "Assalamualaikum! My chair is for short boys' haircuts.",
        "For a ponytail, braids, a bun, a bob or a pretty hijab, visit the tailor's Butik by the park. It's free!",
      ],
      buttons: [{ label: "OK", primary: true, icon: "check" }],
    });
  }

  /** The block hero has no hair at all: a friendly word and no charge. */
  function blockAtBarber() {
    G.Menus.card({
      title: "Barber",
      paragraphs: [
        "Assalamualaikum! What a fine screen you have, and not one hair to cut.",
        "Come and sit with us any time. It costs you nothing.",
      ],
      buttons: [{ label: "OK", primary: true, icon: "check" }],
    });
  }

  /** Open the library card with the next story, cycling through the stories in turn. */
  function library(placeId) {
    const story = STORIES[storyIdx % STORIES.length];
    storyIdx += 1;
    G.Menus.card({
      title: story[0],
      paragraphs: story[1],
      buttons: [
        {
          label: "The end",
          primary: true,
          icon: "book",
          onClick: () => G.MissionFlow.notify({ type: "story", target: placeId || "library" }),
        },
      ],
    });
  }

  /** Why a rest is not offered right now, or "" when it is (full energy, or a fard prayer is due or under way). */
  function restRefusal() {
    if (!sim().needs.canRest()) return "full";
    return G.PrayerFlow.restBlocked() ? "prayer" : "";
  }

  /**
   * Where the hero sits to rest: on the nearest seat (a bench) within 3 m, else cross-legged on the ground where
   * they stand. Returns { x, y, z, heading, pose } (y is the figure's origin).
   */
  function restSpot() {
    const P = S().player;
    const seat = G.Seats.claim(S().npcs.seats, P.pos.x, P.pos.z, 3, "hero");
    if (seat) return Object.assign(G.Sit.spotFor(P, seat), { pose: "sit" });
    const y = KQ.Figures.SeatFit.floorY(P.rig, S().world.heightAt(P.pos.x, P.pos.z) + 0.01);
    return { x: P.pos.x, y, z: P.pos.z, heading: P.heading, pose: "sit_cross" };
  }

  /** The soft "Zzz" on the fade-out screen, built on first use (text only). */
  function zzzEl() {
    const fade = document.getElementById("kqFade");
    if (!fade.firstChild) {
      const word = G.U.el("span", { cls: "kq-zzz-word", text: "Zzz..." });
      fade.appendChild(G.U.el("div", { cls: "kq-zzz" }, G.Pictures.icon("moon", "kq-ic-xl"), word));
    }
    return fade;
  }

  /** Skip 30 game minutes while resting, then the energy is full ("Energy is back!"); a prayer that falls due still shows. */
  function sleepAndWake(spot) {
    const slept = G.Loop.advanceMinutes(30, true);
    sim().needs.checkup();
    S().hudDirty = true;
    G.UI.toast("You rested for " + slept + " minutes. Energy is back!", "good", 4200);
    G.Say("rest-done", "Energy is back!");
    const P = S().player;
    G.Seats.release(S().npcs.seats, "hero");
    G.Sit.cancel(); // the black screen hides the move: stand where they started
    G.Player.release(P);
    G.Player.place(P, spot.x, spot.z, spot.heading, S().world.heightAt);
    setTimeout(() => S().root.classList.remove("kq-fading"), 350);
    setTimeout(() => S().root.classList.remove("kq-resting"), 800); // the "Zzz" fades out with the black
    resting = false;
  }

  /** A kind line when the hero cannot rest because they are in a vehicle, on an animal or held by something else; else "". */
  function busyWord() {
    if (G.Vehicles.mounted() || G.Mounts.riding()) return "Get off first, then rest.";
    return S().player.locked ? "Finish this first, then rest." : "";
  }

  /** Run `fn` now, or once the game is no longer paused (a pause opened during the rest fade holds the clock). */
  function whenPlaying(fn) {
    if (!S().paused) return fn();
    setTimeout(() => whenPlaying(fn), 250);
  }

  /** True while the one-tap rest is playing (it cannot start twice). */
  let resting = false;

  /**
   * Rest, in one tap and with no question: the hero sits where they are (a bench seat if there is
   * one), the screen fades with a soft "Zzz", half an hour passes and the energy is full again.
   * Not offered at full energy or while a fard prayer is due or under way (Pray comes first).
   */
  function restHere() {
    if (resting || restRefusal()) return false;
    if (busyWord()) {
      G.UI.toast(busyWord(), "hint", 3200);
      return false;
    }
    resting = true;
    const P = S().player;
    const here = { x: P.pos.x, z: P.pos.z, heading: P.heading };
    const spot = restSpot();
    if (!G.Sit.down(spot, spot.pose)) G.Player.lock(P, spot, spot.pose);
    zzzEl();
    S().root.classList.add("kq-resting");
    G.Audio.play("tap");
    setTimeout(function () {
      S().root.classList.add("kq-fading");
      setTimeout(() => whenPlaying(() => sleepAndWake(here)), 600);
    }, 800);
    return true;
  }

  /**
   * The Tired bar was tapped: rest in one tap, or (a prayer is due) a kind word that prayer comes
   * first. A bar that is not low does nothing.
   */
  function tiredRest() {
    if (!sim().needs.isTired()) return false;
    if (restRefusal() === "prayer") {
      G.UI.toast("Prayer time first. Then we can rest.", "hint", 3600);
      return false;
    }
    return restHere();
  }

  /** Thank the child at the recycling point and notify missions that this place was visited. */
  function recycle() {
    G.Audio.play("good");
    G.UI.toast("Thank you for looking after the earth!", "good");
    G.MissionFlow.notify({ type: "goto", target: "recycling" });
  }

  /** The bus stop a bench belongs to (the nearer one), as a place id. */
  function nearestStop(hero) {
    const pois = S().world.pois;
    const ids = ["bus_town", "bus_town_n", "bus_stop", "bus_stop_n"].filter((id) => pois[id]);
    ids.sort(
      (a, b) =>
        G.U.dist(hero.x, hero.z, pois[a].pos.x, pois[a].pos.z) -
        G.U.dist(hero.x, hero.z, pois[b].pos.x, pois[b].pos.z),
    );
    return ids[0] === "bus_town_n"
      ? "bus_town"
      : ids[0] === "bus_stop_n"
        ? "bus_stop"
        : ids[0] || "bus_stop";
  }

  /** A bench: a tired hero rests there (one tap); otherwise a short, cosmetic sit for a few seconds. */
  function bench() {
    if (!restRefusal()) return void restHere();
    const seats = S().npcs.seats;
    const hero = S().player.pos;
    const seat = G.Seats.claim(seats, hero.x, hero.z, 3, "hero");
    if (!seat) return G.UI.toast("Nice place to wait!", "hint");
    if (!G.Sit.down(Object.assign(G.Sit.spotFor(S().player, seat), {}), "sit")) {
      G.Seats.release(seats, "hero");
      return undefined;
    }
    G.UI.toast("Resting for a moment...", "hint", 2400);
    G.MissionFlow.notify({ type: "sit", target: nearestStop(hero) });
    S().after(3, function () {
      G.Seats.release(seats, "hero");
      G.Sit.up();
    });
    return undefined;
  }

  G.Services = {
    stall,
    buyAt,
    minimart,
    souq,
    barber,
    library,
    recycle,
    bench,
    restHere,
    restRefusal,
    zzz: zzzEl,
    tiredRest,
  };
})((window.KQ = window.KQ || {}));
