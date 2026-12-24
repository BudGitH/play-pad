/* Kampung Quest — the kampung's other fronts (KQ.WorldParts.TownFronts), PLAY-033: two floors of flats and a tiled
   roof over the shop row, the community library's louvred walls and folded roof. Blender modules of town_set.py with
   the window pictures of facade-art.js behind their openings. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const FLOOR = 3.1;
  const COL = { wall: 0xf3dcb4, band: 0x2f8f86, shutter: 0x2f7f86 };

  /** One floor of flats above the shops: front bays with balconies, kitchen side, end walls. */
  function flats(B, skins, box, y, wall, rnd) {
    const { x0, z0, x1, z1 } = box;
    const n = Math.round((x1 - x0) / 6);
    const w = (x1 - x0) / n;
    const c = Object.assign({}, COL, { wall });
    const k = w / 6;
    const body = Object.assign({}, box, { z1: z1 - 0.95 });
    const south = P.Facade.wall(skins, box, 0);
    const north = P.Facade.wall(skins, box, 2);
    for (let i = 0; i < n; i += 1) {
      const x = x0 + (i + 0.5) * w;
      P.Env.put(B, "est_bay", x, y, z1, 0, { c, s: [k, 1, 1] });
      P.Env.put(B, "est_rear", x, y, z0, Math.PI, { c, s: [k, 1, 1] });
      const u = x - x0;
      const v = x1 - x;
      P.Facade.pane(south, "flat", u - 2.6 * k, u - 0.1 * k, y + 0.12, y + 2.6, -0.93, rnd);
      P.Facade.pane(south, "hdb", u + 0.6 * k, u + 2.5 * k, y + 1.0, y + 2.45, -0.14, rnd);
      P.Facade.pane(north, "hdb", v - 2.3 * k, v - 0.9 * k, y + 1.1, y + 2.3, 0.03, rnd);
      P.Facade.pane(north, "hdb", v + 1.2 * k, v + 2.2 * k, y + 1.1, y + 2.3, 0.03, rnd);
    }
    B.aabb("plaster", body.x0, y, body.z0, body.x1, y + FLOOR, body.z1, wall);
    ends(B, skins, box, y, c, rnd);
  }

  /** The two end walls of a floor of flats. */
  function ends(B, skins, box, y, c, rnd) {
    const n = Math.round((box.z1 - box.z0) / 4);
    const d = (box.z1 - box.z0) / n;
    [1, 3].forEach((side) => {
      const w = P.Facade.wall(skins, box, side);
      for (let i = 0; i < n; i += 1) {
        const u = (i + 0.5) * d;
        const at = w.at(u, y, 0);
        const rot = side === 1 ? Math.PI / 2 : -Math.PI / 2;
        P.Env.put(B, "est_side", at[0], y, at[2], rot, { c, s: [d / 4, 1, 1] });
        P.Facade.pane(w, "hdb", u - 0.7, u + 0.7, y + 1.0, y + 2.35, 0.03, rnd);
      }
    });
  }

  /** The two residential floors and the tiled roof over the shop row S. */
  function shophouses(B, S) {
    const rnd = P.rng(4242);
    const box = { x0: S.x0 - 0.3, z0: S.z0 - 0.3, x1: S.x1 + 0.3, z1: S.z1 + 0.1 };
    const skins = P.Facade.skins();
    [0xf3dcb4, 0xf7e6c6].forEach((wall, i) => flats(B, skins, box, S.h + i * FLOOR, wall, rnd));
    P.Facade.commit(B, skins, [0xffffff], box);
    const top = S.h + 2 * FLOOR;
    const zm = (box.z0 + box.z1) / 2;
    B.aabb("concrete", box.x0 - 0.2, top, box.z0 - 0.2, box.x1 + 0.2, top + 0.14, box.z1 + 0.2, 0xefe9dc); // prettier-ignore
    const n = Math.round((box.x1 - box.x0) / 6);
    const w = (box.x1 - box.x0 + 0.8) / n;
    for (let i = 0; i < n; i += 1)
      P.Env.put(B, "est_roof", box.x0 - 0.4 + (i + 0.5) * w, top + 0.14, zm, 0, {
        s: [w / 6, 1, 1],
      });
    const c = { wall: 0xf7e6c6 };
    P.Env.put(B, "est_gable", box.x1, top + 0.14, zm, 0, { c });
    P.Env.put(B, "est_gable", box.x0, top + 0.14, zm, Math.PI, { c });
  }

  /** The community library's outside: louvred reading windows and green panels on three sides, a folded roof. */
  function library(B, Lb, ctx) {
    const { x0, x1, z0, z1, h } = Lb;
    const n = Math.round((z1 - z0) / 4);
    const k = (z1 - z0) / n;
    const m = Math.round((x1 - x0) / 4);
    const w = (x1 - x0) / m;
    const s = [1, h / 6, 1];
    for (let i = 0; i < n; i += 1) {
      const z = z0 + (i + 0.5) * k;
      P.Env.put(B, "lib_side", x0, 0, z, -Math.PI / 2, { s: [k / 4, s[1], 1] });
      P.Env.put(B, "lib_side", x1, 0, z, Math.PI / 2, { s: [k / 4, s[1], 1] });
    }
    for (let i = 0; i < m; i += 1)
      P.Env.put(B, "lib_side", x0 + (i + 0.5) * w, 0, z0, Math.PI, { s: [w / 4, s[1], 1] });
    B.aabb("concrete", x0 - 0.5, h, z0 - 0.5, x1 + 0.5, h + 0.3, z1 + 2.6, 0xe8e4dc);
    P.Env.put(B, "lib_roof", (x0 + x1) / 2, h + 0.58, (z0 + z1) / 2, 0);
    P.collide(ctx.colliders, x0 - 0.46, x0, z0 - 0.46, z1, "lib");
    P.collide(ctx.colliders, x1, x1 + 0.46, z0 - 0.46, z1, "lib");
    P.collide(ctx.colliders, x0, x1, z0 - 0.46, z0, "lib");
  }

  P.TownFronts = { shophouses, library };
})((window.KQ = window.KQ || {}));
