/* ============================================================================
 * FILE: moves.js
 * PURPOSE: Small, friendly interactions for the PLAY-019 missions, all built on the existing rig, pose
 *          and prop systems: carry a bag or a box while a delivery is in hand, hand it over, point the
 *          way, wave back, sip a drink, feed the cats, make du'a at Arafat and buy dates at the souq.
 * BUSINESS CONTEXT: kid-friendly variety. Nothing here can fail or hurt: every move is a short, gentle
 *   animation and a word of thanks. Du'a is only a quiet pause with raised hands (no wording is set).
 * DEPENDENCIES: player.js (lockFor), npc-manager.js (wave), dine.js (sip), figures/props.js, collectibles.js
 *   (cat mesh), mission-flow.js (notify, carryItem), services.js (souq sheet), greetings.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const REACH = 4.5;
  const CAT_SHOW = 46;
  const CAT_SPOTS = [
    { id: "mall", poi: "mall", dx: 4, dz: 5 },
    { id: "park", poi: "park", dx: 2, dz: 3 },
  ];
  /** Items carried in a bag, a gift box or in the hand (kind of prop); anything else is a box. */
  const BAGS = { groceries: "bag", notebook: "giftbox", cat_treats: "bag", dates: "giftbox" };
  const M = {
    carry: null,
    carryKind: null,
    cats: null,
    callout: null,
    sip: false,
    now: 0,
    doua: false,
  };

  /** Is the hero free to do a small move (no sheet, no scene, nothing mounted)? */
  function free() {
    const P = S().player;
    return !(
      P.locked ||
      G.UI.modalOpen() ||
      S().paused ||
      G.Vehicles.mounted() ||
      G.Mounts.riding()
    );
  }

  /** The live mission progress (null when none or paused). */
  function prog() {
    const p = S().sim.missions.progress();
    return p && !p.paused ? p : null;
  }

  /** A place's { x, z, r } or null in this world. */
  function placeOf(id) {
    const poi = S().world.pois && S().world.pois[id];
    return poi ? { x: poi.pos.x, z: poi.pos.z, r: Math.max(poi.radius || 0, 3) } : null;
  }

  /* ----------------------------------- carry a bag, hand it over ----------------------------------- */

  /** Show a bag or box in the hero's right hand while a delivery is carried; free it when not. */
  function syncCarry() {
    const item = G.MissionFlow.carryItem();
    const kind = item && !G.Home.state.inside ? BAGS[item] || "giftbox" : null;
    if (kind === M.carryKind) return;
    const rig = S().player.rig;
    if (M.carry) {
      if (M.carry.parent) M.carry.parent.remove(M.carry);
      KQ.Figures.Props.release(M.carry);
      M.carry = null;
    }
    M.carryKind = kind;
    if (!kind || !rig || !rig.holdR) return;
    M.carry = KQ.Figures.Props.acquire(kind);
    M.carry.position.set(0, kind === "bag" ? 0.02 : -0.02, 0.04);
    rig.holdR.add(M.carry);
  }

  /** The neighbour takes the item: it shows in their hand for a moment, both wave, "thank you". */
  function handOver(A, item) {
    const rig = A && A.rig;
    if (!rig || !rig.holdR) return;
    const kind = BAGS[item] || "giftbox";
    const prop = KQ.Figures.Props.acquire(kind);
    prop.position.set(0, kind === "bag" ? 0.02 : -0.02, 0.04);
    rig.holdR.add(prop);
    G.Npcs.wave(A, 1.6);
    S().after(2.2, function () {
      if (prop.parent) prop.parent.remove(prop);
      KQ.Figures.Props.release(prop);
    });
  }

  /** A neighbour turns to where the mission goes, waves and says "That way!". */
  function pointWay(A) {
    const at = G.MissionFlow.targetPos();
    if (!at || !A) return;
    A.heading = Math.atan2(at.x - A.x, at.z - A.z);
    G.Npcs.wave(A, 2.2);
    G.Greetings.say(A.id, "That way!", 0.4, 2.2);
  }

  /* --------------------------------------- wave back --------------------------------------- */

  /** Remember that a neighbour called out to the hero (so "Wave back" shows for a few seconds). */
  function setCallout(id) {
    M.callout = { id, until: M.now + 9 };
  }

  /** The "Wave back" tile for the neighbour who just called out. */
  function waveTarget(hero) {
    const c = M.callout;
    const A = c && c.until > M.now ? S().npcs.byId[c.id] : null;
    if (!A || A.hidden || A.talking || S().sim.missions.active()) return null;
    const d = U.dist(hero.x, hero.z, A.x, A.z);
    if (d > 13) return null;
    return mk("wave", "wave:" + A.id, "Wave", "Wave back to " + A.name, A.x, A.z, d, 1.6, 3.2);
  }

  /** Wave back: the hero waves, the neighbour waves, and says what they need. */
  function waveBack(t) {
    const A = S().npcs.byId[t.id.slice(5)];
    M.callout = null;
    G.Player.lockFor(S().player, 1.4, "wave");
    if (!A) return;
    G.Npcs.wave(A, 2.4);
    A.heading = Math.atan2(S().player.pos.x - A.x, S().player.pos.z - A.z);
    G.Greetings.say(A.id, "Come and talk to me, please!", 0.6, 2.8);
    G.UI.toast(A.name + " needs a hand. Walk over and Talk.", "hint", 3200);
  }

  /* ------------------------------------------ sip ------------------------------------------ */

  /** Is the carried item a drink? */
  function carriedDrink() {
    const item = G.MissionFlow.carryItem();
    return item && KQ.Figures.Props.kindFor(item).how === "drink" ? item : null;
  }

  /** A "Sip" tile: while carrying a drink, or at the zamzam taps. */
  function sipTarget(hero) {
    if (M.sip) return null;
    const drink = carriedDrink();
    const z = placeOf("zamzam");
    const nearZ = z && U.dist(hero.x, hero.z, z.x, z.z) <= z.r + 3;
    if (!drink && !nearZ) return null;
    const id = drink ? "sip:" + drink : "sip:zamzam";
    return mk("sip", id, drink ? "Sip" : "Drink", "Take a sip", hero.x, hero.z, 0.5, 1.7, 2);
  }

  /** Raise the drink, take a small sip, and say thank you. */
  function sip(t) {
    const P = S().player;
    const target = t.id.slice(4);
    M.sip = true;
    const handle = G.Dine.begin(P.rig, { item: "bottled_water", auto: true });
    G.Player.lockFor(P, 3.4, "idle");
    G.Audio.play("sip");
    G.UI.toast(
      target === "zamzam" ? "Bismillah... Alhamdulillah!" : "Ahh, so refreshing!",
      "good",
      2600,
    );
    S().after(3.4, function () {
      G.Dine.end(handle, true);
      M.sip = false;
      G.MissionFlow.notify({ type: "sip", target });
    });
  }

  /* --------------------------------------- feed the cats --------------------------------------- */

  /** Build the two cat spots on first use (SG only; a cat is a small group, hidden until near). */
  function ensureCats() {
    if (M.cats) return M.cats;
    M.cats = [];
    if (KQ.region === "haramain") return M.cats;
    const world = S().world;
    CAT_SPOTS.forEach(function (c) {
      const poi = world.pois[c.poi];
      if (!poi) return;
      const spot = G.Collide.freeSpot(world.colliders, poi.pos.x + c.dx, poi.pos.z + c.dz, 0.5);
      const mesh = G.Collectibles.catMesh();
      mesh.position.set(spot.x, world.heightAt(spot.x, spot.z), spot.z);
      mesh.visible = false;
      S().scene.add(mesh);
      M.cats.push({ id: c.id, x: spot.x, z: spot.z, mesh, hop: 0 });
    });
    return M.cats;
  }

  /** Cats are drawn only near the hero (two small groups, never in the far view). */
  function showCats(hero) {
    ensureCats().forEach(function (c) {
      const near = U.dist(hero.x, hero.z, c.x, c.z) < CAT_SHOW;
      c.mesh.visible = near;
      if (!near) return;
      c.hop = Math.max(0, c.hop - 1 / 60);
      c.mesh.userData.tail.rotation.z = Math.sin(M.now * 3 + c.x) * 0.35;
      c.mesh.position.y =
        S().world.heightAt(c.x, c.z) + Math.abs(Math.sin(c.hop * 9)) * 0.12 * Math.min(1, c.hop);
    });
  }

  /** The "Feed" tile beside a cat. */
  function feedTarget(hero) {
    const cat = ensureCats().find((c) => U.dist(hero.x, hero.z, c.x, c.z) <= REACH);
    if (!cat) return null;
    const d = U.dist(hero.x, hero.z, cat.x, cat.z);
    return mk("feed", "feed:" + cat.id, "Feed", "Feed the cat", cat.x, cat.z, d, 0.6, 2);
  }

  /** Give the cat a treat: it perks up, purrs, and the mission is told. */
  function feed(t) {
    const id = t.id.slice(5);
    const cat = M.cats.find((c) => c.id === id);
    const P = S().player;
    G.Player.lockFor(P, 2, "carry");
    if (cat) {
      cat.hop = 1.6;
      cat.mesh.rotation.y = Math.atan2(P.pos.x - cat.x, P.pos.z - cat.z);
    }
    G.Audio.play("good");
    G.UI.toast("Meow! The cat loves it.", "good", 2400);
    G.MissionFlow.notify({ type: "feed", target: id });
  }

  /* ----------------------------------- du'a, souq, a shared target ----------------------------------- */

  /** The "Du'a" tile at a place where the mission asks for it. */
  function duaTarget(hero) {
    const p = prog();
    const opt = p ? p.options.find((o) => o.type === "dua") : null;
    const at = opt ? placeOf(opt.target) : null;
    if (!at || U.dist(hero.x, hero.z, at.x, at.z) > at.r + 4) return null;
    return mk("dua", "dua:" + opt.target, "Du'a", "Make du'a", hero.x, hero.z, 0.4, 1.8, 0);
  }

  /** Sit quietly with raised hands for a few seconds: a calm moment, no words are set for the child. */
  function dua(t) {
    const target = t.id.slice(4);
    G.Player.lockFor(S().player, 6, "sit_doa");
    G.UI.toast("Raise your hands and ask Allah for good things.", "hint", 5200);
    S().after(6, () => G.MissionFlow.notify({ type: "dua", target }));
  }

  /** The "Dates" tile at a souq kiosk (poi souq_<city>_dates). */
  function souqTarget(hero) {
    const id = ["souq_makkah_dates", "souq_madinah_dates"].find((k) => {
      const at = placeOf(k);
      return at && U.dist(hero.x, hero.z, at.x, at.z) <= at.r + 2;
    });
    return id ? mk("dates", "souq:" + id, "Dates", "Buy dates", hero.x, hero.z, 1, 1.7, 0.9) : null;
  }

  /** A move target in the shape the chooser expects. `move` is the action-words key. */
  function mk(move, id, label, aria, x, z, dist, h, rank) {
    const business = isBusiness(move);
    return {
      kind: "move",
      move,
      id,
      label,
      aria,
      x,
      z,
      dist,
      enabled: true,
      h,
      rank: business ? 0 : rank,
    };
  }

  /** Does the active mission ask for this kind of move right now? */
  function isBusiness(move) {
    const p = prog();
    const type = { feed: "feed", sip: "sip", dua: "dua", dates: "buy" }[move];
    return Boolean(p && type && p.options.some((o) => o.type === type));
  }

  /** Every move target in reach, for the chooser. */
  function targets(hero) {
    if (!free() || G.Home.state.inside) return [];
    return [
      waveTarget(hero),
      sipTarget(hero),
      feedTarget(hero),
      duaTarget(hero),
      souqTarget(hero),
    ].filter(Boolean);
  }

  /** Run a move target. */
  function press(t) {
    const kind = t.id.split(":")[0];
    if (kind === "wave") waveBack(t);
    else if (kind === "sip") sip(t);
    else if (kind === "feed") feed(t);
    else if (kind === "dua") dua(t);
    else if (kind === "souq") G.Services.souq(t.id.slice(5));
  }

  /** Per-frame: the carried prop and the cats (cheap). */
  function update(dt) {
    M.now += dt;
    syncCarry();
    if (!G.Home.state.inside) showCats(S().player.pos);
  }

  /** Counters for tests. */
  function debug() {
    return {
      carry: M.carryKind,
      cats: (S() && S().world ? ensureCats() : []).map((c) => ({ id: c.id, x: c.x, z: c.z })),
      callout: M.callout && M.callout.id,
      sipping: M.sip,
    };
  }

  G.Moves = { update, targets, press, pointWay, handOver, setCallout, debug };
})((window.KQ = window.KQ || {}));
