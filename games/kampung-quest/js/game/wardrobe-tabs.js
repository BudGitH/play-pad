/* ============================================================================
 * FILE: wardrobe-tabs.js
 * PURPOSE: The tab panels of the tailor's wardrobe sheet: Character, Outfit, Colour, Pattern, Hair,
 *          Head, Shoes and Extras, each a grid of picture tiles (>= 48 px) built from the pure rules. The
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
  /** The two halves the two-tone silhouettes share. */
  const TRUNK =
    "M8.5 2.500 3 5l-.6 9.500 3 .4.8-5.900V14h11.600V9l.8 5.900 3-.4L21 5l-5.500-2.500a3.600 3.600 0 0 1-7 0z";
  const LEGS = "M6.400 14.400h11.200l.6 8.100h-4.700L12 17.500l-1.500 5h-4.700z";
  const SKIRT = "M6.600 14.400h10.800l1.800 8.100H4.800z";
  /** Silhouettes with a second part in a second tone: [garment, what lies on it]. */
  const TWO = {
    suit: [TRUNK, LEGS],
    skirtset: [TRUNK, SKIRT],
    blazer: [TRUNK + LEGS, "M9 3.200 12 11l3-7.800a3.600 3.600 0 0 1-6 0z"],
    blazerskirt: [TRUNK, SKIRT + "M9 3.200 12 11l3-7.800a3.600 3.600 0 0 1-6 0z"],
    dungarees: [
      LEGS + "M8 8h8v7H8zM8 3.200h1.600V8H8zM14.400 3.200H16V8h-1.600z",
      "M10 9.800h4v2.800h-4z",
    ],
    coat: [
      SHAPES.robe,
      "M9.500 3.200 12 10l2.500-6.800a3.600 3.600 0 0 1-5 0zM11.600 10h.8v12h-.8z",
    ],
    apron: [
      "M9.200 2h1v5h3.600V2h1v5H16v5l2.500 1.500L19 21H5l.5-7.500L8 12V7h1.200z",
      "M9.500 14.500h5v3h-5z",
    ],
    pocketvest: [
      "M8 2.500 5.500 4l.6 6L6 20h5V5.500zM16 2.500 18.500 4l-.6 6L18 20h-5V5.500z",
      "M6.800 9h3v3h-3zM14.200 9h3v3h-3zM6.800 15h3v3h-3zM14.200 15h3v3h-3z",
    ],
    bands: [
      TRUNK + LEGS,
      "M6.200 9.200h11.600v1.600H6.200zM6.200 12.400h11.600V14H6.200zM6 18.500h4.900V20H6zM13.100 18.500H18V20h-4.900z",
    ],
    space: [
      TRUNK + LEGS,
      "M9 8h6v3.500H9zM6.200 14h11.600v1.100H6.200zM3 13h2.600v1.200H3zM18.400 13H21v1.200h-2.600z",
    ],
  };
  const SHAPE_OF = {
    raglan: "suit",
    tracksuit: "suit",
    jersey: "suit",
    blazer: "blazer",
    dungarees: "dungarees",
    pelikat: "skirtset",
    casual: "skirtset",
    doctor: "coat",
    chef: "apron",
    baker: "apron",
    explorer: "pocketvest",
    firefighter: "bands",
    astronaut: "space",
    kaftan: "robe",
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
    kurung: "dress",
    dress: "dress",
    kebaya: "dress",
    pinafore: "dress",
  };

  /** A garment picture in a colour (the colours are the tailor's own constants, never player text). */
  function garment(outfitId, hex, girl) {
    const shape = SHAPE_OF[outfitId] || "tee";
    const kind = girl && shape === "blazer" ? "blazerskirt" : shape;
    const [main, detail] = TWO[kind] || [SHAPES[kind]];
    const edge = '" stroke="rgba(255,255,255,0.75)" stroke-width="0.7" d="';
    const over = detail ? '<path fill="rgba(0,0,0,0.34)" d="' + detail + '"/>' : "";
    const markup = '<path fill="' + hex + edge + main + '"/>' + over;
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
          U.el("b", { text: G.Hero.LABELS[gender] }),
        ),
      );
    });
    if (KQ.Sim.Hero.dresses(api.hero().gender)) return [row];
    const text =
      "Pudina is a toy made of solid blocks. His body is his outfit, so there is nothing to change.";
    return [row, U.el("p", { cls: "kq-note", text })];
  }

  /** The outfit grid, shelf by shelf: a garment picture in the colour the outfit would have now. */
  function outfitTab(api) {
    const R = api.rules();
    const girl = R === KQ.Sim.Hero.wardrobeFor("girl");
    const grid = U.el("div", { cls: "kq-wd-outfits", role: "group", "aria-label": "Outfits" });
    const addTile = (o) => {
      const hex = R.swatchOf(R.choose(api.draft(), o.id)).hex;
      const on = R.outfitOf(api.draft()).id === o.id;
      const t = tile(o.id, "outfit", garment(o.id, hex, girl), o.name, on, api.pickOutfit);
      t.title = o.blurb;
      t.setAttribute("aria-label", o.name + ". " + o.blurb);
      grid.appendChild(t);
    };
    KQ.Sim.Catalog.GROUPS.forEach((g) => {
      const shelf = R.OUTFITS.filter((o) => o.group === g.id);
      if (!shelf.length) return;
      grid.appendChild(U.el("h3", { cls: "kq-h3 kq-wd-shelf", text: g.name }));
      shelf.forEach(addTile);
    });
    return [grid];
  }

  /** The shoes: a picture of a pair in each colour ("With outfit" shows the outfit's own). */
  function shoesTab(api) {
    const R = api.rules();
    const f = R.fill(api.draft());
    const own = R.outfitOf(api.draft()).dress(R.swatchOf(api.draft())).shoes || "#e0b088";
    const grid = U.el("div", { cls: "kq-wd-outfits", role: "group", "aria-label": "Shoes" });
    KQ.Sim.Catalog.SHOES.forEach((s) => {
      const pic = G.WardrobePics.shoePic(s.hex || own, Boolean(s.open));
      grid.appendChild(tile(s.id, "shoes", pic, s.name, f.shoes === s.id, api.pickShoes));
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
      if (blocked && !C.isHelmet(id) && id !== "auto" && id !== "none") t.disabled = true;
      grid.appendChild(t);
    });
    const out = [grid];
    if (blocked)
      out.push(
        U.el("p", {
          cls: "kq-note",
          text: "A helmet fits over a hijab. To wear another hat, choose a hair style.",
        }),
      );
    return out;
  }

  /** The extras: each a toggle tile with an icon. */
  function extrasTab(api) {
    const R = api.rules();
    const f = R.fill(api.draft());
    const grid = U.el("div", { cls: "kq-wd-outfits", role: "group", "aria-label": "Extras" });
    const covered = R.girl && KQ.Sim.Hero.isCovered(api.hero());
    KQ.Sim.Catalog.EXTRAS.forEach((x) => {
      const on = f.extras.indexOf(x.id) !== -1;
      const t = tile(x.id, "extra", G.WardrobePics.extraIcon(x.id), x.name, on, api.toggleExtra);
      t.disabled = covered && x.id === "scarf";
      grid.appendChild(t);
    });
    const note = "A hijab is already a scarf. Choose a hair style to wear another one.";
    return covered ? [grid, U.el("p", { cls: "kq-note", text: note })] : [grid];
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
    { id: "shoes", name: "Shoes", build: shoesTab },
    { id: "extras", name: "Extras", build: extrasTab },
  ];

  G.WardrobeTabs = { TABS, garment, SHAPE_OF };
})((window.KQ = window.KQ || {}));
