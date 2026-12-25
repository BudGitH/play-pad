/* ============================================================================
 * FILE: ui-screens.js
 * PURPOSE: The dock screens: My missions board, Bag (stickers, carrying, look), Map (with the
 *          five-prayer day strip), How to play, and the Pause dialog with its settings.
 * BUSINESS CONTEXT: AC-11 (a mission board of >= 8 missions), AC-15 (mute, pause, caption size,
 *   read-to-me, less motion; every control >= 48 px), design D ("day of prayers" strip in the
 *   map / pause screen).
 * DEPENDENCIES: ui-core.js, pictures.js, names.js, minimap.js, KQ.Sim state passed in `ctx`.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;

  /** A mission tile's small line: done, doing now, or who gives it; a timed one shows its best time and stars. */
  function missionMark(m, status, best) {
    if (status === "active") return "Doing now";
    if (status === "waiting") return "Kept, waiting";
    if (best) {
      const n = KQ.Sim.Course.stars(KQ.Sim.COURSES[m.medal], best);
      return "★".repeat(n) + "☆".repeat(3 - n) + " " + Math.round(best) + " s";
    }
    return status === "done" ? "Done" : G.Names.npc(m.giver);
  }

  /** One mission: a button that says what a tap does (`go`), or a plain picture when there is nothing to do. */
  function missionTile(m, status, best, go) {
    const mark = missionMark(m, status, best);
    const done = status === "done";
    const spoken = best ? "Best time " + Math.round(best) + " seconds" : mark;
    const hint = go ? (done ? ". Play again" : ". Show me the way") : "";
    return U.el(
      go ? "button" : "div",
      {
        cls: "kq-tile is-" + status + (go ? "" : " kq-static"),
        type: go ? "button" : null,
        tabindex: go ? null : "0",
        role: go ? null : "group",
        "aria-label": m.title + ". " + spoken + hint,
        on: go ? { click: go } : null,
      },
      U.el(
        "span",
        { cls: "kq-tile-ic" },
        done ? G.Pictures.icon("check", "kq-ic-lg") : G.Pictures.missionIcon(m.id),
      ),
      U.el("b", { text: m.title }),
      U.el("span", { cls: "kq-small", text: mark }),
    );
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

  /** My missions. ctx: { sim, onClose } */
  function missions(ctx) {
    const sim = ctx.sim;
    const done = sim.missions.completed();
    const activeId = sim.missions.active() && sim.missions.active().id;
    const paused = sim.missions.isPausedNow();
    const grid = U.el("div", { cls: "kq-grid kq-grid-missions" });
    const all = sim.missions.board();
    const statusOf = (m) =>
      m.id === activeId ? (paused ? "waiting" : "active") : done.indexOf(m.id) !== -1 ? "done" : "new"; // prettier-ignore
    const rank = (m) =>
      ({ active: 0, waiting: 0, new: m.area === "go" ? 1 : 2, done: 3 })[statusOf(m)];
    const shown = all.slice().sort((a, b) => rank(a) - rank(b)); // rides and races first, done ones last
    shown.forEach(function (m) {
      const status = statusOf(m);
      const best = sim.missions.bestOf(m.id);
      grid.appendChild(missionTile(m, status, best, missionTap(m, status, sim)));
    });
    const left = all.filter((m) => done.indexOf(m.id) === -1).length;
    const msg = missionNote(left, all.length, sim);
    const note = U.el("p", { cls: "kq-note" + (paused ? " is-prayer" : ""), text: msg });
    const read = G.UI.readButton(() => msg);
    const title = "My missions · " + (all.length - left) + " of " + all.length + " done";
    const head = G.UI.header(title, { extras: [read] });
    const box = U.el("div", { cls: "kq-menu" }, head, note, grid);
    return G.UI.openSheet({ el: box, label: "My missions", onClose: ctx.onClose });
  }

  /**
   * Build one sticker cell; collected stickers show a star, others a faded placeholder, both
   * labelled for screen readers.
   */
  function stickerCell(s, owned) {
    return U.el(
      "span",
      {
        cls: "kq-sticker" + (owned ? " is-owned" : ""),
        title: s.name,
        "aria-label": s.name + (owned ? ", collected" : ", not yet"),
      },
      G.Pictures.icon(owned ? "star" : "sticker"),
      U.el("span", { cls: "kq-small", text: s.name }),
    );
  }

  /** What the hero bought in the shops of this region: a picture each, and how many there are to find. */
  function keepsakeShelf(sim) {
    const all = KQ.Sim.Goods.keepsakes(KQ.region);
    const mine = all.filter((g) => sim.keepsakes.has(g.id));
    const shelf = U.el("div", { cls: "kq-stickers" });
    mine.forEach((g) =>
      shelf.appendChild(
        U.el(
          "span",
          { cls: "kq-sticker is-owned", title: g.name, "aria-label": g.name },
          G.Pictures.dish(g.id, 44),
          U.el("span", { cls: "kq-small", text: g.name }),
        ),
      ),
    );
    const where = KQ.region === "haramain" ? "the Hijaz lane" : "the Town and Gelam Bay";
    return [
      U.el("h3", { cls: "kq-h3", text: "Keepsakes " + mine.length + " of " + all.length }),
      mine.length
        ? shelf
        : U.el("p", {
            cls: "kq-small",
            text: "Look into the shops of " + where + " to find some.",
          }),
    ];
  }

  /** The shops of this region the hero has explored (shop-visit.js): a stamp each, and how many there are. */
  function shopStamps(sim) {
    const all = KQ.Sim.Visit.all(KQ.region);
    const mine = all.filter((s) => sim.visits.has(s.id));
    const row = U.el("div", { cls: "kq-stickers kq-stamps" });
    mine.forEach((s) =>
      row.appendChild(
        U.el(
          "span",
          { cls: "kq-sticker is-owned", title: G.ShopVisit.nice(s.sign) },
          U.el("span", { cls: "kq-stamp", "aria-hidden": "true", text: s.emoji }),
          U.el("span", { cls: "kq-small", text: G.ShopVisit.nice(s.sign) }),
        ),
      ),
    );
    return [
      U.el("h3", { cls: "kq-h3", text: "Places explored " + mine.length + " of " + all.length }),
      mine.length
        ? row
        : U.el("p", { cls: "kq-small", text: "Tap Explore inside a shop to look round and make something. The clinic counts too." }), // prettier-ignore
    ];
  }

  /** Bag. ctx: { sim, carrying: string|null, outfitName } */
  function bag(ctx) {
    const have = ctx.sim.missions.stickers();
    const grid = U.el("div", { cls: "kq-stickers" });
    KQ.Sim.STICKERS.forEach((s) => grid.appendChild(stickerCell(s, have.indexOf(s.id) !== -1)));
    const carrying = ctx.carrying
      ? "You are carrying: " + ctx.carrying + "."
      : "You are not carrying anything for a mission.";
    const box = U.el(
      "div",
      { cls: "kq-menu" },
      G.UI.header("My bag"),
      U.el("p", { cls: "kq-note", text: carrying }),
      U.el("p", {
        cls: "kq-small",
        text: "Look: " + ctx.outfitName + " · Coins: " + ctx.sim.economy.coins,
      }),
      U.el("h3", {
        cls: "kq-h3",
        text: "Stickers " + have.length + " of " + KQ.Sim.STICKERS.length,
      }),
      grid,
      ...keepsakeShelf(ctx.sim),
      ...shopStamps(ctx.sim),
      G.UI.btn("My prayer mat", {
        cls: "kq-bag-mat",
        icon: "mat",
        onClick: () => (G.UI.closeSheet("button"), G.PrayerMatSheet.open("bag")),
      }),
    );
    return G.UI.openSheet({ el: box, label: "My bag", onClose: ctx.onClose });
  }

  /** The five-prayer day strip: name, time, raka'at, status. */
  function dayStrip(sim) {
    const row = U.el("ol", { cls: "kq-day" });
    sim.prayer.state().prayers.forEach(function (p) {
      const st = p.status;
      const words = G.Names.prayerStatus(p);
      row.appendChild(
        U.el(
          "li",
          {
            cls: "kq-day-item is-" + st + (p.home ? " is-home" : ""),
            "aria-label": p.label + " " + p.time + ", " + p.rakaat + " rakaat, " + words,
          },
          G.Pictures.icon(st === "done" || st === "qada-done" ? "check" : "mosque"),
          U.el("b", { text: p.label }),
          U.el("span", { cls: "kq-small", text: p.time + " · " + p.rakaat }),
          U.el("span", { cls: "kq-small", text: words }),
        ),
      );
    });
    return row;
  }

  /** Full map screen (bigmap.js): the whole region, zoom and pan, places, go-here. ctx: { onClose } */
  function map(ctx) {
    return G.BigMap.open(ctx);
  }

  const HOWTO = [
    [
      "run",
      "Walk with W A S D or the arrow keys, or the joystick. Hold Shift, or push the joystick right to its edge, to run. Space or the Jump button jumps, even while you walk.",
    ],
    ["talk", "Walk up to a neighbour with a star and press E or the Talk button."],
    ["bowl", "Buy food at the hawker stalls. It fills your food meter."],
    [
      "mosque",
      "When you hear the azan, walk to the mosque, take wudu, then pray. Missions wait for you.",
    ],
  ];

  /** Open the How to play sheet: picture list, a read-aloud button and a 'Got it' close. */
  function howTo(ctx) {
    const list = U.el("ul", { cls: "kq-howto" });
    HOWTO.forEach((i) =>
      list.appendChild(
        U.el("li", {}, G.Pictures.icon(i[0], "kq-ic-lg"), U.el("span", { text: i[1] })),
      ),
    );
    const read = G.UI.readButton(() => HOWTO.map((i) => i[1]).join(" "));
    const ok = G.UI.btn("Got it", {
      cls: "primary",
      icon: "check",
      onClick: () => G.UI.closeSheet("button"),
    });
    const box = U.el(
      "div",
      { cls: "kq-menu kq-card" },
      G.UI.header("How to play", { extras: [read] }),
      list,
      U.el("div", { cls: "kq-bubble-actions" }, ok),
    );
    const onClose = ctx && ctx.onClose;
    return G.UI.openSheet({
      el: box,
      label: "How to play",
      onClose,
      focus: ".kq-bubble-actions button",
    });
  }

  /**
   * Build a segmented control (e.g. Sound, Caption size) from [value, label] options that
   * re-renders on each pick.
   */
  function choice(label, options, get, set) {
    const row = U.el("div", { cls: "kq-seg", role: "group", "aria-label": label });
    const fill = () => {
      U.clear(row);
      options.forEach(function (o) {
        const on = get() === o[0];
        row.appendChild(
          U.el("button", {
            type: "button",
            cls: "kq-seg-btn" + (on ? " is-on" : ""),
            "aria-pressed": String(on),
            text: o[1],
            on: { click: () => (set(o[0]), G.Audio.play("tap"), fill()) },
          }),
        );
      });
    };
    fill();
    return U.el("div", { cls: "kq-setting" }, U.el("span", { text: label }), row);
  }

  const YES_NO = [
    [false, "On"],
    [true, "Off"],
  ];
  const ON_OFF = [
    [true, "On"],
    [false, "Off"],
  ];
  const QUALITY = [
    ["auto", "Auto"],
    ["low", "Low"],
    ["med", "Medium"],
    ["high", "High"],
  ];
  const MOTION = [
    ["follow", "Follow device"],
    ["on", "On"],
    ["off", "Off"],
  ];
  const CAPTION = [
    ["large", "Large"],
    ["normal", "Normal"],
  ];

  /**
   * Build the Pause screen's setting rows (sound, fixed always-on azan captions, caption size, read
   * to me, quality, ...).
   */
  function settingRows(ctx) {
    const prefs = G.Settings.prefs;
    const fixed = U.el(
      "div",
      { cls: "kq-setting" },
      U.el("span", { text: "Azan captions" }),
      U.el("b", { cls: "kq-pill", text: "Always on" }),
    );
    return [
      choice("Sound", YES_NO, ctx.getMuted, ctx.setMuted),
      fixed,
      choice("Caption size", CAPTION, () => prefs.captionSize, ctx.setCaption),
      choice("Read to me", ON_OFF, () => prefs.readToMe, ctx.setRead),
      choice("Character voices", ON_OFF, () => prefs.voices, ctx.setVoices),
      choice("Ambient sounds", ON_OFF, () => prefs.ambience, ctx.setAmbience),
      choice("Picture quality", QUALITY, ctx.getQuality, ctx.setQuality),
      choice("Less motion", MOTION, () => prefs.lessMotion, ctx.setMotion),
    ];
  }

  const AZAN_CREDIT = {
    title: 'Azan: "The Adhan - Muslim Call to Prayer - Aaqib Azeez"',
    author: "by Atcovi (Wikimedia Commons); reciter named in the title: Aaqib Azeez.",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3",
    changes: "Changes: volume reduced, 20 ms fade-in, re-encoded to Vorbis and MP3.",
  };

  /** An external link that opens in a new tab with noopener noreferrer. */
  function link(url, text) {
    return U.el("a", { href: url, target: "_blank", rel: "noopener noreferrer", text });
  }

  /** Build one titled block of credit lines for the Credits screen. */
  function creditBlock(title, lines) {
    const kids = [U.el("h3", { cls: "kq-h3", text: title })];
    lines.forEach((l) => kids.push(U.el("p", { cls: "kq-credit-line" }, l)));
    return U.el("section", { cls: "kq-credit-block" }, kids);
  }

  /** Credits: the azan's CC BY-SA 4.0 attribution, the textures and the prayer times. */
  function credits(ctx) {
    const a = AZAN_CREDIT;
    const box = U.el(
      "div",
      { cls: "kq-menu kq-card kq-credits" },
      G.UI.header("Credits"),
      creditBlock("Azan (call to prayer)", [
        a.title + " " + a.author,
        ["Licence: ", link(a.licenceUrl, a.licence + " (" + a.licenceUrl + ")")],
        ["Source: ", link(a.sourceUrl, "commons.wikimedia.org, The Adhan - Aaqib Azeez")],
        a.changes,
      ]),
      creditBlock("Photo textures", [
        ["ambientCG (", link("https://ambientcg.com", "ambientcg.com"), "), CC0 1.0."],
      ]),
      creditBlock("Prayer times", [
        "Singapore, 26 November 2026: MUIS Muslim Prayer Timetable 2026, published on data.gov.sg under the Singapore Open Data Licence.",
      ]),
    );
    return G.UI.openSheet({
      el: box,
      label: "Credits",
      onClose: ctx && ctx.onClose,
      focus: ".kq-icon-btn",
    });
  }

  /** Credits from the pause menu: the game stays paused, and closing returns to the pause menu. */
  function openCredits(ctx) {
    credits({ onClose: (why) => why !== "replaced" && (pause(ctx), G.Loop.setPaused(true)) });
    G.Loop.setPaused(true);
  }

  /**
   * Build the Pause screen's buttons: Resume, How to play, Credits, Save and go to PlayPad, Start
   * over.
   */
  function pauseButtons(ctx) {
    const resume = G.UI.btn("Resume", {
      cls: "primary kq-big",
      icon: "play",
      onClick: () => G.UI.closeSheet("button"),
    });
    return U.el(
      "div",
      { cls: "kq-col" },
      resume,
      G.UI.btn("How to play", { icon: "book", onClick: ctx.onHowTo }),
      G.UI.btn("Credits", { icon: "star", onClick: () => openCredits(ctx) }),
      G.UI.btn("Change region", { icon: "mosque", onClick: ctx.onChangeRegion }),
      G.UI.btn("Save and go to PlayPad", { icon: "home", onClick: ctx.onSaveExit }),
      G.UI.btn("Start over", { icon: "refresh", onClick: ctx.onStartOver }),
      U.el("p", { cls: "kq-small", text: ctx.status }),
    );
  }

  /** Pause dialog. ctx: { settings handlers..., onHowTo, onSaveExit, onStartOver, onClose } */
  function pause(ctx) {
    const right = U.el("div", { cls: "kq-col" }, settingRows(ctx));
    const box = U.el(
      "div",
      { cls: "kq-menu kq-pausebox" },
      G.UI.header("Paused", { close: false }),
      U.el("div", { cls: "kq-pause-grid" }, pauseButtons(ctx), right),
    );
    // a stray tap outside must not resume the game: Pause closes from its Resume button (or Esc)
    return G.UI.openSheet({
      el: box,
      label: "Paused",
      onClose: ctx.onClose,
      focus: ".kq-big",
      dismissible: false,
    });
  }

  G.Screens = { missions, bag, keepsakeShelf, map, howTo, pause, credits, dayStrip };
})((window.KQ = window.KQ || {}));
