/* ============================================================================
 * FILE: villager-cast.js
 * PURPOSE: The ten villagers and their wardrobes: who they are, how their faces differ, what each look is
 *          made of. Every look becomes one figure spec in F.VILLAGERS ("ling_kurung").
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-1, AC-2, AC-7, AC-8). Names, prints
 *   and badges are our own; Veer and Ling live in the kampung only (Makkah's looks are for Muslim villagers).
 * HOW IT WORKS: `wear` lists kit pieces (villager-kit-data.js); `hues` colours the plain zones; top / low / hat
 *   are prints (villager-paint.js). To add a look: copy one, change the pieces and colours, add its id to
 *   js/sim/villagers.js; nothing has to be modelled.
 * DEPENDENCIES: villager-rig.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const HAIR = "#2a201b";
  const GREY = "#6f6a66";
  const SLIP = { sole: "#4a3427", strap: "#6b4a35" };
  const p = (style, ...hexes) => ({ style, hexes });
  const big = (print, scale) => Object.assign(print, { scale });
  const badge = (print, kind, size, ...hexes) =>
    Object.assign(print, { badge: { kind, size, hexes } });
  const plain = (hex) => p("plain", hex);
  const WHITE = "#f4f2ec";

  /** A shirt-and-shorts look. */
  const tee = (hair, top, shorts, more) =>
    Object.assign(
      { wear: ["tee", "shorthem", "slippers", hair], top, hues: { low2: shorts } },
      more,
    );
  /** A thobe with a cap, for the Haramain. */
  const thobe = (head, hex, hat, more) =>
    Object.assign(
      { wear: ["thobe", "slippers"].concat(head), top: plain(hex), hat, robe: true },
      more,
    );

  /** hues: extra colours of one look over the person's own. */
  const PEOPLE = {
    ling: {
      name: "Ling",
      kid: true,
      female: true,
      skin: "#f5bd97",
      hues: { hair: "#2a201c", tie: "#e2446a", dark: "#5a2219", acc: "#f07a2c", acc2: "#ffd34d" },
      face: { eye: 0.19, lash: 2, blush: 0.34, wide: 0.24, brow: { w: 0.04 }, lip: "#c25a52" },
      looks: {
        kurung: {
          wear: ["kurung", "sarong", "slippers", "braids", "glasses"],
          top: p("floral", "#e8657c", "#ffd9dc", "#f59aa6"),
          low: p("batik", "#d83f5c", "#ff9aa8", "#ffc6cb"),
          hues: { trim: "#d44a66" },
        },
        school: {
          wear: ["tee", "skirt", "shoes", "ponytail", "glasses"],
          top: plain("#f5f7fb"),
          low: plain("#2456a4"),
          hues: {
            trim: "#dfe6f2",
            low2: "#1c4586",
            tie: "#f5f5f5",
            strap: "#f1f1ee",
            sole: "#d8d6cf",
          },
        },
        overall: {
          wear: ["raglan", "threeq", "slippers", "buns", "glassesbold"],
          top: badge(
            p("stripes", "#fff4d6", "#ffc23d", "#f07a2c"),
            "cat",
            37,
            "#f07a2c",
            "#4a2412",
          ),
          sleeve: plain("#ffc23d"),
          low: plain("#4a7fc0"),
          hues: { trim: "#f07a2c", low2: "#3a68a3", tie: "#ffc23d", dark: "#2b3a5c" },
        },
        festive: {
          wear: ["longtee", "skirt", "shoes", "longhair", "glasses", "flower"],
          top: p("songket", "#c62f3f", "#ffd34d", "#ffe9a8"),
          low: p("songket", "#a8202f", "#ffd34d", "#ffe9a8"),
          hues: { trim: "#ffd34d", low2: "#ffd34d", strap: "#c62f3f", sole: "#8a1a26" },
        },
      },
    },
    samad: {
      name: "Pak Samad",
      elder: true,
      skin: "#dd965f",
      hues: { hair: GREY, acc2: "#8c8782", inner: "#efe3c4", white: "#d8c69a" },
      face: {
        mouth: "big",
        eye: 0.17,
        lines: 0.8,
        wide: 0.3,
        blush: 0.12,
        brow: { hex: "#4f4a46", w: 0.085, len: 0.19 },
      },
      looks: {
        jacket: {
          wear: ["jacket", "inner", "sarong", "slippers", "underhat", "kopiah"],
          top: plain("#4b4b4e"),
          low: big(p("check", "#8a5a34", "#5f3a20", "#c79a62"), 0.9),
          hat: plain("#9fb4dc"),
          hues: { trim: "#3e3e41", hat2: "#8aa2d0" },
        },
        batik: {
          wear: ["baju", "trousers", "slippers", "underhat", "songkok", "moustache"],
          top: p("batik", "#1f6f6b", "#f0c665", "#8fd0c0"),
          low: plain("#3a3634"),
          hat: plain("#1d1b1c"),
          hues: { trim: "#17524f", low2: "#2f2b2a" },
        },
        serban: {
          wear: ["longtee", "sarong", "slippers", "underhat", "kopiah", "serban", "goatee"],
          top: p("pinstripe", "#e9e4d4", "#cfc6ae"),
          low: big(p("check", "#2f5d8a", "#1d3d60", "#a9c6e0"), 0.9),
          hat: plain(WHITE),
          hues: { trim: "#d8d0ba", hat2: "#e2ddd0", acc: "#c23b3b", acc2: "#f1ece0" },
          goatee: "#a7a29d",
        },
        haram: thobe(
          ["underhat", "kopiah", "serban", "goatee"],
          "#e9e2d2",
          p("songket", WHITE, "#c9a85a", "#e6d6a6"),
          {
            hues: { trim: "#dcd3bf", hat2: "#eee9dd", acc: "#f6f3ea", acc2: "#c9c4be" },
          },
        ),
      },
    },
    adi: {
      name: "Adi",
      kid: true,
      skin: "#f2b080",
      hues: { hair: HAIR, sole: "#24497a", strap: "#2f6bb0" },
      face: { eye: 0.19, wide: 0.28, blush: 0.26, brow: { w: 0.05 } },
      looks: {
        kite: tee("spiky", badge(plain("#4cc0cf"), "kite", 39, "#f04e3e", "#ffd34d"), "#2f558f", {
          hues: { trim: "#38a9b8", low2: "#2f558f" },
        }),
        jersey: tee(
          "quiff",
          badge(p("stripes", "#e8483c", "#c9342b", "#ffffff"), "star", 31, "#ffffff"),
          "#f4f4f2",
          {
            hues: { trim: "#ffffff", low2: "#f1f1ee" },
          },
        ),
        melayu: {
          wear: ["baju", "trousers", "slippers", "underhat", "songkok"],
          top: p("songket", "#2e8b57", "#ffd98a", "#d8f0c8"),
          low: plain("#2a7a4c"),
          hat: plain("#1b1a1c"),
          hues: { trim: "#ffd98a", low2: "#23683f" },
        },
        cap: {
          wear: ["raglan", "threeq", "shoes", "underhat", "cap", "bag"],
          top: badge(plain("#fdf6e3"), "ball", 34, "#ffffff", "#2b2b2b"),
          sleeve: plain("#f28c28"),
          low: plain("#5d6b3f"),
          hat: plain("#f28c28"),
          hues: {
            trim: "#f28c28",
            low2: "#4d5a33",
            hat2: "#c96a12",
            acc: "#3c6e8f",
            acc2: "#2a4f68",
            strap: "#e9e9e6",
            sole: "#c9c5ba",
          },
        },
        haram: thobe(["underhat", "kopiah"], "#f6f4ee", plain("#ffffff"), {
          hues: { trim: "#e6e2d6", hat2: "#ece8dd" },
        }),
      },
    },
    tokwan: {
      name: "Tok Wan",
      elder: true,
      skin: "#d88f59",
      hues: { hair: "#77726e", acc2: "#b5b0aa" },
      face: {
        mouth: "soft",
        eye: 0.17,
        lid: 0.16,
        lines: 1,
        blush: 0.1,
        wide: 0.27,
        brow: { hex: "#6f6a65", w: 0.085, len: 0.2 },
      },
      looks: {
        baju: {
          wear: ["baju", "sarong", "slippers", "underhat", "kopiah"],
          top: big(p("rings", "#b4cdf0", "#5f95dc", "#e7f1ff"), 0.95),
          low: p("batik", "#6a4323", "#3f2611", "#9a6a35"),
          hat: plain("#3f73b8"),
          hues: { trim: "#93b4e2", hat2: "#35639f" },
        },
        garden: {
          wear: ["tee", "threeq", "slippers", "underhat", "goatee", "bag"],
          top: p("check", "#c8744a", "#9a4f2c", "#f0c9a0"),
          low: plain("#6d6a5a"),
          hues: { trim: "#a85c36", low2: "#5b584a", acc: "#8b7a4f", acc2: "#b5b0aa" },
        },
        songkok: {
          wear: ["jacket", "inner", "trousers", "shoes", "underhat", "songkok", "moustache"],
          top: plain("#6b5a48"),
          low: plain("#4a4038"),
          hat: plain("#1d1b1c"),
          hues: {
            trim: "#57483a",
            low2: "#3d342d",
            inner: "#dfe8f2",
            strap: "#33261d",
            sole: "#1f1712",
            white: "#c4cfdc",
          },
        },
        haram: thobe(["underhat", "kopiah", "beard"], "#f2ede1", plain("#fdfcf8"), {
          hues: { trim: "#e2dac8", hat2: "#efeade", acc2: "#cfcac4" },
        }),
      },
    },
    veer: {
      name: "Veer",
      kid: true,
      skin: "#d98f58",
      hues: { hair: "#2a201c", hat2: "#a8141c" },
      face: {
        mouth: "smirk",
        eye: 0.18,
        lid: 0.3,
        line: 0.044,
        blush: 0.12,
        wide: 0.27,
        brow: { w: 0.068, tilt: -0.14, arch: 0.07, y: -0.33 },
      },
      looks: {
        blue: {
          wear: ["raglan", "shorthem", "slippers", "slick", "topknot"],
          top: p("yoke", "#2f78d0", "#dbe9fb", "#1d57a5"),
          sleeve: plain("#a9cdf5"),
          hat: plain("#cf1f2a"),
          hues: { trim: "#1d57a5", low2: "#3c5488" },
        },
        patka: {
          wear: ["tee", "trousers", "shoes", "patka"],
          top: badge(plain("#f2b632"), "star", 34, "#8a2f1a"),
          low: plain("#40506e"),
          hat: plain("#e0661f"),
          hues: {
            trim: "#d99a18",
            hat2: "#c4520f",
            low2: "#36445e",
            strap: "#f1f1ee",
            sole: "#d8d6cf",
          },
        },
        kurta: {
          wear: ["baju", "trousers", "slippers", "patka"],
          top: p("dots", "#7a2f6b", "#e7b34a", "#f3d9a0"),
          low: plain("#efe7d6"),
          hat: plain("#23407a"),
          hues: { trim: "#e7b34a", hat2: "#1b3363", low2: "#e0d6c0" },
        },
      },
    },
    faiz: {
      name: "Faiz",
      kid: true,
      skin: "#eba470",
      hues: { hair: "#2a201c", dark: "#2c1a14" },
      face: { eye: 0.18, wide: 0.27, blush: 0.2, brow: { w: 0.046, y: -0.4 } },
      looks: {
        argyle: {
          wear: ["tee", "shorthem", "slippers", "mop", "glassesbold"],
          top: big(p("argyle", "#ffb52e", "#ffd98a", "#f59a1c"), 1),
          hues: { trim: "#ef9a1a", low2: "#4f5a33" },
        },
        science: {
          wear: ["longtee", "trousers", "shoes", "sidepart", "glassesbold", "bag"],
          top: badge(plain("#5a4fa0"), "star", 34, "#ffe07a"),
          low: plain("#39404f"),
          hues: {
            trim: "#463c86",
            low2: "#2e3440",
            acc: "#e8a13a",
            acc2: "#b97a20",
            strap: "#dcdcd8",
            sole: "#b9b7ae",
          },
        },
        melayu: {
          wear: ["baju", "trousers", "slippers", "underhat", "songkok", "glassesbold"],
          top: p("songket", "#7b3fa0", "#f3cf6e", "#e7c8f5"),
          low: plain("#6a358c"),
          hat: plain("#1b1a1c"),
          hues: { trim: "#f3cf6e", low2: "#592b77" },
        },
        haram: thobe(
          ["underhat", "kopiah", "glassesbold", "bag"],
          "#e4ecf2",
          p("songket", "#ffffff", "#8fb4cf", "#cfe0ec"),
          {
            hues: { trim: "#cfdbe4", hat2: "#eef2f5", acc: "#7a5a3a", acc2: "#5e442a" },
          },
        ),
      },
    },
    suri: {
      name: "Suri",
      kid: true,
      female: true,
      skin: "#f2b78c",
      hues: { hair: "#2a201c", acc: "#f0642a", acc2: "#ffd34d", tie: "#f0642a" },
      face: { eye: 0.2, lash: 2, wide: 0.21, blush: 0.36, brow: { w: 0.038 }, lip: "#c45a50" },
      looks: {
        flower: {
          wear: ["tee", "sarong", "slippers", "bob", "flower"],
          top: big(p("dots", "#a678d8", "#b88fe2", "#9565cb"), 0.8),
          low: big(p("floral", "#a9cfae", "#f1f5d8", "#7fb08c"), 0.8),
          hues: { trim: "#8f5fc6" },
        },
        raya: {
          wear: ["kurunglong", "sarong", "slippers", "ponytail", "flower"],
          top: p("songket", "#1fa3a0", "#ffe08a", "#c8f2e8"),
          low: p("songket", "#178784", "#ffe08a", "#c8f2e8"),
          hues: { trim: "#ffe08a" },
        },
        play: {
          wear: ["longtee", "threeq", "shoes", "buns"],
          top: badge(plain("#ffd1dc"), "fish", 40, "#ef6f8e", "#4a1c28"),
          low: plain("#8a66b8"),
          hues: { trim: "#ef6f8e", low2: "#74529f", strap: "#ffffff", sole: "#e0c4cc" },
        },
        tudung: {
          wear: ["kurunglong", "skirt", "slippers", "tudung"],
          top: p("floral", "#f3b6c4", "#ffffff", "#e58aa0"),
          low: plain("#d9869b"),
          hat: plain("#fbe9ee"),
          hues: { trim: "#e58aa0", low2: "#c97086" },
        },
        haram: {
          wear: ["abaya", "slippers", "tudung"],
          top: plain("#7f8fb8"),
          hat: plain("#f4f1ea"),
          hues: { trim: "#c7d0ea" },
          robe: true,
        },
      },
    },
    hadi: {
      name: "Hadi",
      kid: true,
      skin: "#eda873",
      hues: { hair: "#2a201c" },
      face: { eye: 0.19, wide: 0.27, blush: 0.22, brow: { w: 0.05, arch: 0.05 } },
      looks: {
        raglan: {
          wear: ["raglan", "trousers", "slippers", "sidepart"],
          top: plain("#8fd0f0"),
          sleeve: plain("#2f5f95"),
          low: plain("#4c4746"),
          hues: { trim: "#2f5f95", low2: "#3f3a39" },
        },
        batik: {
          wear: ["tee", "threeq", "shoes", "quiff"],
          top: p("batik", "#d9552b", "#ffd17a", "#8a2a12"),
          low: plain("#d8c7a2"),
          hues: { trim: "#a93c18", low2: "#c5b38c", strap: "#7a5434", sole: "#e8e2d2" },
        },
        jacket: {
          wear: ["jacket", "inner", "trousers", "shoes", "buzz"],
          top: plain("#2f6b4f"),
          low: plain("#38425a"),
          hues: {
            trim: "#245640",
            inner: "#f4efe2",
            white: "#d8cfb8",
            low2: "#2d364a",
            strap: "#ededea",
            sole: "#c9c5ba",
          },
        },
        haram: thobe(
          ["underhat", "kopiah", "serban"],
          "#dfe5d6",
          p("songket", "#4c7a54", "#e8d28a", "#cfe0c0"),
          {
            hues: { trim: "#c8d2ba", hat2: "#3d6545", acc: "#f4f1e8", acc2: "#4c7a54" },
          },
        ),
      },
    },
    bakri: {
      name: "Bakri",
      kid: true,
      skin: "#e09a65",
      armOut: 0.24,
      hues: { hair: "#2a201c" },
      face: { mouth: "soft", eye: 0.18, wide: 0.27, blush: 0.26, brow: { w: 0.052, arch: 0.05 } },
      looks: {
        vest: {
          wear: ["vest", "shorthem", "slippers", "curly"],
          top: plain("#7c8b9c"),
          hues: { trim: "#64727f", low2: "#4b8b50" },
        },
        tank: {
          wear: ["tank", "threeq", "slippers", "curly"],
          top: badge(
            p("stripes", "#f6f2e6", "#e05a3a", "#e05a3a"),
            "fish",
            40,
            "#2f6bb0",
            "#ffffff",
          ),
          low: plain("#3f5f8f"),
          hues: { trim: "#e05a3a", low2: "#335078" },
        },
        melayu: {
          wear: ["baju", "trousers", "slippers", "underhat", "songkok"],
          top: p("songket", "#c9542b", "#ffe0a0", "#f6b58a"),
          low: plain("#b34822"),
          hat: plain("#1b1a1c"),
          hues: { trim: "#ffe0a0", low2: "#97391a" },
        },
        haram: thobe(
          ["underhat", "kopiah"],
          "#efe9dc",
          p("check", "#f7f5ee", "#c23b3b", "#c23b3b"),
          {
            hues: { trim: "#ddd4c0", hat2: "#f0ece0" },
          },
        ),
      },
    },
    zaki: {
      name: "Zaki",
      kid: true,
      skin: "#eaa26c",
      hues: { hair: "#2a201c" },
      face: { mouth: "grin", eye: 0.19, wide: 0.24, blush: 0.26, brow: { w: 0.048 } },
      looks: {
        red: {
          wear: ["tee", "shorthem", "slippers", "underhat", "kopiah"],
          top: badge(plain("#f4f3ef"), "cat", 31, "#d9d9d6", "#8b8b88"),
          hat: big(p("batik", "#d8302a", "#ffb04a", "#8f1512"), 0.7),
          hues: { trim: "#e4e2dc", low2: "#c8312c", hat2: "#c02822" },
        },
        green: {
          wear: ["raglan", "threeq", "shoes", "spiky"],
          top: badge(plain("#e9f4d8"), "ball", 31, "#ffffff", "#2f7a3a"),
          sleeve: plain("#4fa64f"),
          low: plain("#5a4a3a"),
          hues: { trim: "#4fa64f", low2: "#4a3c2e", strap: "#4fa64f", sole: "#e8e8e2" },
        },
        mengaji: {
          wear: ["baju", "sarong", "slippers", "underhat", "kopiah", "bag"],
          top: plain("#f1f4f6"),
          low: big(p("check", "#3d7a5a", "#24503a", "#cfe6d6"), 0.8),
          hat: plain("#ffffff"),
          hues: { trim: "#d8e0e4", hat2: "#eef1f2", acc: "#a8583a", acc2: "#7c3f28" },
        },
        haram: thobe(
          ["underhat", "kopiah"],
          "#f3efe4",
          big(p("batik", "#d8302a", "#ffb04a", "#8f1512"), 0.7),
          {
            hues: { trim: "#e2dbc9", hat2: "#c02822" },
          },
        ),
      },
    },
  };

  /** Which cloth hangs as one shape (shorter steps, a covered seat). */
  const SKIRTS = /^(sarong|skirt|thobe|abaya)$/;

  /** One look of one person as a figure spec. */
  function specOf(id, person, key) {
    const look = person.looks[key];
    const v = {
      build: id,
      wear: look.wear,
      hues: Object.assign({}, SLIP, person.hues, look.hues),
      face: person.face,
      armOut: person.armOut,
    };
    if (!v.hues.low2 && look.low) v.hues.low2 = look.low.hexes[0]; // what a skirt may show underneath
    if (look.goatee) v.hues.acc2 = look.goatee;
    ["top", "low", "sleeve", "hat"].forEach((k) => look[k] && (v[k] = look[k]));
    return {
      id: id + "_" + key,
      name: person.name,
      villagerId: id,
      look: key,
      body: "human",
      proportion: "villager",
      kid: Boolean(person.kid),
      female: Boolean(person.female),
      skin: person.skin,
      skirt: look.wear.some((w) => SKIRTS.test(w)) ? { upper: "#ffffff" } : null,
      head: { type: "villager", human: true },
      face: {},
      villager: v,
    };
  }

  F.VILLAGERS = {};
  F.VILLAGER_PEOPLE = PEOPLE;
  Object.keys(PEOPLE).forEach((id) =>
    Object.keys(PEOPLE[id].looks).forEach(
      (key) => (F.VILLAGERS[id + "_" + key] = specOf(id, PEOPLE[id], key)),
    ),
  );
})((window.KQ = window.KQ || {}));
