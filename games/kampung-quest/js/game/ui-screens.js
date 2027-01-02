/* ============================================================================
 * FILE: ui-screens.js
 * PURPOSE: The screens behind Pause: the line of six stops, the settings, How to play, Credits; the map's opener, the
 *          keepsake shelf at home and the five-prayer day strip. Missions and Bag are in ui-boards.js.
 * BUSINESS CONTEXT: PLAY-038 (Pause is "Where to?", a line of stops); AC-15 (mute, pause, caption size,
 *   read-to-me, less motion; every control >= 48 px), design D ("day of prayers" strip in the
 *   map / pause screen).
 * DEPENDENCIES: ui-core.js, ui-line.js, pictures.js, names.js, minimap.js, KQ.Sim state passed in `ctx`.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;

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

  /** The help, in the words of what the player holds: a finger or a keyboard. */
  const howToLines = (touch) => [
    [
      "run",
      touch
        ? "Push the joystick to walk, all the way to run."
        : "Arrow keys or W A S D walk. Shift runs, Space jumps.",
    ],
    ["talk", touch ? "Find a star and tap Talk." : "Find a star and press E to talk."],
    ["bowl", "Hungry? Eat at the hawker stalls."],
    ["mosque", "You hear the azan? Wudu, then pray. Missions wait."],
  ];

  /** Open the How to play sheet: picture list, a read-aloud button and a 'Got it' close. */
  function howTo(ctx) {
    const list = U.el("ul", { cls: "kq-howto" });
    const lines = howToLines(G.Env.coarse);
    lines.forEach((i) =>
      list.appendChild(
        U.el("li", {}, G.Pictures.icon(i[0], "kq-ic-lg"), U.el("span", { text: i[1] })),
      ),
    );
    const read = G.UI.readButton(() => lines.map((i) => i[1]).join(" "));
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
    return U.el(
      "div",
      { cls: "kq-setting" + (options.length > 2 ? " is-wide" : "") },
      U.el("span", { text: label }),
      row,
    );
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

  /** The switch for fewer pictures a second (frame-pace.js). Only a phone or tablet has it: a computer has a fan. */
  const coolRow = (ctx) =>
    choice(
      G.Env.tablet ? "Keep tablet cool" : "Keep phone cool",
      ON_OFF,
      () => G.Settings.prefs.coolPhone,
      ctx.setCool,
    );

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
      choice("Picture quality", QUALITY, ctx.getQuality, ctx.setQuality),
      ...(G.Env.coarse ? [coolRow(ctx)] : []),
      choice("Read to me", ON_OFF, () => prefs.readToMe, ctx.setRead),
      choice("Character voices", ON_OFF, () => prefs.voices, ctx.setVoices),
      choice("Ambient sounds", ON_OFF, () => prefs.ambience, ctx.setAmbience),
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

  /** A sheet opened from the settings: the game stays paused, and closing it comes back to the settings. */
  function fromSettings(ctx, open) {
    open({ onClose: (why) => why !== "replaced" && (settings(ctx), G.Loop.setPaused(true)) });
    G.Loop.setPaused(true);
  }

  /** The buttons beside the settings: how to play, credits, another place, leave, start over. */
  function settingButtons(ctx) {
    return U.el(
      "div",
      { cls: "kq-col" },
      G.UI.btn("How to play", { icon: "book", onClick: () => fromSettings(ctx, howTo) }),
      G.UI.btn("Change region", {
        icon: "pin",
        onClick: () => fromSettings(ctx, G.Region.openSheet),
      }),
      G.UI.btn("Credits", { icon: "star", onClick: () => fromSettings(ctx, credits) }),
      G.UI.btn("Back to PlayPad", { icon: "exit", onClick: ctx.onSaveExit }),
      G.UI.btn("Start over", { icon: "refresh", onClick: ctx.onStartOver }),
      U.el("p", { cls: "kq-small", text: ctx.status }),
    );
  }

  /** The settings, one stop further than Pause. Closing goes back to Pause. */
  function settings(ctx) {
    const rows = U.el("div", { cls: "kq-col" }, settingRows(ctx));
    const box = U.el(
      "div",
      { cls: "kq-menu kq-settings" },
      G.UI.header("Settings"),
      U.el("div", { cls: "kq-pause-grid" }, rows, settingButtons(ctx)),
    );
    const onClose = (why) => (why === "replaced" ? ctx.onClose() : ctx.onBack());
    G.UI.openSheet({ el: box, label: "Settings", variant: "full", onClose });
    G.Loop.setPaused(true); // closing Pause let the game go on
  }

  /** The stops of the pause menu: [name, icon, what `ctx.onGo` is told]. */
  const STOPS = [
    ["Map", "map", "map"],
    ["Missions", "missions", "missions"],
    ["Bag", "backpack", "bag"],
    ["Clothes", "shirt", "clothes"],
    ["Settings", "gear", "settings"],
  ];

  /** Pause: a line of six stops. ctx: { settings handlers..., onGo(id), onBack, onSaveExit, onStartOver, onClose } */
  function pause(ctx) {
    const on = G.Line.stop({
      name: "Play on",
      icon: "play",
      cls: "is-go",
      go: () => G.UI.closeSheet("button"),
    });
    const stops = STOPS.map(([name, icon, id]) =>
      G.Line.stop({ name, icon, go: () => (id === "settings" ? settings(ctx) : ctx.onGo(id)) }),
    );
    const box = U.el(
      "div",
      { cls: "kq-menu kq-pausebox" },
      G.UI.header("Where to?"),
      G.Line.line([on].concat(stops)),
    );
    // a stray tap outside must not resume the game: Pause closes from Play on, the cross or Esc
    return G.UI.openSheet({
      el: box,
      label: "Paused",
      variant: "full",
      onClose: ctx.onClose,
      focus: ".kq-stop",
      dismissible: false,
    });
  }

  G.Screens = { keepsakeShelf, map, howTo, pause, settings, credits, dayStrip };
})((window.KQ = window.KQ || {}));
