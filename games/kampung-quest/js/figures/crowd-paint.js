/* ============================================================================
 * FILE: crowd-paint.js
 * PURPOSE: The one picture the whole crowd shares: eight friendly faces and four cloth prints.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-11): the people in the street have the
 *   neighbours' faces and some of their prints, in one draw per body.
 * HOW IT WORKS: faces and prints are painted on clear ground; the shader (crowd-body.js) lays them over the colour of
 *   the person's own skin or shirt. The colours are stored multiplied by their opacity, so edges stay clean.
 * DEPENDENCIES: villager-face.js, villager-paint.js, THREE (r147). Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const CELL = 256;
  const COLS = 4;
  const ROWS = 3;
  const MAN = { eye: 0.17, apart: 0.42, wide: 0.27, blush: 0.12, brow: { w: 0.08, y: -0.34 } };
  const LADY = {
    ...{ eye: 0.19, apart: 0.43, lash: 2, wide: 0.24, blush: 0.28, lip: "#b4483f" },
    brow: { w: 0.04, y: -0.35 },
  };
  const KID = { eye: 0.2, wide: 0.27, blush: 0.28, brow: { w: 0.05 } };
  const OLD = { lines: 0.85, eye: 0.16 };
  /** The faces in the order of their cells. */
  const FACES = [
    MAN,
    { ...MAN, mouth: "grin", eye: 0.18 },
    { ...MAN, ...OLD, mouth: "soft", brow: { w: 0.08, y: -0.34, hex: "#8f8a83" } },
    LADY,
    { ...LADY, mouth: "grin", eye: 0.18 },
    { ...LADY, ...OLD, brow: { w: 0.045, y: -0.35, hex: "#8f8a83" } },
    KID,
    { ...KID, mouth: "grin", lash: 1 },
  ];
  /** Which cells suit whom: [first, how many, the old face]. */
  const RANGE = { man: [0, 2, 2], lady: [3, 2, 5], kid: [6, 2, 6] };
  /** Prints: [name, scale, colour a, colour b]; the first cell of the row stays clear (a plain cloth). */
  const LIGHT = "rgba(255,248,230,0.62)";
  const DEEP = "rgba(30,20,40,0.28)";
  const PRINTS = [
    ["floral", 1.2, LIGHT, DEEP],
    ["batik", 1.2, LIGHT, DEEP],
    ["stripes", 1.1, LIGHT, DEEP],
  ];
  let tex = null;

  /** One face on clear ground. */
  function face(c, i, build) {
    c.save();
    c.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL);
    c.beginPath();
    c.rect(1, 1, CELL - 2, CELL - 2);
    c.clip();
    c.scale(CELL / 512, CELL / 512); // the villagers' face cell is 512 px at the picture's corner
    F.VillagerPaint.faceFrame(c, build);
    F.villagerFace(c, Object.assign({ nose: 0.27 }, FACES[i]), "happy");
    c.restore();
  }

  /** One print: a turn of cloth, repeated past the seam as the kit's pictures are. */
  function print(c, i) {
    const [name, scale, a, b] = PRINTS[i];
    const turn = Math.round(CELL / 1.2);
    const tile = document.createElement("canvas");
    [tile.width, tile.height] = [turn, CELL];
    const t = tile.getContext("2d");
    F.VillagerPaint.PRINTS[name](t, turn, CELL, ["", a, b], scale * 0.6);
    c.save();
    c.beginPath();
    c.rect((i + 1) * CELL, 2 * CELL, CELL, CELL);
    c.clip();
    const from = (i + 1) * CELL + Math.round(CELL * 0.1 * (1 / 1.2)) - turn;
    for (let k = 0; k < 3; k += 1) c.drawImage(tile, from + k * turn, 2 * CELL);
    c.restore();
  }

  /** The shared picture, painted once. `build` = the body whose face the features are laid out on. */
  function texture(build) {
    if (tex) return tex;
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [CELL * COLS, CELL * ROWS];
    const c = canvas.getContext("2d");
    FACES.forEach((_, i) => face(c, i, build));
    PRINTS.forEach((_, i) => print(c, i));
    tex = new THREE.CanvasTexture(canvas);
    tex.premultiplyAlpha = true;
    tex.anisotropy = 2;
    return tex;
  }

  /** The face cell of a person: by sex and age, then a stable draw. */
  function faceOf(o) {
    const [first, n, old] = RANGE[o.kid ? "kid" : o.female ? "lady" : "man"];
    return o.age === "elder" ? old : first + (F.CrowdCast.numberOf(o, 7) % n);
  }

  /** Near white or near black cloth (ihram, thobes, uniforms, abayas) stays plain. */
  function plainCloth(hex) {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const [lo, hi] = [Math.min(...c), Math.max(...c)];
    return hi < 60 || lo > 185;
  }

  /** The print of a person's shirt: 0 plain, else the print's cell. */
  function printOf(o) {
    if (plainCloth(o.top) || !o.long || !o.group) return 0;
    const n = F.CrowdCast.numberOf(o, 13);
    if (o.female) return o.skirt && n % 10 < 6 ? 1 + (n % 2) : 0;
    return n % 10 < 3 ? 2 + (n % 2) : 0;
  }

  F.CrowdPaint = { COLS, ROWS, texture, faceOf, printOf };
})((window.KQ = window.KQ || {}));
