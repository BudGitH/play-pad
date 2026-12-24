/* ============================================================================
 * FILE: crowd-cast.js
 * PURPOSE: The bodies and head pieces the instanced crowd is made of, and which of them an outfit wears.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-11): the people in the street are the
 *   same kind of people as the neighbours: men, women, boys and girls, in shirts, robes, baju kurung and ihram.
 * HOW IT WORKS: BODIES are folk builds (folk-builds.js) dressed in kit pieces; features/kampung-quest-villagers/
 *   tools/crowd-lod.mjs joins and thins each one into crowd-body-data.js. PIECES sit on the head and are shared by
 *   every body. `wearOf` maps a pure outfit (js/sim/crowd.js, crowd-pilgrim-dress.js) to a body and its pieces.
 * DEPENDENCIES: none at load (the tool runs this file in Node). Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** Every body has the man's jaw, so one hat fits all of them (it is only scaled). */
  const JAW = 0.95;
  /** Women's outfits carry a stature of 0.93 of a man's (js/sim/crowd.js), so their bodies are written that much taller. */
  const TALL = 1 / 0.93;
  const lady = { h: 1.58 * TALL, head: 0.44 * TALL, face: 0.186 * TALL, jaw: JAW };
  const LONG = ["kurunglong", "skirt", "shoes"];

  /** id -> kind and own measures (folk-builds.js), kit pieces, long skirt or not, triangles to keep. */
  const BODIES = {
    tee: { kind: "man", own: { jaw: JAW }, wear: ["tee", "trousers", "shoes"], tris: 1300 },
    shirt: {
      kind: "man",
      own: { jaw: JAW },
      wear: ["longtee", "collar", "trousers", "shoes"],
      tris: 1300,
    },
    robe: { kind: "man", own: { jaw: JAW }, wear: ["thobe", "shoes"], skirt: true, tris: 1300 },
    ihram: {
      kind: "man",
      own: { jaw: JAW },
      wear: ["sarong", "rida", "slippers"],
      skirt: true,
      tris: 1400,
    },
    lady: { kind: "woman", own: lady, wear: LONG.concat("tudung"), skirt: true, tris: 1400 },
    ladytrousers: {
      kind: "woman",
      own: lady,
      wear: ["kurunglong", "trousers", "shoes", "tudung"],
      tris: 1400,
    },
    blouse: { kind: "woman", own: lady, wear: ["longtee", "trousers", "shoes"], tris: 1300 },
    blouseskirt: {
      kind: "woman",
      own: lady,
      wear: ["longtee", "skirt", "shoes"],
      skirt: true,
      tris: 1300,
    },
    kid: {
      kind: "boy",
      own: { jaw: JAW },
      wear: ["tee", "threeq", "shoes"],
      kid: true,
      tris: 1200,
    },
    girl: {
      kind: "girl",
      own: { jaw: JAW, h: 1.32 },
      wear: LONG.concat("tudung"),
      kid: true,
      skirt: true,
      tris: 1300,
    },
    kidrobe: {
      kind: "boy",
      own: { jaw: JAW },
      wear: ["thobe", "shoes"],
      kid: true,
      skirt: true,
      tris: 1200,
    },
  };

  /** id -> kit pieces joined into one mesh on the man's head, and the triangles to keep. */
  const PIECES = {
    parted: { wear: ["sidepart"], tris: 260 },
    curls: { wear: ["curly"], tris: 380 },
    bob: { wear: ["bob"], tris: 380 },
    bun: { wear: ["bun"], tris: 380 },
    cap: { wear: ["underhat", "cap"], tris: 420 },
    songkok: { wear: ["underhat", "songkok"], tris: 300 },
    kopiah: { wear: ["underhat", "kopiah"], tris: 360 },
    turban: { wear: ["turban"], tris: 260 },
    gele: { wear: ["gele"], tris: 260 },
    doppi: { wear: ["underhat", "doppi"], tris: 340 },
    ghutra: { wear: ["ghutra"], tris: 420 },
    beard: { wear: ["beard", "moustache"], tris: 200 },
  };

  /** A stable number 0..996 for an outfit, so the same person always gets the same hair, face and print. */
  function numberOf(o, salt) {
    let h = salt;
    const key = o.skin + o.top + o.legs + (o.headColour || "");
    for (let i = 0; i < key.length; i += 1) h = (h * 31 + key.charCodeAt(i)) % 99991;
    return h % 997;
  }

  /** The body of a grown-up. */
  function grown(o) {
    const hooded = /^(tudung|wrap)/.test(o.head || "");
    if (o.female && hooded) return o.skirt ? "lady" : "ladytrousers";
    if (o.female) return o.skirt ? "blouseskirt" : "blouse";
    if (!o.skirt) return o.long ? "shirt" : "tee";
    return o.long ? "robe" : "ihram"; // only the two white cloths leave a man's arms bare over a long lower cloth
  }

  /** The body an outfit is worn on. */
  function bodyOf(o) {
    if (!o.kid) return grown(o);
    if (/^tudung/.test(o.head || "")) return "girl";
    return o.skirt ? "kidrobe" : "kid";
  }

  const HATS = {
    bun: "bun",
    cap: "cap",
    songkok: "songkok",
    kopiah: "kopiah",
    turban: "turban",
    wrap: "gele",
    doppi: "doppi",
    ghutra: "ghutra",
  };
  /** What is on the head: a hat, or hair by sex and a stable draw (nothing for a shaven head). */
  function headOf(o) {
    if (o.head === "hair") {
      if (o.female) return "bob";
      return numberOf(o, 5) % 10 < 3 ? "curls" : "parted";
    }
    return HATS[o.head] || null;
  }

  /** Whether a grown man wears a beard: a third of them, more among the old. */
  function bearded(o) {
    if (o.female || o.kid || o.age === "teen") return false;
    return numberOf(o, 11) % 100 < (o.age === "elder" ? 60 : 34);
  }

  F.CrowdCast = { BODIES, PIECES, numberOf, bodyOf, headOf, bearded };
})((window.KQ = window.KQ || {}));
