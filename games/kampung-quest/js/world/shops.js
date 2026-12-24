/* Kampung Quest — neighbourhood centre (KQ.WorldParts.Shops): a shop row with a
   five-foot-way arcade. The insides of its three shops are corner-shops.js (mini-mart, barber) and clinic.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const WALL = 0xf2ece0;

  /** Shell: floor, walls, arcade columns; the two floors of flats and the tiled roof above are town-fronts.js. */
  function row(B, S, ctx) {
    const zf = S.z1 - S.arcade;
    B.aabb("tiles", S.x0 - 0.5, 0, S.z0, S.x1 + 0.5, 0.14, S.z1 + 0.4, 0xf4ede0);
    B.aabb("plaster", S.x0, 0.14, S.z0, S.x1, S.h, S.z0 + 0.3, WALL);
    P.collide(ctx.colliders, S.x0, S.x1, S.z0 - 0.2, S.z0 + 0.4, "shop-back");
    [S.x0, ...ctx.L.shopUnits.map((u) => u.x1)].forEach((x) => {
      B.aabb("plaster", x - 0.15, 0.14, S.z0, x + 0.15, S.h, zf, WALL);
      P.collide(ctx.colliders, x - 0.25, x + 0.25, S.z0, zf + 0.1, "shop-wall");
    });
    for (let x = S.x0; x <= S.x1 + 0.01; x += 6) {
      B.box("plaster", x, S.h / 2, S.z1 - 0.25, 0.5, S.h, 0.5, WALL);
      B.box("plaster", x, 0.45, S.z1 - 0.25, 0.54, 0.9, 0.54, 0x8a5a3a);
      P.collide(ctx.colliders, x - 0.3, x + 0.3, S.z1 - 0.55, S.z1 + 0.05, "arcade-col");
    }
    B.aabb("paint", S.x0, S.h - 0.12, S.z0, S.x1, S.h, S.z1, 0xf6f3ec);
    P.TownFronts.shophouses(B, S);
  }

  /** Each unit's signboard on the arcade fascia + roller-shutter box over the shopfront. */
  function fronts(B, S, ctx) {
    const zf = S.z1 - S.arcade;
    ctx.L.shopUnits.forEach((u) => {
      const xc = (u.x0 + u.x1) / 2;
      const uv = ctx.atlas.sign({
        w: (u.x1 - u.x0) * 0.6,
        h: 0.8,
        text: u.text,
        sub: u.sub,
        bg: u.bg,
      });
      B.plane("sign", xc, S.h - 0.5, S.z1 + 0.02, u.x1 - u.x0 - 0.8, 0.72, 0, uv);
      B.aabb(
        "paint",
        u.x0 + 0.15,
        S.h - 0.55,
        S.z1 - 0.02,
        u.x1 - 0.15,
        S.h - 0.12,
        S.z1 + 0.01,
        0xf6f3ec,
      );
      B.aabb(
        "metal",
        u.x0 + 0.15,
        S.h - 0.5,
        zf - 0.2,
        u.x1 - 0.15,
        S.h - 0.12,
        zf + 0.1,
        0xa8adb2,
      );
      B.box("lamp", xc, S.h - 0.16, (S.z0 + zf) / 2, 2.2, 0.05, 0.14, 0xffffff);
      B.box("lamp", xc, S.h - 0.16, S.z1 - 1.2, 1.4, 0.05, 0.12, 0xffffff);
      ctx.pools.push(
        { x: xc, z: S.z1 - 1.2, s: 0.6, y: S.h - 0.4 },
        { x: xc, z: (S.z0 + zf) / 2, s: 0.8, y: S.h - 0.4 },
      );
    });
  }

  P.Shops = { row, fronts };
})((window.KQ = window.KQ || {}));
