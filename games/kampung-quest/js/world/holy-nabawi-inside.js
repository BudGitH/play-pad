/* ============================================================================
 * FILE: holy-nabawi-inside.js
 * PURPOSE: The inside of Masjid Nabawi (KQ.WorldParts.HolyNabawiInside), as true to the real
 *          hall as a toy world can be: a grid of white columns with pointed arches under a
 *          cream ceiling, red carpet with prayer-row lines, chandeliers, Quran shelves, the
 *          qibla wall with blind arches and the mihrab, the white marble minbar, the Rawdah
 *          (green carpet and four white-and-gold columns) and the Prophet's chamber, which is
 *          ONLY a closed green-and-brass screen (nothing inside is shown, nobody is depicted).
 * BUSINESS CONTEXT: AC-H1, AC-H5 (the ziarah places: Rawdah, the salam spot in front of the
 *   screen). Qibla is +z (south).
 * DEPENDENCIES: holy-kit.js, holy-nabawi.js (bounds), geo.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const GRID = { x0: 568, z0: -27, step: 6, nx: 12, nz: 10 };
  const COL_H = 4.4;
  const CHAMBER = { x0: 611, z0: 16.5, x1: 618, z1: 24.5 };
  /** Columns left out of the grid: before the mihrab / minbar and inside the chamber. */
  const SKIP = ["604,27", "598,27", "616,21"];
  /** The four ornate white-and-gold columns around the Rawdah. */
  const RAWDAH_COLS = ["604,15", "610,15", "604,21", "610,21"];

  /** Grid point (i, k) as a world position, or null when that column is left out. */
  function colAt(i, k) {
    const x = GRID.x0 + i * GRID.step;
    const z = GRID.z0 + k * GRID.step;
    return SKIP.indexOf(x + "," + z) === -1
      ? { x, z, ornate: RAWDAH_COLS.indexOf(x + "," + z) !== -1 }
      : null;
  }

  /** One column: a marble plinth with a brass grille, a white shaft, a carved brass capital (the Rawdah's are gilded and wider). */
  function column(c, p) {
    const w = p.ornate ? 1.25 : 1;
    P.Env.put(c.B, "nabawi_column", p.x, 0.08, p.z, 0, { s: [w, (COL_H - 0.08) / 4.4, w] });
    if (p.ornate) [1.5, 2.6].forEach((y) => c.B.cyl("gold", p.x, y, p.z, 0.54, 0.14, 14, 0xdca845));
    const r = p.ornate ? 0.76 : 0.6;
    K().solid(c.colliders, p.x - r, p.z - r, p.x + r, p.z + r, "holy-col");
  }

  /** The column grid and the two-coloured pointed arches that join neighbours. */
  function colonnade(c) {
    const arch = (x, z, rot) => P.Env.put(c.B, "nabawi_arch", x, COL_H, z, rot);
    for (let k = 0; k < GRID.nz; k += 1) {
      for (let i = 0; i < GRID.nx; i += 1) {
        const a = colAt(i, k);
        if (!a) continue;
        column(c, a);
        if (i + 1 < GRID.nx && colAt(i + 1, k)) arch(a.x + GRID.step / 2, a.z, 0);
        if (k + 1 < GRID.nz && colAt(i, k + 1)) arch(a.x, a.z + GRID.step / 2, Math.PI / 2);
      }
    }
  }

  /** Marble floor, red carpet with prayer rows over the hall, green carpet over the Rawdah. */
  function floors(c) {
    const B = c.B;
    B.aabb("marble", 565, 0, -30, 635, 0.1, 30, 0xf2eee4);
    B.aabb("redCarpet", 567, 0.1, -29, 633, 0.14, 29, 0xffffff);
    B.aabb("greenCarpet", 599, 0.14, 13, 613, 0.18, 23, 0xffffff);
    B.aabb("gold", 598.8, 0.14, 12.8, 613.2, 0.19, 13, 0xe2bd62);
    B.aabb("gold", 598.8, 0.14, 23, 613.2, 0.19, 23.2, 0xe2bd62);
    B.aabb("tiles", 599.5, 0.1, -29, 601.5, 0.145, 12.8, 0xf2eee4);
  }

  /** Hanging chandeliers on every other bay (a brass hoop of lamps round a glass bowl). */
  function chandeliers(c) {
    for (let k = 0; k < GRID.nz - 1; k += 1) {
      for (let i = 0; i < GRID.nx - 1; i += 1) {
        if ((i + k) % 2) continue;
        const x = GRID.x0 + (i + 0.5) * GRID.step;
        const z = GRID.z0 + (k + 0.5) * GRID.step;
        P.Env.put(c.B, "nabawi_chandelier", x, 9, z, 0);
      }
    }
  }

  /** The qibla wall: a green tile dado under blind arches of two-coloured stone, and the mihrab in the 6th bay. */
  function qiblaWall(c) {
    for (let k = 0; k < 10; k += 1)
      P.Env.put(c.B, k === 5 ? "mihrab" : "qibla_bay", 568.5 + k * 7, 0.1, 29.1, Math.PI);
    P.Env.put(c.B, "nabawi_chandelier", 603.5, 9, 27.6, 0, { s: 0.8 });
    K().solid(c.colliders, 565, 28.6, 635, 30, "mihrab");
  }

  /** The minbar: white marble steps between carved parapets up to a small gold canopy (it climbs to the qibla). */
  function minbar(c) {
    P.Env.put(c.B, "minbar", 598, 0.1, 25.9, Math.PI);
    K().solid(c.colliders, 596.8, 23.2, 599.2, 28.5, "minbar");
  }

  /** Quran shelves: tall wooden cases of colourful spines along the long walls. */
  function shelves(c) {
    [-18, -6, 6, 18].forEach((z) => {
      [
        [566.5, 0.6],
        [633.5, 0.6],
      ].forEach((s) => {
        c.B.box("books", s[0], 1.15, z, s[1], 2.3, 4, 0xffffff);
        c.B.box("wood", s[0], 2.35, z, s[1] + 0.1, 0.1, 4.1, 0x7a5636);
        K().solid(c.colliders, s[0] - 0.4, z - 2, s[0] + 0.4, z + 2, "counter");
      });
    });
  }

  /** The Prophet's chamber as a closed green-and-brass screen: lattice sides, a closed door, a dark core. */
  function chamber(c) {
    const B = c.B;
    const m = CHAMBER;
    const cx = (m.x0 + m.x1) / 2;
    const cz = (m.z0 + m.z1) / 2;
    B.aabb("dark", m.x0 + 0.2, 0.1, m.z0 + 0.2, m.x1 - 0.2, 5.8, m.z1 - 0.2, 0x10201a);
    B.aabb("paint", m.x0, 0.1, m.z0, m.x1, 1.3, m.z1, 0x1f7a4d);
    B.aabb("gold", m.x0 - 0.05, 1.3, m.z0 - 0.05, m.x1 + 0.05, 1.42, m.z1 + 0.05, 0xd9b04a);
    const w = m.x1 - m.x0;
    const d = m.z1 - m.z0;
    B.plane("lattice", cx, 3.6, m.z1 + 0.04, w, 4.4, 0, null, 0xd9b04a);
    B.plane("lattice", cx, 3.6, m.z0 - 0.04, w, 4.4, Math.PI, null, 0xd9b04a);
    B.plane("lattice", m.x1 + 0.04, 3.6, cz, d, 4.4, Math.PI / 2, null, 0xd9b04a);
    B.plane("lattice", m.x0 - 0.04, 3.6, cz, d, 4.4, -Math.PI / 2, null, 0xd9b04a);
    B.aabb("paint", m.x0 - 0.1, 5.8, m.z0 - 0.1, m.x1 + 0.1, 6.4, m.z1 + 0.1, 0x1f7a4d);
    B.aabb("gold", m.x0 - 0.15, 6.4, m.z0 - 0.15, m.x1 + 0.15, 6.6, m.z1 + 0.15, 0xd9b04a);
    B.box("gold", cx, 2.0, m.z1 + 0.14, 2.2, 3.4, 0.12, 0xb98f35);
    K().solid(c.colliders, m.x0 - 0.1, m.z0 - 0.1, m.x1 + 0.1, m.z1 + 0.1, "screen");
  }

  /** Madinah ablution rows (men's and women's) in the courtyard, just north of the portico. */
  function wudu(c) {
    P.HolyWudu.build(c, "madinah");
  }

  /** Build the whole interior (and the courtyard wudu trough). */
  function build(c) {
    floors(c);
    colonnade(c);
    chandeliers(c);
    qiblaWall(c);
    minbar(c);
    shelves(c);
    chamber(c);
    wudu(c);
  }

  P.HolyNabawiInside = { build, CHAMBER, GRID };
})((window.KQ = window.KQ || {}));
