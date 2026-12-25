/* Kampung Quest — the faces of an HDB block (KQ.WorldParts.HdbFaces), PLAY-033: corridor bays, window bays, the stair
   core, the end walls and the roof, all put together from Blender modules (town_set.py) of one floor each, with the
   window pictures of facade-art.js set back behind their openings. The void deck and the lift are hdb.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const TRIM = 0xfbf7ee;
  const CORE = 5.4; // width of the stair and lift core
  const E = () => P.Env;

  /** The flats' bays either side of the core: [{ x, w }], three to a side on the usual 30 m block. */
  function bays(f) {
    const side = (f.b.x1 - f.b.x0 - CORE) / 2;
    const n = Math.round(side / 4.2);
    const w = side / n;
    const out = [];
    for (let i = 0; i < n; i += 1) out.push({ x: f.b.x0 + (i + 0.5) * w, w });
    for (let i = 0; i < n; i += 1) out.push({ x: f.xc + CORE / 2 + (i + 0.5) * w, w });
    return out;
  }

  /**
   * The colours of the Pasir Ris blocks, after the owner's photo of the block next door: white tiles, pale lilac-grey
   * parapets, rose panels in the stair tower, columns with teal diamonds; pink and blue brick end walls by turns.
   */
  const DIAMOND = { rose: 0xb3667c, brick: [0xcf8b9c, 0x9dabcb] };

  /** The module colours of a block on floor i: every fourth floor swaps its parapet to the accent band. */
  function colours(b, i) {
    if (b.diamond) return { wall: b.wall, band: TRIM, parapet: b.band, core: b.core };
    const accent = i % 4 === 3;
    const c = { wall: b.wall, band: accent ? TRIM : b.band, parapet: accent ? b.band : 0xf6f0e4 };
    return Object.assign(c, { core: b.core });
  }

  /** One floor of the corridor side: parapets and piers in front, the flats' doors and kitchen windows behind. */
  function corridor(B, f, y, i, rnd, dress) {
    const c = colours(f.b, i);
    bays(f).forEach((bay) => {
      E().put(B, "hdb_corr", bay.x, y, f.zc, f.faceOut, { c, s: [bay.w / 4, 1, 1] });
      dress(bay.x, rnd);
    });
    if (f.b.diamond) columns(B, f, y, i);
  }

  /** The columns with their panels and diamonds at the outer edge of every bay, a lattice crown on each. */
  function columns(B, f, y, i) {
    const { x0, x1, floors } = f.b;
    const list = bays(f);
    const xs = list
      .slice(0, list.length / 2)
      .flatMap((_, k) => [x0 + Math.max(0.5, k * list[0].w), x1 - Math.max(0.5, k * list[0].w)]);
    xs.forEach((x) => {
      E().put(B, "b483_column", x, y, f.zc, f.faceOut);
      if (i === floors - 1) E().put(B, "b483_crown", x, f.top, f.zc, f.faceOut);
    });
  }

  /** The rose panels under the openings of the stair tower. */
  function rosePanels(B, f, y, z, rot) {
    const d = Math.cos(rot);
    [-1.375, 1.375].forEach((dx) =>
      B.box("tiles", f.xc + dx, y + 0.24, z + d * 0.16, 1.66, 0.62, 0.06, DIAMOND.rose),
    );
  }

  /** One floor of the window side. The panes are panels of the facade sheet, 2 cm in front of the body. */
  function windows(B, f, y, i, w, rnd) {
    const c = colours(f.b, i);
    const back = f.s > 0;
    bays(f).forEach((bay) => {
      E().put(B, "hdb_back", bay.x, y, f.zb, f.faceBack, { c, s: [bay.w / 4, 1, 1] });
      const k = bay.w / 4;
      const u = back ? f.b.x1 - bay.x : bay.x - f.b.x0;
      [
        [-1.75, -0.25],
        [0.35, 1.45],
      ].forEach(
        (
          [a, b], // prettier-ignore
        ) => P.Facade.pane(w, "hdb", u + a * k, u + b * k, y + 0.9, y + 2.12, 0.03, rnd),
      );
    });
  }

  /** The colours of the end wall on floor i. */
  const gable = (b, i) =>
    b.diamond ? { wall: DIAMOND.brick[i % 2], band: 0xf4f3ee } : colours(b, 0);

  /** The block's number as it stands on the end walls and on the core, painted on the sheet of signs. */
  function numbers(f, ctx) {
    const { num, band, core: wall, diamond } = f.b;
    const [ink, ground] = diamond ? ["#d07f93", "#f4f3ee"] : ["#ffffff", band];
    return {
      gable: ctx.atlas.blockNumber(num, ink, ground),
      core: ctx.atlas.coreNumber(num, wall, ink),
    };
  }

  /** The end walls: ribs, small windows, and on the town side of a `mural` block a rainbow relief. */
  function gables(B, f, numbers) {
    const b = f.b;
    const zm = (f.zw + f.zb) / 2;
    const { VOID_H, FLOOR_H } = P.HDB;
    [-1, 1].forEach((side) => {
      const x = side < 0 ? b.x0 : b.x1;
      const rot = (side * Math.PI) / 2;
      const art = b.mural === side;
      for (let i = 0; i < b.floors; i += 1) {
        if (art && i >= 1 && i < 8) continue;
        E().put(B, "hdb_gable", x, VOID_H + i * FLOOR_H, zm, rot, { c: gable(b, i) });
      }
      if (art) E().put(B, "hdb_mural", x, VOID_H + FLOOR_H, zm, rot);
      corridorEnd(B, f, x, side);
      B.box("plaster", x + side * 0.2, f.top - 1.5, zm, 0.4, 2.7, 3.4, b.diamond ? TRIM : b.band);
      B.plane("decal", x + side * 0.41, f.top - 1.5, zm, 3.1, 2.3, rot, numbers.gable);
    });
  }

  /** The open ends of the corridors: a parapet and a post on every floor. */
  function corridorEnd(B, f, x, side) {
    const { VOID_H, FLOOR_H } = P.HDB;
    const [za, zb] = [Math.min(f.zc, f.zw), Math.max(f.zc, f.zw)];
    for (let i = 0; i < f.b.floors; i += 1) {
      const y = VOID_H + i * FLOOR_H;
      B.aabb("plaster", x - 0.08 + side * 0.06, y, za, x + 0.08 + side * 0.06, y + 1, zb, TRIM);
    }
  }

  /** The core: louvred stair floors on both faces, the number under the roof, the motor room's crown. */
  function core(B, f, numbers) {
    const b = f.b;
    const { VOID_H, FLOOR_H } = P.HDB;
    const [za, zb] = [Math.min(f.zc, f.zw), Math.max(f.zc, f.zw)];
    B.aabb("plaster", f.xc - 2.7, VOID_H, za, f.xc + 2.7, f.top + 2.8, zb, b.core);
    [
      [f.zc + f.s * 0.1, f.faceOut],
      [f.zb - f.s * 0.1, f.faceBack],
    ].forEach(([z, rot]) => {
      const d = Math.cos(rot);
      for (let i = 0; i < b.floors; i += 1) {
        E().put(B, "hdb_core", f.xc, VOID_H + i * FLOOR_H, z, rot, { c: { core: b.core } });
        if (b.diamond) rosePanels(B, f, VOID_H + i * FLOOR_H, z, rot);
      }
      B.box("plaster", f.xc, f.top + 1.4, z, CORE, 2.8, 0.24, b.core);
      B.box("plaster", f.xc, f.top + 2.86, z, CORE + 0.3, 0.16, 0.6, TRIM);
      B.plane("decal", f.xc, f.top + 1.35, z + d * 0.13, 1.8, 2.6, rot, numbers.core);
    });
  }

  /** The roof: slab, parapets with a coping, the crown on the core, solar rows and water tanks. */
  function roof(B, f) {
    const b = f.b;
    const [x0, x1, z0, z1, y] = [b.x0 - 0.3, b.x1 + 0.3, b.z0 - 0.3, b.z1 + 0.3, f.top];
    B.aabb("concrete", x0, y, z0, x1, y + 0.3, z1, 0xd9d6cf);
    [
      [x0, z0, x1, z0 + 0.2],
      [x0, z1 - 0.2, x1, z1],
      [x0, z0, x0 + 0.2, z1],
      [x1 - 0.2, z0, x1, z1],
    ].forEach(([a, c, d, e]) => {
      B.aabb("plaster", a, y + 0.3, c, d, y + 1.1, e, b.band);
      B.aabb("plaster", a - 0.06, y + 1.1, c - 0.06, d + 0.06, y + 1.2, e + 0.06, TRIM);
    });
    const zm = (b.z0 + b.z1) / 2;
    const c = { wall: b.wall, band: b.band };
    E().put(B, "hdb_crown", f.xc, y + 0.3, zm, 0, { c, s: [1.12, 1, 1] });
    bays(f).forEach((bay, i) => {
      if (i === 4) E().put(B, "hdb_tank", bay.x, y + 0.3, zm);
      else E().put(B, "hdb_solar", bay.x, y + 0.3, zm);
    });
  }

  P.HdbFaces = { numbers, bays, corridor, windows, gables, core, roof };
})((window.KQ = window.KQ || {}));
