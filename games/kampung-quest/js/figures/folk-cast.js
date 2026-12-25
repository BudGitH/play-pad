/* ============================================================================
 * FILE: folk-cast.js
 * PURPOSE: Everyone the player already knows (the neighbours, helpers, guides, event people and the home family)
 *          in the villager style: who has which body, clothes, hair and face.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-11): no older models anywhere, the same
 *   people with the same names, colours and jobs; big and small, old and young, male and female.
 * HOW IT WORKS: the cast files still say who a person is (name, skin, the colours of the clothes). PEOPLE below adds
 *   a body (folk-builds.js) and an outfit recipe; `dress` turns both into the `villager` part of the spec, and
 *   F.build does the rest (villager-rig.js). A person missing from PEOPLE gets a plain body by age and sex.
 * DEPENDENCIES: cast.js, helper-cast.js, life-cast.js, home-cast.js, folk-builds.js, villager-cast.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const HAIR = "#2a201b";
  const GREY = "#b9b5ae";
  const plain = (hex) => ({ style: "plain", hexes: [hex] });
  const print = (style, a, b, c, scale) => ({ style, hexes: [a, b, c || b], scale: scale || 1 });
  const dark = (hex, k) => KQ.Sim.Catalog.shade(hex, k === undefined ? -0.18 : k);
  const lowOf = (s) => (s.skirt && s.skirt.lower) || s.legs;

  /** Outfits: a legacy spec in, the kit pieces with their prints and colours out. */
  const WEAR = {
    /** Baju kurung: a long flowered top over a long skirt. */
    kurung: (s, style) => ({
      wear: ["kurunglong", "skirt", "slippers"],
      top: print(style || "floral", s.torso, s.print.accent || "#ffffff", s.print.accent2),
      low: plain(lowOf(s)),
      hues: { trim: dark(s.torso), low2: dark(lowOf(s)) },
    }),
    /** Baju Melayu with a sampin round the hips. */
    melayu: (s, style) => ({
      wear: ["baju", "trousers", "sampin", "shoes"],
      top: print(style || "plain", s.torso, dark(s.torso, 0.25)),
      low: plain(s.legs),
      hues: { trim: dark(s.torso, 0.3), over: s.skirt.upper },
    }),
    /** Baju Melayu over a checked sarong, the way it is worn at home. */
    sarong: (s) => ({
      wear: ["baju", "sarong", "slippers"],
      top: plain(s.torso),
      low: print("check", s.skirt.upper, dark(s.skirt.upper, -0.35), "#e8d28a"),
      hues: { trim: dark(s.torso, 0.3) },
    }),
    /** A long robe. */
    jubah: (s) => ({
      wear: ["thobe", "slippers"],
      top: plain(s.torso),
      hues: { trim: dark(s.torso, -0.08) },
    }),
    /** A woman's long robe. */
    abaya: (s) => ({
      wear: ["abaya", "slippers"],
      top: plain(s.torso),
      hues: { trim: (s.head && s.head.accent) || dark(s.torso, 0.3) },
    }),
    /** A long shirt with a collar over trousers. */
    shirt: (s, style) => ({
      wear: ["longtee", "collar", "trousers", "shoes"],
      top: print(style || "plain", s.torso, s.print.accent || "#ffffff", s.print.accent2),
      low: plain(s.legs),
      sleeve: s.arms === s.torso ? null : plain(s.arms),
      hues: { trim: (style && s.print.collar) || dark(s.torso) },
    }),
    /** A polo or a uniform shirt with short sleeves. */
    polo: (s, style) =>
      Object.assign(WEAR.shirt(s, style), { wear: ["tee", "collar", "trousers", "shoes"] }),
    tee: (s) => ({
      wear: ["tee", "threeq", "shoes"],
      top: plain(s.torso),
      low: plain(s.legs),
      hues: { trim: dark(s.torso) },
    }),
    /** An apron over a shirt; with a skirt for a woman. */
    apron: (s) => ({
      wear: s.skirt
        ? ["longtee", "skirt", "apron", "slippers"]
        : ["tee", "trousers", "apron", "shoes"],
      top: plain(s.torso),
      low: plain(lowOf(s)),
      hues: { over: s.print.apron, trim: s.print.trim, low2: dark(lowOf(s)) },
    }),
    /** An open cardigan or lab coat over a blouse. */
    open: (s, coat) => ({
      wear: [coat ? "coat" : "jacket", "inner", s.skirt || coat ? "skirt" : "trousers", "shoes"],
      top: plain(s.torso),
      low: plain(s.skirt && s.skirt.lower ? s.skirt.lower : s.legs),
      hues: { inner: s.print.inner, trim: dark(s.torso, -0.1), white: s.print.button || "#ffffff" },
    }),
    /** A barber's tunic. */
    smock: (s) => ({
      wear: ["kurung", "collar", "trousers", "shoes"],
      top: plain(s.torso),
      low: plain(s.legs),
      hues: { trim: s.print.accent },
    }),
  };

  // ---------- faces ----------
  const MAN = { eye: 0.17, apart: 0.42, wide: 0.27, blush: 0.12, brow: { w: 0.072, y: -0.34 } };
  const LADY = {
    eye: 0.185,
    apart: 0.43,
    lash: 2,
    wide: 0.24,
    blush: 0.28,
    lip: "#b4483f",
    brow: { w: 0.04, y: -0.35 },
  };
  const KID = { eye: 0.195, wide: 0.27, blush: 0.26, brow: { w: 0.05 } };
  /** A face from a base and what is different. */
  const face = (base, own) =>
    Object.assign({}, base, own, { brow: Object.assign({}, base.brow, own && own.brow) });
  const OLD = { lines: 0.85, brow: { hex: "#9a958d" } };

  /**
   * id -> body kind, what is different about the body, outfit recipe (name, option), pieces for head and face, face.
   * `hair` = the colour of hair and beard; `hat` = the print of a hat.
   */
  const PEOPLE = {
    nenek: {
      kind: "grandma",
      wear: ["kurung"],
      head: ["tudung", "glasses"],
      face: face(LADY, Object.assign({ mouth: "smile", eye: 0.165 }, OLD)),
      hues: { dark: "#8a6a3a" },
    },
    atuk: {
      kind: "grandpa",
      wear: ["sarong"],
      hair: GREY,
      head: ["underhat", "songkok", "glasses", "goatee", "moustache"],
      face: face(MAN, Object.assign({ eye: 0.155 }, OLD)),
      hues: { dark: "#3a2c22" },
    },
    imam_hakim: {
      kind: "man",
      own: { h: 1.72 },
      wear: ["jubah"],
      head: ["underhat", "kopiah", "beard", "moustache"],
      face: face(MAN, { mouth: "soft" }),
    },
    makcik_siti: {
      kind: "bigwoman",
      wear: ["kurung"],
      head: ["tudung"],
      face: face(LADY, { mouth: "grin", blush: 0.36 }),
    },
    pakcik_rahman: {
      kind: "bigman",
      wear: ["shirt", "batik"],
      hair: "#a8a49d",
      head: ["sidepart", "goatee", "moustache"],
      face: face(MAN, { lines: 0.4, brow: { w: 0.095, hex: "#8f8a83" } }),
    },
    uncle_lim: {
      kind: "slimman",
      own: { h: 1.66 },
      wear: ["polo"],
      hair: "#5a5a5e",
      head: ["slick", "glasses"],
      face: face(MAN, { mouth: "grin", eye: 0.155, lines: 0.6, brow: { w: 0.055 } }),
      hues: { dark: "#2a2a2e" },
    },
    aunty_mei: {
      kind: "woman",
      wear: ["open"],
      head: ["bun"],
      hair: "#1f1a1a",
      hues: { tie: "#e2b13c" },
      face: face(LADY, { eye: 0.17 }),
    },
    hawker_ali: {
      kind: "bigman",
      own: { girth: 0.94, h: 1.7 },
      wear: ["apron"],
      head: ["underhat", "cap", "moustache"],
      face: face(MAN, { mouth: "big", brow: { w: 0.085 } }),
    },
    hawker_aminah: {
      kind: "woman",
      own: { girth: 1.1 },
      wear: ["apron"],
      head: ["tudungsport"],
      face: face(LADY, { mouth: "grin", eye: 0.18 }),
    },
    barber_raju: {
      kind: "man",
      own: { h: 1.74 },
      wear: ["smock"],
      hair: "#141012",
      head: ["quiff", "moustache"],
      face: face(MAN, { brow: { w: 0.1 } }),
    },
    dr_nurul: {
      kind: "slimwoman",
      own: { h: 1.62 },
      wear: ["open", true],
      head: ["tudungband"],
      face: face(LADY, { mouth: "smile", eye: 0.19 }),
    },
    librarian_farah: {
      kind: "slimwoman",
      wear: ["open"],
      head: ["tudungbawal", "glassesbold"],
      face: face(LADY, { mouth: "soft" }),
      hues: { dark: "#7a2e3a" },
    },
    kid_irfan: {
      kind: "boy",
      wear: ["tee"],
      head: ["quiff"],
      hair: "#1d1410",
      badge: ["star", "#2f8f6a"],
      face: face(KID, { mouth: "grin" }),
    },
    kid_aisyah: {
      kind: "girl",
      wear: ["kurung"],
      head: ["tudung"],
      face: face(KID, { lash: 2, wide: 0.23, blush: 0.36, brow: { w: 0.038 } }),
    },
    kid_wei: {
      kind: "boy",
      own: { h: 1.27, girth: 0.93 },
      wear: ["tee"],
      head: ["mop"],
      hair: "#141012",
      badge: ["kite", "#f4f1e8", "#2b6cb0"],
      face: face(KID, { mouth: "big" }),
    },
    postman_dan: {
      kind: "slimman",
      own: { h: 1.72 },
      wear: ["polo"],
      head: ["underhat", "cap", "bag"],
      face: face(MAN, { mouth: "grin" }),
      hues: { acc: "#7a5534", acc2: "#f2b134" },
    },
    cik_dewi: {
      kind: "woman",
      own: { h: 1.6 },
      wear: ["kurung", "batik"],
      head: ["tudungshawl"],
      face: face(LADY, {}),
    },
    aunty_rose: {
      kind: "bigwoman",
      own: { girth: 0.94 },
      wear: ["open"],
      head: ["bob"],
      hair: "#4a3024",
      face: face(LADY, { mouth: "grin", lines: 0.35 }),
    },
    mr_tan: {
      kind: "man",
      own: { girth: 0.95 },
      wear: ["polo"],
      head: ["underhat", "cap"],
      face: face(MAN, { eye: 0.155, brow: { w: 0.06 } }),
    },
    pakcik_ghani: {
      kind: "grandpa",
      own: { h: 1.63, girth: 0.9 },
      wear: ["sarong"],
      hair: GREY,
      head: ["underhat", "kopiah", "beard"],
      face: face(MAN, OLD),
      hat: print("batik", "#f4f1e8", "#7a5a2c", "#d9b04a", 0.7),
    },
    kid_aina: {
      kind: "girl",
      own: { h: 1.24 },
      wear: ["kurung", "dots"],
      head: ["tudungsport"],
      face: face(KID, { lash: 2, wide: 0.24, mouth: "grin", brow: { w: 0.038 } }),
    },
    puan_zainab: {
      kind: "woman",
      own: { girth: 1.06, h: 1.56 },
      wear: ["kurung", "batik"],
      head: ["tudungbawal"],
      face: face(LADY, { lines: 0.4, mouth: "soft" }),
    },
    kak_lina: {
      kind: "slimwoman",
      own: { h: 1.6 },
      wear: ["kurung", "floral"],
      head: ["tudungbawal"],
      face: face(LADY, { mouth: "grin", blush: 0.3 }),
    },
    ranger_mei: {
      kind: "woman",
      own: { h: 1.6 },
      wear: ["shirt"],
      hair: "#1c1512",
      head: ["underhat", "cap"],
      face: face(LADY, { mouth: "grin" }),
    },
    abang_hafiz: {
      kind: "man",
      own: { h: 1.75 },
      wear: ["tee"],
      head: ["sidepart"],
      face: face(MAN, { mouth: "grin" }),
    },
    pakcik_man: {
      kind: "man",
      own: { h: 1.68, girth: 1.04 },
      wear: ["shirt"],
      hair: GREY,
      head: ["underhat", "cap", "moustache"],
      face: face(MAN, OLD),
    },
    kid_priya: {
      kind: "girl",
      own: { h: 1.18 },
      wear: ["tee"],
      hair: "#17100e",
      head: ["bob"],
      face: face(KID, { lash: 2, mouth: "big" }),
    },
    pakcik_salleh: {
      kind: "grandpa",
      own: { h: 1.66, girth: 0.96 },
      wear: ["shirt"],
      hair: GREY,
      head: ["underhat", "cap", "beard"],
      face: face(MAN, OLD),
    },
    cik_melati: {
      kind: "woman",
      own: { h: 1.58 },
      wear: ["kurung", "batik"],
      head: ["tudungbawal"],
      face: face(LADY, { mouth: "grin" }),
    },
    abang_faris: {
      kind: "slimman",
      own: { h: 1.74 },
      wear: ["tee"],
      head: ["curly"],
      face: face(MAN, { mouth: "grin" }),
    },
    pakcik_hamzah: {
      kind: "grandpa",
      own: { h: 1.64 },
      wear: ["jubah"],
      hair: "#d9d6d0",
      head: ["underhat", "kopiah", "beard", "serban"],
      face: face(MAN, OLD),
      hues: { acc: "#f4f1e8", acc2: "#d9d6d0" },
    },
    brother_yusuf: {
      kind: "slimman",
      own: { h: 1.76 },
      wear: ["shirt"],
      head: ["curly", "goatee"],
      face: face(MAN, { mouth: "grin" }),
    },
    hajjah_ruqayyah: {
      kind: "grandma",
      own: { h: 1.53 },
      wear: ["abaya"],
      head: ["tudungshawl"],
      face: face(LADY, OLD),
    },
    kid_ilyas: {
      kind: "boy",
      own: { h: 1.29 },
      wear: ["tee"],
      head: ["underhat", "kopiah"],
      hat: plain("#ffffff"),
      face: face(KID, { mouth: "smile" }),
    },
    uncle_idris: {
      kind: "bigman",
      own: { h: 1.7, girth: 1.02 },
      wear: ["jubah"],
      hair: GREY,
      head: ["underhat", "kopiah", "beard"],
      face: face(MAN, OLD),
    },
    khalah_maryam: {
      kind: "woman",
      own: { h: 1.6 },
      wear: ["abaya"],
      head: ["tudungband"],
      face: face(LADY, { lines: 0.4, mouth: "soft" }),
    },
    amm_salim: {
      kind: "bigman",
      own: { h: 1.68 },
      wear: ["jubah"],
      hair: GREY,
      head: ["underhat", "kopiah", "beard"],
      face: face(MAN, OLD),
    },
    khalah_huda: {
      kind: "woman",
      own: { h: 1.62 },
      wear: ["abaya"],
      head: ["tudungband"],
      face: face(LADY, { mouth: "soft" }),
    },
    abu_faris: {
      kind: "slimman",
      own: { h: 1.75 },
      wear: ["shirt"],
      head: ["underhat", "cap", "goatee"],
      face: face(MAN, { mouth: "grin" }),
    },
    brother_tariq: {
      kind: "slimman",
      own: { h: 1.78 },
      wear: ["shirt"],
      head: ["underhat", "cap", "goatee"],
      face: face(MAN, { mouth: "grin" }),
    },
    pakcik_anwar: {
      kind: "bigman",
      own: { h: 1.66, girth: 0.96 },
      wear: ["jubah"],
      hair: "#8d8780",
      head: ["underhat", "kopiah", "beard"],
      face: face(MAN, { lines: 0.5 }),
    },
    kid_zayd: {
      kind: "boy",
      own: { h: 1.22 },
      wear: ["tee"],
      head: ["curly"],
      badge: ["ball", "#ffffff", "#2f5a3a"],
      face: face(KID, { mouth: "grin" }),
    },
    guide_makkah: {
      kind: "man",
      own: { h: 1.75 },
      wear: ["jubah"],
      head: ["underhat", "kopiah", "goatee", "moustache"],
      face: face(MAN, {}),
    },
    guide_madinah: {
      kind: "woman",
      own: { h: 1.61 },
      wear: ["abaya"],
      head: ["tudungband"],
      face: face(LADY, {}),
    },
    ev_kid_red: { kind: "boy", wear: ["tee"], head: ["spiky"], badge: ["ball", "#fff", "#2a2a2a"] },
    ev_kid_blue: { kind: "boy", own: { h: 1.26, girth: 1.2 }, wear: ["tee"], head: ["buzz"] },
    ev_kid_green: { kind: "boy", own: { h: 1.2 }, wear: ["tee"], head: ["curly"] },
    ev_kid_girl: { kind: "girl", own: { h: 1.25 }, wear: ["kurung"], head: ["tudungsport"] },
    ev_seller: {
      kind: "bigman",
      own: { h: 1.62 },
      wear: ["polo", "pinstripe"],
      head: ["underhat", "cap", "moustache"],
      hair: "#6d6a66",
      face: face(MAN, { mouth: "big", lines: 0.5 }),
    },
    ev_groom: {
      kind: "man",
      own: { h: 1.71 },
      wear: ["melayu", "songket"],
      head: ["underhat", "songkok"],
      face: face(MAN, {}),
    },
    ev_bride: {
      kind: "slimwoman",
      wear: ["kurung", "songket"],
      head: ["tudungshawl", "flower"],
      face: face(LADY, { eye: 0.195 }),
      hues: { acc: "#ffffff", acc2: "#d9b04a" },
    },
    ev_drummer1: {
      kind: "man",
      own: { girth: 1.12 },
      wear: ["shirt"],
      head: ["underhat", "songkok"],
      hat: plain("#1c1c22"),
      hair: HAIR,
    },
    ev_drummer2: {
      kind: "boy",
      own: { h: 1.36 },
      wear: ["tee"],
      head: ["underhat", "songkok"],
      hat: plain("#1c1c22"),
    },
    ev_umbrella1: { kind: "slimwoman", wear: ["open"], head: ["longhair"], hair: "#2a1c18" },
    ev_umbrella2: {
      kind: "grandpa",
      own: { h: 1.62 },
      wear: ["sarong"],
      hair: GREY,
      hues: { dark: "#3a2c22" },
      head: ["slick", "glassesbold"],
      face: face(MAN, OLD),
    },
    ev_volunteer: { kind: "slimman", wear: ["jubah"], head: ["underhat", "kopiah"] },
    ev_dad: { kind: "man", own: { h: 1.73 }, wear: ["shirt"], head: ["buzz", "beard"], hair: HAIR },
    ev_mum: { kind: "woman", wear: ["abaya"], head: ["tudung"] },
    ev_child: { kind: "little", wear: ["tee"], head: ["mop"], badge: ["fish", "#2d5aa0", "#fff"] },
    home_ibu: {
      kind: "woman",
      wear: ["kurung", "floral"],
      head: ["tudungsport"],
      face: face(LADY, { mouth: "smile", eye: 0.195 }),
    },
    home_ayah: {
      kind: "man",
      own: { girth: 1.05 },
      wear: ["shirt", "batik"],
      hair: HAIR,
      head: ["underhat", "songkok", "moustache"],
      face: face(MAN, { mouth: "smile" }),
    },
    home_adik: {
      kind: "little",
      wear: ["kurung", "dots"],
      head: ["tudungsport"],
      face: face(KID, { lash: 2, wide: 0.24, mouth: "grin", brow: { w: 0.036 } }),
    },
    home_umm: {
      kind: "bigwoman",
      own: { girth: 0.92 },
      wear: ["abaya"],
      head: ["tudungband"],
      face: face(LADY, { eye: 0.19 }),
    },
    home_abu: {
      kind: "man",
      own: { girth: 1.08 },
      wear: ["jubah"],
      head: ["underhat", "kopiah", "beard", "moustache"],
      face: face(MAN, {}),
    },
  };

  const HOODED = /^tudung/;
  const SKIRTS = /^(sarong|skirt|thobe|abaya)$/;
  const isLady = (s) => HOODED.test((s.head || {}).type) || (s.head || {}).type === "hair_bun";
  /** Someone nobody has described: a plain body by age and sex, in the colours of the spec. */
  function anyone(s) {
    if (s.kid) return { kind: isLady(s) ? "girl" : "boy", wear: ["tee"], head: ["sidepart"] };
    if (isLady(s)) return { kind: "woman", wear: ["abaya"], head: ["tudung"] };
    return { kind: "man", wear: ["shirt"], head: ["sidepart"] };
  }

  const faceFor = (kind) =>
    /boy|girl|little/.test(kind) ? KID : /woman|ma$/.test(kind) ? LADY : MAN;

  /** Turn one cast spec into a villager spec, in place. */
  function dress(s) {
    const who = PEOPLE[s.id] || anyone(s);
    const cloth = WEAR[who.wear[0]](s, who.wear[1]);
    const head = s.head || {};
    const own = /^hair/.test(head.type) ? head.colour : head.hair;
    const hair = who.hair || own || (s.face && s.face.hairColour) || HAIR;
    const hues = { sole: "#33261e", strap: s.shoes, hair, acc2: hair, low2: dark(s.legs) };
    hues.hat2 = head.peak || head.accent || head.under || dark(head.colour || "#ffffff");
    if (who.badge)
      cloth.top.badge = { kind: who.badge[0], size: 34, hexes: who.badge.slice(1).concat("#222") };
    F.VillagerBuilds[s.id] = F.folkBuild(who.kind, who.own);
    const v = {
      build: s.id,
      wear: cloth.wear.concat(who.head),
      face: who.face || faceFor(who.kind),
    };
    v.hues = Object.assign(hues, cloth.hues, who.hues);
    v.hat = who.hat || plain(head.colour || "#ffffff");
    ["top", "low", "sleeve"].forEach((k) => cloth[k] && (v[k] = cloth[k]));
    const female = /woman|girl|grandma/.test(who.kind) || HOODED.test(head.type);
    Object.assign(s, { body: "human", proportion: "villager", scale: 1, female, villager: v });
    s.skirt = v.wear.some((w) => SKIRTS.test(w)) ? { upper: s.torso } : null;
    s.head = { type: "villager", human: true };
    s.face = {};
    delete s.heroLook;
    return s;
  }

  /** Every neighbour in the villager style (the heroes keep their own path). */
  F.dressFolk = function () {
    Object.keys(F.CAST).forEach(function (id) {
      if (id !== "hero" && !F.CAST[id].villager) dress(F.CAST[id]);
    });
  };
  F.FOLK_PEOPLE = PEOPLE;
  F.dressFolk();
})((window.KQ = window.KQ || {}));
