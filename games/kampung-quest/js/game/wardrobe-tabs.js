/* ============================================================================
 * FILE: wardrobe-tabs.js
 * PURPOSE: The tab panels of the tailor's wardrobe sheet: Character, Outfit, Colour, Pattern, Hair,
 *          Head and Extras, each a grid of picture tiles (>= 48 px) built from the pure rules. The
 *          controller (wardrobe.js) owns the state and hands this file an `api`.
 * BUSINESS CONTEXT: owner request "add variety when changing clothes, hairstyles etc.": a child
 *   picks by looking; every tile is a picture with a short name under it.
 * DEPENDENCIES: KQ.Sim.Catalog / Hero (data), G.WardrobePics (head, pattern, extras pictures),
 *   G.Hero (character pictures), G.Pictures (tick icon), util.js. Text only through textContent.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;

  /** Garment outlines (24 x 24, our own constants) the outfit tiles are drawn from. */
  const SHAPES = {
    tee: "M8.5 3 3 6l2 4.2 2-1V21h10V9.2l2 1L21 6l-5.5-3a3.6 3.6 0 0 1-7 0z",
    tunic:
      "M8.5 2.5 3 5l-.6 11.5 3 .5.8-7.6L7 22h10l.8-12.6.8 7.6 3-.5L21 5l-5.5-2.5a3.6 3.6 0 0 1-7 0z",
    robe: "M9 2.5 3.5 5 3 17l3 .5.5-8L6 22h12l-.5-12.5.5 8 3-.5-.5-12-5.5-2.5a3.6 3.6 0 0 1-6 0z",
    jacket:
      "M8.5 2.5 3 5l-.6 11.5 3 .5.8-7.6L7 20h10l.8-10.6.8 7.6 3-.5L21 5l-5.5-2.5a3.6 3.6 0 0 1-7 0zM11.5 6h1v14h-1z",
    vest: "M8 2.500 5.500 3.500l.5 5.500L7 10v8h10v-8l1-1 .5-5.500L16 2.500a4 4.500 0 0 1-8 0zM7 18.600h10l.6 4h-4.400l-1.200-2-1.200 2H6.400z",
    dress:
      "M9 2.5 4 5l-1 11 3 .4.9-6.4.6 2.6L5 22.5h14l-2.5-9.9.6-2.6.9 6.4 3-.4-1-11-5-2.5a3.4 3.4 0 0 1-6 0z",
  };
  const SHAPE_OF = {
    own: "vest",
    classic: "jacket",
    baju_melayu: "tunic",
    raya: "tunic",
    batik: "tunic",
    tee: "tee",
    polo: "tee",
    football: "tee",
    school: "tee",
    sporty: "tee",
    kurta: "tunic",
    thobe: "robe",
    jubah: "robe",
    abaya: "robe",
    raincoat: "jacket",
    hoodie: "jacket",
    tracksuit: "jacket",
    kurung: "dress",
    dress: "dress",
    kebaya: "dress",
    pinafore: "dress",
  };

  /** A garment picture in a colour (the colours are the tailor's own constants, never player text). */
  function garment(outfitId, hex) {
    const shape = SHAPES[SHAPE_OF[outfitId] || "tee"];
    const markup =
      '<path fill="' +
      hex +
      '" stroke="rgba(255,255,255,0.75)" stroke-width="0.7" d="' +
      shape +
      '"/>';
    const el = U.svgFrom(markup, "kq-wd-pic");
    el.setAttribute("width", "44");
    el.setAttribute("height", "44");
    return el;
  }

  /** A picture tile button: a picture, a short name, a data key and a pressed state. */
  function tile(key, dataAttr, pic, name, on, onPick) {
    const el = U.el(
      "button",
      {
        type: "button",
        cls: "kq-tile kq-wd-tile" + (on ? " is-now" : ""),
        "aria-pressed": String(Boolean(on)),
        "aria-label": name,
        "data-key": dataAttr + ":" + key,
        [dataAttr === "outfit" ? "data-outfit" : "data-" + dataAttr]: key,
        on: { click: () => onPick(key) },
      },
      pic,
      U.el("b", { text: name }),
    );
    return el;
  }

  /** A colour disc button (48 px). */
  function disc(colour, cls, data, on, onPick) {
    const el = U.el("button", {
      type: "button",
      cls: cls + (on ? " is-on" : ""),
      "aria-pressed": String(Boolean(on)),
      "aria-label": colour.name,
      title: colour.name,
      "data-key": data + ":" + colour.id,
      ["data-" + data]: colour.id,
      style: "--sw:" + colour.hex + ";",
      on: { click: () => onPick(colour.id) },
    });
    if (on) el.appendChild(G.Pictures.icon("check", "kq-wd-tick"));
    return el;
  }

  /** A titled group: a small heading and the content. */
  function group(title, content, cls) {
    return U.el(
      "div",
      { cls: "kq-wd-group" + (cls ? " " + cls : "") },
      U.el("h3", { cls: "kq-h3", text: title }),
      content,
    );
  }

  /** The hero cards. */
  function characterTab(api) {
    const row = U.el("div", { cls: "kq-wd-who", role: "group", "aria-label": "Hero" });
    G.Hero.CHOICES.forEach((gender) => {
      const on = api.hero().gender === gender;
      row.appendChild(
        U.el(
          "button",
          {
            type: "button",
            cls: "kq-hero-card kq-wd-gender" + (on ? " is-on" : ""),
            "aria-pressed": String(on),
            "data-hero": gender,
            "data-key": "hero:" + gender,
            on: { click: () => api.pickGender(gender) },
          },
          U.svgFrom(G.Hero.PICTURES[gender], "kq-hero-pic"),
          U.el("b", { text: gender.charAt(0).toUpperCase() + gender.slice(1) }),
        ),
      );
    });
    return [row];
  }

  /** The outfit grid: a garment picture in the colour the outfit would have now. */
  function outfitTab(api) {
    const R = api.rules();
    const grid = U.el("div", { cls: "kq-wd-outfits", role: "group", "aria-label": "Outfits" });
    R.OUTFITS.forEach((o) => {
      const hex = R.swatchOf(R.choose(api.draft(), o.id)).hex;
      const on = R.outfitOf(api.draft()).id === o.id;
      const t = tile(o.id, "outfit", garment(o.id, hex), o.name, on, api.pickOutfit);
      t.title = o.blurb;
      t.setAttribute("aria-label", o.name + ". " + o.blurb);
      grid.appendChild(t);
    });
    return [grid];
  }

  /** The colour discs of the outfit. */
  function colourTab(api) {
    const R = api.rules();
    const cur = R.swatchOf(api.draft()).id;
    const row = U.el("div", { cls: "kq-wd-swatches", role: "group", "aria-label": "Colours" });
    R.outfitOf(api.draft()).palette.forEach((c) =>
      row.appendChild(disc(c, "kq-wd-swatch", "tone", c.id === cur, api.pickTone)),
    );
    return [row];
  }

  /** Pattern swatches in the outfit's colour. */
  function patternTab(api) {
    const R = api.rules();
    const C = KQ.Sim.Catalog;
    const f = R.fill(api.draft());
    const spec = R.specFor(api.draft());
    const grid = U.el("div", { cls: "kq-wd-outfits", role: "group", "aria-label": "Patterns" });
    R.patternsOf(api.draft()).forEach((id) => {
      const ink = spec.patternInk || C.patternInk(spec.torso, R.swatchOf(api.draft()).alt);
      const pic = G.WardrobePics.patternPic(id, spec.torso, ink);
      grid.appendChild(
        tile(id, "pattern", pic, C.byId(C.PATTERNS, id).name, f.pattern === id, api.pickPattern),
      );
    });
    return [grid];
  }

  /** The haircut tiles of the boy or Dani: a head picture each, in the chosen hair colour. */
  function boyHairTab(api) {
    const R = api.rules();
    const C = KQ.Sim.Catalog;
    const f = R.fill(api.draft());
    const grid = U.el("div", { cls: "kq-wd-outfits", role: "group", "aria-label": "Haircuts" });
    C.HAIRS.forEach((h) => {
      const spec = R.headFor(R.pickHair(R.patch(api.draft(), { hat: "auto" }), h.id));
      const on = f.hair === h.id;
      grid.appendChild(
        tile(h.id, "hair", G.WardrobePics.headPic(spec, api.who()), h.name, on, api.pickHair),
      );
    });
    return [grid, hairColours(api, f)];
  }

  /** The three natural hair colours. */
  function hairColours(api, f) {
    const row = U.el("div", { cls: "kq-wd-swatches", role: "group", "aria-label": "Hair colour" });
    KQ.Sim.Catalog.HAIR_TONES.forEach((c) =>
      row.appendChild(disc(c, "kq-wd-swatch", "hairtone", c.id === f.hairTone, api.pickHairTone)),
    );
    return group("Hair colour", row);
  }

  /** The girl's hair and hijab styles (a head picture each) and the scarf colours. */
  function girlHairTab(api) {
    const H = KQ.Sim.Hero;
    const R = api.rules();
    const w = R.patch(api.draft(), { hat: "none" });
    const grid = U.el("div", {
      cls: "kq-wd-outfits",
      role: "group",
      "aria-label": "Hair or hijab",
    });
    H.STYLES.forEach((s) => {
      const spec = H.headFor(Object.assign({}, api.hero(), { style: s.id }), w);
      const on = api.hero().style === s.id;
      grid.appendChild(
        tile(s.id, "style", G.WardrobePics.headPic(spec, api.who()), s.name, on, api.pickStyle),
      );
    });
    const scarves = U.el("div", {
      cls: "kq-wd-swatches",
      role: "group",
      "aria-label": "Scarf and ribbon colour",
    });
    H.SCARVES.forEach((c) =>
      scarves.appendChild(
        disc(c, "kq-wd-scarf", "scarf", api.hero().scarf === c.id, api.pickScarf),
      ),
    );
    const out = [grid, group("Scarf and ribbon colour", scarves)];
    if (!H.isCovered(api.hero())) out.push(hairColours(api, R.fill(api.draft())));
    return out;
  }

  /** The hats (or "No hat"), each a head picture on the current haircut. */
  function headTab(api) {
    const R = api.rules();
    const C = KQ.Sim.Catalog;
    const f = R.fill(api.draft());
    const girl = R.girl;
    const blocked = girl && KQ.Sim.Hero.isCovered(api.hero());
    const grid = U.el("div", { cls: "kq-wd-outfits", role: "group", "aria-label": "Head pieces" });
    R.hatsOf().forEach((id) => {
      const w = R.patch(api.draft(), { hat: id });
      const spec = girl ? KQ.Sim.Hero.headFor(api.hero(), w) : R.headFor(w);
      const t = tile(
        id,
        "hat",
        G.WardrobePics.headPic(spec, api.who()),
        C.byId(C.HATS, id).name,
        f.hat === id,
        api.pickHat,
      );
      if (blocked && id !== "auto" && id !== "none") t.disabled = true;
      grid.appendChild(t);
    });
    const out = [grid];
    if (blocked)
      out.push(
        U.el("p", {
          cls: "kq-note",
          text: "A hijab is already a head covering. Choose a hair style to wear a hat.",
        }),
      );
    return out;
  }

  /** The extras: each a toggle tile with an icon. */
  function extrasTab(api) {
    const R = api.rules();
    const f = R.fill(api.draft());
    const grid = U.el("div", { cls: "kq-wd-outfits", role: "group", "aria-label": "Extras" });
    KQ.Sim.Catalog.EXTRAS.forEach((x) => {
      grid.appendChild(
        tile(
          x.id,
          "extra",
          G.WardrobePics.extraIcon(x.id),
          x.name,
          f.extras.indexOf(x.id) !== -1,
          api.toggleExtra,
        ),
      );
    });
    return [grid];
  }

  /** The tabs in order; the girl's Hair tab is her styles and scarves. */
  const TABS = [
    { id: "character", name: "Character", build: characterTab },
    { id: "outfit", name: "Outfit", build: outfitTab },
    { id: "colour", name: "Colour", build: colourTab },
    { id: "pattern", name: "Pattern", build: patternTab },
    {
      id: "hair",
      name: "Hair",
      build: (api) => (api.rules().girl ? girlHairTab(api) : boyHairTab(api)),
    },
    { id: "head", name: "Head", build: headTab },
    { id: "extras", name: "Extras", build: extrasTab },
  ];

  G.WardrobeTabs = { TABS, garment, SHAPE_OF };
})((window.KQ = window.KQ || {}));
