/* ============================================================================
 * FILE: ui-boards.js
 * PURPOSE: The two boards of the dock: "What shall we do?" (the missions as picture stops on the line) and "My lost and
 *          found" (stickers, keepsakes and places explored, the found ones first).
 * BUSINESS CONTEXT: PLAY-038 (features/kampung-quest-menus/): 49 grey tiles and 110 grey placeholders became pictures of
 *   the places and pages that never scroll; AC-11 (a mission board of >= 8 missions). What a tap does is as before
 *   (PLAY-034, PLAY-035): the way to the giver, or a done race again.
 * DEPENDENCIES: ui-core.js, ui-line.js, ui-screens.js, pictures.js, names.js, data/menu-pics.js, KQ.Sim state in `ctx`.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  /** So many of the things still to find are shown as grey shapes; the rest is only counted. */
  const TO_FIND = 12;

  /** What is said of a mission: done, doing now, or who gives it; a timed one shows its best time and stars. */
  function missionMark(m, status, best) {
    if (status === "active") return "Doing now";
    if (status === "waiting") return "Kept, waiting";
    if (best) {
      const n = KQ.Sim.Course.stars(KQ.Sim.COURSES[m.medal], best);
      return "★".repeat(n) + "☆".repeat(3 - n) + " " + Math.round(best) + " s";
    }
    return status === "done" ? "Done" : G.Names.npc(m.giver);
  }

  /** Go to the person who gives a mission: they offer that one first, and the way there is shown. */
  function goToGiver(m) {
    const at = G.MissionFlow.npcPos(m.giver);
    if (!at) return;
    const name = G.Names.npc(m.giver);
    G.S.sim.missions.want(m.id);
    G.UI.closeSheet("choice");
    const place = { id: "giver:" + m.id, label: name, x: at.x, z: at.z, reach: 3 };
    place.city = G.MapPlaces.cityNow(G.S);
    G.MapTarget.set(place, "To " + name + " for " + m.title + ". Follow the blue line!");
  }

  /** What a tap on a mission does now: play it again, go to its giver, or nothing (null). */
  function missionTap(m, status, sim) {
    if (sim.missions.active() || sim.missions.isPausedNow() || G.Home.state.inside) return null;
    if (status === "new") return () => goToGiver(m);
    if (!m.again) return null;
    return () => {
      G.UI.closeSheet("choice");
      G.MissionFlow.accept(m);
    };
  }

  /** The line over the missions: what to do now. */
  function missionNote(left, all, sim) {
    if (sim.missions.isPausedNow()) return "Missions wait while we pray. Your mission is kept.";
    if (left === 0) return "All " + all + " done. Masya-Allah! New ones come tomorrow at 07:00.";
    if (sim.missions.active()) return "Finish the one you are doing first. No rush!";
    return "Tap a picture and I show you the way.";
  }

  /** One mission as a stop: its picture, its name, stars for a timed one. */
  function missionStop(m, status, best, go) {
    const mark = missionMark(m, status, best);
    const done = status === "done";
    const spoken = best ? "Best time " + Math.round(best) + " seconds" : mark;
    const hint = go ? (done ? ". Play again" : ". Show me the way") : "";
    const busy = status === "active" || status === "waiting";
    return G.Line.stop({
      name: m.title,
      sub: best || busy ? mark : "",
      say: m.title + ". " + spoken + hint,
      pic: KQ.MenuPics.ofMission(m.id),
      node: G.Pictures.missionIcon(m.id),
      state: busy ? "now" : done ? "done" : "",
      go,
    });
  }

  /** Each mission with its status, the one in hand first, rides and races next, the done ones last. */
  function missionRows(sim) {
    const active = sim.missions.active();
    const done = sim.missions.completed();
    const busy = sim.missions.isPausedNow() ? "waiting" : "active";
    const statusOf = (m) =>
      active && m.id === active.id ? busy : done.indexOf(m.id) !== -1 ? "done" : "new";
    const rank = (r) => ({ active: 0, waiting: 0, new: r.m.area === "go" ? 1 : 2, done: 3 })[r.status]; // prettier-ignore
    return sim.missions
      .board()
      .map((m) => ({ m, status: statusOf(m) }))
      .sort((a, b) => rank(a) - rank(b));
  }

  /** Open a full board whose body is one set of pages; the first thing on it gets the focus. */
  function openBoard(o) {
    const box = U.el(
      "div",
      { cls: "kq-menu kq-board" },
      G.UI.header(o.title, { extras: o.extras }),
      o.note,
      o.pages.el,
      o.foot,
    );
    const h = G.UI.openSheet({ el: box, label: o.label, variant: "full", onClose: o.onClose });
    o.pages.measure();
    const first = box.querySelector(".kq-stop, .kq-good");
    if (first) first.focus({ preventScroll: true });
    return h;
  }

  /** How many there are, on the sign. */
  const count = (n, all, what) =>
    U.el("span", { cls: "kq-chip kq-count" }, U.el("b", { text: n + " of " + all }), " " + what);

  /** My missions. ctx: { sim, onClose } */
  function missions(ctx) {
    const sim = ctx.sim;
    const rows = missionRows(sim);
    const left = rows.filter((r) => r.status !== "done").length;
    const msg = missionNote(left, rows.length, sim);
    const paused = sim.missions.isPausedNow();
    const stops = rows.map(
      (r) => () =>
        missionStop(r.m, r.status, sim.missions.bestOf(r.m.id), missionTap(r.m, r.status, sim)),
    );
    const pages = G.Line.pages(stops, G.Line.fitLine, "kq-line-page");
    return openBoard({
      title: "What shall we do?",
      label: "My missions",
      extras: [count(rows.length - left, rows.length, "done"), G.UI.readButton(() => msg)],
      note: U.el("p", { cls: "kq-note" + (paused ? " is-prayer" : ""), text: msg }),
      pages,
      onClose: ctx.onClose,
    });
  }

  /** The picture of a sticker: the place of the mission it came from, else a star (prayers, first times). */
  function stickerPicture(id) {
    const from = KQ.Sim.MISSIONS.concat(KQ.Sim.MISSIONS_FLEX || []).find(
      (m) => m.reward && (m.reward.stickers || []).indexOf(id) !== -1,
    );
    const pic = from && KQ.MenuPics.ofMission(from.id);
    const stop = G.Line.stop({ name: "", pic, icon: "star" });
    return stop.firstChild;
  }

  /** Everything there is to find in this region: { name, kind, mine, picture() }. */
  function things(sim) {
    const have = sim.missions.stickers();
    const nice = (s) => G.ShopVisit.nice(s.sign);
    return [
      ...KQ.Sim.Goods.keepsakes(KQ.region).map((g) => ({
        name: g.name,
        kind: "keepsake",
        mine: sim.keepsakes.has(g.id),
        picture: () => G.Pictures.dish(g.id, 64),
      })),
      ...KQ.Sim.Visit.all(KQ.region).map((s) => ({
        name: nice(s),
        kind: "place explored",
        mine: sim.visits.has(s.id),
        picture: () => U.el("span", { cls: "kq-stamp", "aria-hidden": "true", text: s.emoji }),
      })),
      ...KQ.Sim.STICKERS.map((s) => ({
        name: s.name,
        kind: "sticker",
        mine: have.indexOf(s.id) !== -1,
        picture: () => stickerPicture(s.id),
      })),
    ];
  }

  /** One card of the shelf: found ones in colour with their name, the others a grey shape. */
  function goodCard(t) {
    return U.el(
      "div",
      {
        cls: "kq-good" + (t.mine ? " is-mine" : ""),
        role: "group",
        tabindex: "0",
        "aria-label": t.mine ? t.name + ", " + t.kind : "Still to find: a " + t.kind,
      },
      t.picture(),
      t.mine ? U.el("b", { text: t.name }) : null,
    );
  }

  /** Bag. ctx: { sim, carrying: string|null, outfitName } */
  function bag(ctx) {
    const all = things(ctx.sim);
    const mine = all.filter((t) => t.mine);
    const shown = mine.concat(all.filter((t) => !t.mine).slice(0, TO_FIND));
    const foot = U.el(
      "div",
      { cls: "kq-board-foot" },
      ctx.carrying ? U.el("p", { cls: "kq-note", text: "In my hands: " + ctx.carrying }) : null,
      G.UI.btn("My prayer mat", {
        cls: "kq-bag-mat",
        icon: "mat",
        onClick: () => (G.UI.closeSheet("button"), G.PrayerMatSheet.open("bag")),
      }),
    );
    return openBoard({
      title: "My lost and found",
      label: "My bag",
      extras: [count(mine.length, all.length, "found")],
      pages: G.Line.pages(
        shown.map((t) => () => goodCard(t)),
        G.Line.fitShelf,
        "kq-shelf",
      ),
      foot,
      onClose: ctx.onClose,
    });
  }

  Object.assign(G.Screens, { missions, bag });
})((window.KQ = window.KQ || {}));
