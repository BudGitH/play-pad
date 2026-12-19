/* ============================================================================
 * FILE: prayer-mat.js
 * PURPOSE: The hero's prayer mat (sejadah) as pure data: the choices (8 base colours, 6 patterns,
 *          4 border colours, tassels on / off), the "lay it automatically" preferences, cleaning of a
 *          saved spec, and the small geometry rules (where the mat lies for a prayer spot, how far
 *          from the qibla it is turned).
 * BUSINESS CONTEXT: owner request "when solat, open an option to lay a mat, which can be
 *   customised". Child-friendly and religiously careful: the designs are only arches, stars,
 *   flowers, stripes and moons, never a picture of a living being. Free, no wrong choice.
 * DEPENDENCIES: none (pure: no THREE, no DOM). Loaded before save.js, which cleans the saved spec.
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/prayer-mat.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** The eight base colours of the field. `hex` is the field, `deep` a darker shade for the arch and motifs. */
  const BASES = [
    { id: "green", name: "Deep green", hex: "#1f5a3a", deep: "#143b27", soft: "#2f7a52" },
    { id: "maroon", name: "Maroon", hex: "#7a2020", deep: "#521414", soft: "#9a3535" },
    { id: "navy", name: "Navy", hex: "#1d2f5e", deep: "#121e3f", soft: "#2f4a8a" },
    { id: "teal", name: "Teal", hex: "#1b6b6b", deep: "#104848", soft: "#2a8f8f" },
    { id: "beige", name: "Beige", hex: "#cdb88f", deep: "#a58d62", soft: "#e2d3b0" },
    { id: "grey", name: "Grey", hex: "#7d8288", deep: "#565a60", soft: "#a2a7ad" },
    { id: "burgundy", name: "Burgundy", hex: "#5c1030", deep: "#3d0a20", soft: "#7d2147" },
    { id: "sky", name: "Sky blue", hex: "#7ec3e8", deep: "#4f9cc8", soft: "#a8dbf3" },
  ];
  /** The six field patterns (the mihrab arch at the head end is on every mat; "arch" makes it the whole design). */
  const PATTERNS = [
    { id: "plain", name: "Plain field" },
    { id: "star", name: "Geometric star" },
    { id: "floral", name: "Floral" },
    { id: "arch", name: "Arch only" },
    { id: "stripes", name: "Stripes" },
    { id: "kids", name: "Kids' stars" },
  ];
  /** The four border colours. */
  const BORDERS = [
    { id: "gold", name: "Gold", hex: "#d6a936" },
    { id: "cream", name: "Cream", hex: "#f1e6c8" },
    { id: "white", name: "White", hex: "#ffffff" },
    { id: "black", name: "Black", hex: "#1b1b1b" },
  ];
  /**
   * The saved choice: the look (base, pattern, border, tassels) and two memories: `auto` lays the
   * mat by itself at every prayer outside a carpeted hall, `hall` does the same in the mosque hall
   * and the Haram (where carpets already lie, so it starts off).
   */
  const DEFAULT = {
    base: "green",
    pattern: "star",
    border: "gold",
    tassels: true,
    auto: false,
    hall: false,
  };
  /** The mat's size in metres (about 70 x 115 cm), its thickness and the tassel length at each short end. */
  const SIZE = { width: 0.7, length: 1.15, thick: 0.012, tassel: 0.07 };
  /** The mat lies a little ahead of the hero's feet: the toes at the foot end, the forehead near the head end. */
  const AHEAD_M = 0.05;
  /** The hero walks onto the mat from this far behind it, in metres. */
  const STEP_ON_M = 0.55;

  const ids = (list) => list.map((x) => x.id);

  /** The entry of a list with that id, or the first one. */
  function find(list, id) {
    return list.find((x) => x.id === id) || list[0];
  }

  /** Return the value only when it is in the whitelist, else the fallback. */
  function pickId(list, value, fallback) {
    return typeof value === "string" && ids(list).indexOf(value) !== -1 ? value : fallback;
  }

  /** Clean a saved or edited spec (untrusted input): unknown ids fall back, flags are real booleans, an old save gets the default. */
  function sanitize(raw) {
    const src = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    return {
      base: pickId(BASES, src.base, DEFAULT.base),
      pattern: pickId(PATTERNS, src.pattern, DEFAULT.pattern),
      border: pickId(BORDERS, src.border, DEFAULT.border),
      tassels: typeof src.tassels === "boolean" ? src.tassels : DEFAULT.tassels,
      auto: src.auto === true,
      hall: src.hall === true,
    };
  }

  /** A changed copy of a spec (cleaned). */
  function patch(spec, change) {
    return sanitize(Object.assign({}, spec, change));
  }

  /** "Deep green star mat with gold border" for the screen reader and the sheet's status line. */
  function nameOf(spec) {
    const s = sanitize(spec);
    const pattern = find(PATTERNS, s.pattern).name.toLowerCase();
    return (
      find(BASES, s.base).name +
      " mat, " +
      pattern +
      ", " +
      find(BORDERS, s.border).name.toLowerCase() +
      " border" +
      (s.tassels ? ", with tassels" : "")
    );
  }

  /** Should the mat be laid on its own at this prayer? (`carpeted`: a mosque hall or the Haram.) */
  function wantsAuto(spec, carpeted) {
    const s = sanitize(spec);
    return carpeted ? s.hall : s.auto;
  }

  /** Remember the child's choice of "lay it" (on) or "skip it" (off) for this kind of place. */
  function remember(spec, carpeted, on) {
    return patch(spec, carpeted ? { hall: Boolean(on) } : { auto: Boolean(on) });
  }

  /**
   * The mat's centre and its forward direction for a hero who stands at (x, z) facing `heading`
   * (radians; forward = (sin h, cos h)). The mat is turned the way the hero faces, which is the qibla.
   */
  function matAt(x, z, heading) {
    const d = SIZE.length / 2 - 0.45 + AHEAD_M; // the toes sit about 45 cm behind the hero's middle
    return { x: x + Math.sin(heading) * d, z: z + Math.cos(heading) * d, heading };
  }

  /** Where the hero starts the short walk onto the mat: behind the foot end, on the same line. */
  function stepOnFrom(x, z, heading) {
    return { x: x - Math.sin(heading) * STEP_ON_M, z: z - Math.cos(heading) * STEP_ON_M };
  }

  /** The smallest turn, in degrees (0 to 180), between two headings given in radians. */
  function angleBetween(a, b) {
    let d = (((a - b) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI);
    d -= Math.PI;
    return Math.abs((d * 180) / Math.PI);
  }

  KQ.Sim.PrayerMat = {
    BASES,
    PATTERNS,
    BORDERS,
    DEFAULT,
    SIZE,
    STEP_ON_M,
    find,
    sanitize,
    patch,
    nameOf,
    wantsAuto,
    remember,
    matAt,
    stepOnFrom,
    angleBetween,
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
