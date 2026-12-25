/* ============================================================================
 * FILE: hero-look.js
 * PURPOSE: The boy (Adam) and the girl (Aina) in the villager style: their bodies, their faces, and what each tailor
 *          outfit, hat, haircut, hijab, extra and the ihram is made of (pieces, prints and colours of the kit).
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-12): the two heroes are made like everyone
 *   else, and keep every outfit they could wear and what makes them themselves.
 * HOW IT WORKS: F.heroLook(spec, headSpec, ihram) reads the same plain outfit spec the wardrobe always made
 *   (KQ.Sim.Wardrobe.specFor over CAST.hero or HERO_GIRL) and returns the `villager` part of a figure spec. The print
 *   style of the outfit names its recipe (TOPS). hero-wear.js puts the result on the hero's rig.
 * DEPENDENCIES: cast.js, folk-builds.js, villager-paint.js, wardrobe-catalog.js (shade). No THREE. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const WHITE = "#f6f5f0";
  const CLOTH = "#f7f6f1";
  const plain = (hex) => ({ style: "plain", hexes: [hex] });
  const dark = (hex, k) => KQ.Sim.Catalog.shade(hex, k === undefined ? -0.18 : k);

  /** Both stand 1.38 m, a head above the neighbours' children (models/folk-reference.svg is drawn from these). */
  const TALL = { h: 1.38, head: 0.495, face: 0.236, knee: 0.27, hip: 0.44 };
  const BODY = {
    boy: Object.assign({}, F.FOLK_KINDS.boy, TALL, { arm: 0.44 }),
    girl: Object.assign({}, F.FOLK_KINDS.girl, TALL, { arm: 0.42 }),
  };
  const FACE = {
    boy: { eye: 0.2, wide: 0.29, blush: 0.2, mouth: "smile", brow: { w: 0.062 }, freckles: true },
    girl: {
      ...{ eye: 0.205, lash: 3, wide: 0.23, blush: 0.36, mouth: "smile", lip: "#c4585a" },
      brow: { w: 0.038, hex: "#4a2e1c" },
    },
  };
  Object.keys(BODY).forEach((k) => (F.VillagerBuilds["hero_" + k] = F.folkBuild(BODY[k])));

  // ---------- clothes ----------
  const LONG = (s) => (s.skirt && s.skirt.lower ? ["skirt"] : ["trousers"]);
  /** What is under the hem: shorts to the knee with socks, or long trousers. */
  const legs = (s) => (s.bareShins ? ["threeq", "socks"] : ["trousers"]);
  const sleeved = (s) => (s.sleeves === "long" ? "longtee" : "tee");
  const accentOf = (s) => (s.print && s.print.accent) || dark(s.torso);
  const number = (s, text) => ({
    kind: "number",
    size: 30,
    hexes: [accentOf(s), s.torso],
    text,
    back: true,
    ...(s.female && { y: 0.56 }), // below the cape of a hijab
  });

  /** Recipes by print style: the kit pieces of an outfit and what is special about its colours. */
  const TOPS = {
    zip(s) {
      if (s.skirt)
        return {
          wear: ["kurunglong", "zipcoat", "hood", "trousers"],
          hues: { over: dark(s.torso, -0.1), trim: accentOf(s) },
        };
      const hues = { trim: accentOf(s) };
      const badge = s.print.badge && { kind: "spot", size: 13, hexes: [s.print.badge], at: 0.15 };
      return { wear: [sleeved(s), "zip", "collar"].concat(legs(s)), hues, badge };
    },
    baju_melayu(s) {
      if (s.skirt && s.skirt.top)
        return { wear: ["kurunglong", "trousers"], hues: { trim: accentOf(s) } };
      return { wear: ["baju", "trousers", "sampin"], hues: { over: s.skirt.upper } };
    },
    tee: (s) => ({
      wear: ["tee"].concat(legs(s)),
      badge: { kind: "star", size: 26, hexes: [accentOf(s)] },
    }),
    sports: (s) => ({
      wear: [sleeved(s)].concat(legs(s)),
      hues: { trim: accentOf(s) },
      badge: number(s, (s.print && s.print.number) || "7"),
    }),
    school: (s) => ({
      wear: ["tee", "collar", "tie", "trousers"],
      hues: { tie: accentOf(s), trim: "#e3e1d8" },
    }),
    hoodie: (s) => ({
      wear: ["longtee", "hood"].concat(LONG(s)),
      hues: { over: dark(s.torso, -0.08) },
    }),
    shirt: (s) => ({
      wear: [sleeved(s), "collar"].concat(legs(s)),
      hues: { trim: s.print.collar ? accentOf(s) : dark(s.torso) },
    }),
    thobe: (s) => ({ wear: ["thobe"], hues: { trim: accentOf(s) } }),
    jubah: (s) => ({
      wear: [s.female ? "abaya" : "thobe"],
      hues: { trim: accentOf(s) },
    }),
    kurung: (s) => ({ wear: ["kurunglong", "skirt"], hues: { trim: accentOf(s) } }),
    dress: (s) => ({
      wear: ["kurunglong", "collar", "trousers"],
      hues: { trim: accentOf(s) },
      badge: { kind: "bow", size: 26, hexes: [accentOf(s)], at: 0, y: 0.6 },
    }),
    tunic: (s) => ({
      wear: ["kurunglong", "trousers"],
      hues: { trim: accentOf(s) },
      badge: { kind: "neckline", size: 40, hexes: [accentOf(s), "#fbfaf6"], y: 0.2 },
    }),
    kebaya: (s) => ({ wear: ["longtee", "skirt"], hues: { trim: accentOf(s) } }),
    pinafore: (s) => ({
      wear: ["longtee", "pinafore", "skirt"],
      top: s.arms,
      hues: { over: s.torso, trim: "#e3e1d8" },
    }),
    none: (s) => ({ wear: ["kurunglong"].concat(LONG(s)) }),
    blazer: (s) => ({
      wear: ["jacket", "inner"].concat(LONG(s)),
      hues: { trim: accentOf(s), inner: s.print.inner, white: "#d8d5ca" },
    }),
    labcoat: (s) => ({
      wear: ["coat", "inner", "trousers"],
      hues: { trim: accentOf(s), inner: s.print.inner, white: WHITE },
    }),
    raglan: (s) => ({
      wear: ["raglan", "trousers"],
      hues: { trim: accentOf(s) },
      badge: { kind: "star", size: 34, hexes: [accentOf(s)], y: 0.4 },
    }),
    pelikat: (s) => ({
      wear: ["baju", "sarong"],
      hues: { trim: accentOf(s) },
      low: { style: "check", hexes: [s.legs, s.print.check, s.print.check], scale: 1.1 },
    }),
    apron: (s) => ({
      wear: ["longtee", "collar", "apron"].concat(LONG(s)),
      hues: { over: s.print.apron, trim: s.print.trim },
    }),
    explorer: (s) => ({
      wear: ["tee", "vest"].concat(legs(s)),
      hues: { trim: accentOf(s) },
    }),
    fire: (s) => ({
      wear: ["longtee", "zip", "collar", "trousers"],
      hues: { trim: dark(s.torso, -0.35) },
      print: { style: "bands", hexes: [s.torso, s.print.accent, s.print.accent2], scale: 0.42 },
      low: { style: "bands", hexes: [s.legs, s.print.accent, s.print.accent2], scale: 0.62 },
    }),
    space: (s) => ({
      wear: ["longtee", "collar", "trousers"],
      hues: { trim: accentOf(s) },
      badge: { kind: "panel", size: 34, hexes: [s.print.accent2, accentOf(s)], y: 0.42 },
      arms: { style: "cuffs", hexes: [s.torso, accentOf(s)] },
      low: { style: "cuffs", hexes: [s.legs, accentOf(s)] },
    }),
    dungarees: (s) => ({
      wear: [sleeved(s), "pinafore", "trousers"],
      hues: { over: s.legs, trim: dark(s.torso, -0.12) },
    }),
    casual: (s) => ({ wear: ["longtee", "skirt"], hues: { trim: accentOf(s) } }),
    kaftan: (s) => ({
      wear: ["thobe"],
      hues: { trim: accentOf(s) },
      badge: { kind: "neckline", size: 40, hexes: [accentOf(s), "#fbfaf6"], y: 0.2 },
    }),
  };

  /** The wardrobe's cloth patterns as prints of the kit. */
  const PATTERN = { polka: "dots" };
  /** A cloth with the look's pattern on it, or plain. */
  function cloth(s, hex) {
    if (!s.pattern || s.pattern === "solid") return plain(hex);
    const ink = s.patternInk || accentOf(s);
    const second = F.contrastOf ? F.contrastOf(hex) : "#ffffff";
    if (s.pattern === "argyle")
      return { style: "argyle", hexes: [hex, ink, dark(hex)], scale: 0.8 };
    return {
      style: PATTERN[s.pattern] || s.pattern,
      hexes: [hex, ink, s.pattern === "stripes" ? ink : second],
      scale: s.pattern === "check" ? 0.9 : 0.8,
    };
  }

  /** The girl's own flowers on a kurung, and the lace of a kebaya, when no pattern was chosen. */
  function ownPrint(s, hex) {
    const style = (s.print && s.print.style) || "none";
    if (s.pattern || !/^(kurung|kebaya|dress)$/.test(style)) return cloth(s, hex);
    const a = accentOf(s);
    if (style === "dress") return { style: "dots", hexes: [hex, a, a], scale: 1.2 };
    return { style: "floral", hexes: [hex, a, s.print.accent2 || dark(hex, 0.3)], scale: 0.85 };
  }

  const EXTRA = {
    ...{ glasses: "glasses", backpack: "backpack", watch: "watch", sling: "bag" },
    ...{ glasses_big: "glassesbold", scarf: "serban" },
  };
  /** The clothes of a look: { wear, top, low, sleeve, hues, skirt }. */
  function clothes(s) {
    const style = (s.print && s.print.style) || "none";
    const r = (TOPS[style] || TOPS.none)(s);
    const top = r.print || ownPrint(s, r.top || s.torso);
    if (r.badge) top.badge = r.badge;
    const low = (s.skirt && s.skirt.lower) || s.legs;
    const feet = s.sandals ? "slippers" : "shoes";
    const wear = r.wear
      .filter((w) => !(s.sandals && w === "socks"))
      .concat(feet, (s.extras || []).map((k) => EXTRA[k]).filter(Boolean));
    if (s.hands) wear.push("gloves");
    const extra = s.extraInk || "#e0693a";
    const hues = { trim: dark(s.torso), low2: dark(low), strap: s.shoes, acc: extra };
    Object.assign(hues, { acc2: dark(extra, -0.35), dark: "#2a2b30", glove: s.hands || WHITE });
    hues.sole = /^#[ef]/i.test(s.shoes) ? "#c9c5ba" : dark(s.shoes, -0.3);
    hues.sock = WHITE;
    const arms = r.arms || (s.arms && s.arms !== s.torso && !r.top ? plain(s.arms) : null);
    return { wear, top, low: r.low || plain(low), sleeve: arms, hues: Object.assign(hues, r.hues) };
  }

  /** The lower cloth is a warmer white, so that the two are told apart. */
  const LOWER = "#f1ece1";
  /** The two white cloths and sandals of a man in ihram (his head stays bare); `bare` = the right shoulder too. */
  function ihram(bare) {
    return {
      wear: ["sarong", bare ? "ridabare" : "rida", "slippers"],
      top: plain(CLOTH),
      low: plain(LOWER),
      hues: { over: CLOTH, trim: "#e6dfd2", sole: "#7a5434", strap: "#a8794b" },
    };
  }

  // ---------- heads ----------
  /** Haircuts: the wardrobe's and the barber's names to pieces of the kit. */
  const HAIR = {
    ...{ short: "quiff", crop: "quiff", quiff: "curly", buzz: "buzz", side: "sidepart" },
    ...{ curly: "curly", spiky: "spiky", fringe: "mop", slick: "slick", bald: null },
  };
  const GIRL_HAIR = { ponytail: "ponytail", braids: "braids", bun: "bun", bob: "bob" };
  /** Hijabs: pieces, and whether the accent is seen. */
  const HIJAB = {
    hijab: ["tudung"],
    tudung: ["tudung"],
    hijab_sport: ["tudungsport"],
    hijab_flower: ["tudung", "flower"],
    hijab_print: ["tudung"],
    hijab_bawal: ["tudungbawal"],
    hijab_instant: ["tudungband"],
    hijab_shawl: ["tudungshawl"],
  };
  const HATS = {
    cap: "cap",
    songkok: "songkok",
    kopiah: "kopiah",
    kufi: "kopiah",
    sunhat: "sunhat",
    beanie: "kopiah",
    bucket: "bucket",
  };

  /** Little petals all over a scarf, in its second colour and a deeper shade of its own. */
  const scarfPrint = (hex, a) => ({ style: "petals", hexes: [hex, a, dark(hex, -0.3)] });

  /** A helmet over what is under it: her hijab, her hair, or his short hair. */
  function helmetOf(h, girl) {
    const own = { type: h.style === "braids" ? "girl_braids" : "girl_bob", colour: h.hair };
    const under = girl
      ? headOf(h.hood || own, true)
      : { wear: [F.Hats.isGlobe(h.type) ? "mop" : "underhat"], hues: { hair: h.hair } };
    if (h.shaved) under.wear = [];
    const hues = Object.assign({}, under.hues, F.helmetHues(h));
    return { wear: under.wear.concat(h.type), hat: under.hat || plain(WHITE), hues };
  }

  /** The head of a look: pieces, the print of the hat, colours. */
  function headOf(h, girl) {
    const type = h.type || "";
    if (F.Hats.isHelmet(type)) return helmetOf(h, girl);
    const accent = h.accent || h.peak || dark(h.colour || WHITE);
    if (HIJAB[type])
      return {
        wear: HIJAB[type],
        hat: type === "hijab_print" ? scarfPrint(h.colour, accent) : plain(h.colour),
        hues: { hat2: accent, ...(type === "hijab_flower" && { acc: accent, acc2: "#ffd34d" }) },
      };
    if (HATS[type]) {
      const hat = type === "kufi" ? { style: "argyle", hexes: [h.colour, accent, accent] } : null;
      const hair = girl ? (h.style === "braids" ? "braids" : "bob") : "underhat";
      const wear = h.shaved ? [HATS[type]] : [hair, HATS[type]];
      const hues = { hair: h.hair || "#3a2416", hat2: accent };
      return { wear, hat: hat || plain(h.colour), hues };
    }
    const cut = type.replace(/^(hair|human|girl)_/, "");
    const piece = /^girl_/.test(type) ? GIRL_HAIR[cut] : HAIR[cut];
    const hues = { hair: h.colour || "#2a1c14" };
    if (/^girl_/.test(type)) hues.tie = accent;
    return { wear: piece ? [piece] : [], hat: plain(WHITE), hues };
  }

  /**
   * A hero's look as a villager spec.
   * @param {object} s the merged outfit spec (CAST.hero or HERO_GIRL with the tailor's overrides)
   * @param {object} head the head spec (hat, haircut or hijab)
   * @param {string|null} inIhram a boy in ihram: "both" shoulders covered, or the right one "bare" (tawaf)
   * @returns {object} { id, skin, skirt, head, face, villager }
   */
  F.heroLook = function (s, head, inIhram) {
    const girl = /girl/.test(s.id) || Boolean(s.face && s.face.lashes);
    const who = girl ? "girl" : "boy";
    const c = inIhram ? ihram(inIhram === "bare") : clothes(Object.assign({}, s, { female: girl }));
    const h = headOf(head || {}, girl);
    const v = Object.assign(c, { build: "hero_" + who, face: FACE[who], hat: h.hat });
    // the flower of a hijab shares its colours with a bag: with both on, the bag keeps its own
    const bag = c.wear.some((w) => /^(bag|backpack)$/.test(w));
    v.hues = Object.assign({}, c.hues, h.hues);
    if (bag) Object.assign(v.hues, { acc: c.hues.acc, acc2: c.hues.acc2 });
    const hooded = h.wear.some((w) => /^tudung/.test(w)); // no coat hood on top of a hijab
    v.wear = c.wear.filter((w) => !(hooded && /^(hood|serban)$/.test(w))).concat(h.wear);
    if (v.wear.includes("serban")) v.wear = v.wear.filter((w) => w !== "hood"); // one thing round the neck
    const long = v.wear.some((w) => /^(sarong|skirt|thobe|abaya)$/.test(w));
    const spec = { skin: s.skin, face: {}, name: s.name, body: "human", female: girl, scale: 1 };
    Object.assign(spec, { villager: v, skirt: long ? { upper: s.torso } : null });
    spec.head = { type: "villager", human: true };
    spec.id = "hero_look_" + JSON.stringify([who, s.skin, v.wear, v.hues]);
    return spec;
  };
})((window.KQ = window.KQ || {}));
