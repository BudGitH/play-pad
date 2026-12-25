/* Kampung Quest — the shops under a block of flats (KQ.WorldParts.BlockShops), PLAY-036: two units at the west end of the
   void deck of block 483, furnished like every shop (shop-room.js), with their party walls, store room, name boards and
   striped awnings towards the forecourt. A block names them in `shops`: [[board, second line, colour]]. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const W = 4; // a unit is one bay of the block wide
  const FRONT = 2.2; // the open strip before the doors, and how far back the room goes (shop-room.js)
  const BACK = 6.1;
  const TOP = 3.04; // under the slab

  /** The ground the rooms take. */
  const rect = (b) => ({
    x0: b.x0 + 0.5,
    x1: b.x0 + 0.5 + W * b.shops.length,
    z0: b.z1 - BACK,
    z1: b.z1 - FRONT,
  });

  /** One unit whose middle is x: the furnished room, the board over its doors, the awning. */
  function unit(B, ctx, b, x, [text, sub, bg]) {
    const z = b.z1;
    P.ShopRoom.room(B, ctx, { x, z, rot: 0, w: W, text, bg, deep: 8.8 });
    const front = z - FRONT;
    B.aabb("paint", x - W / 2, 2.62, front - 0.05, x + W / 2, TOP, front + 0.1, 0xfffaf0);
    P.Env.board(B, { x, y: 2.83, z: front + 0.12, w: W - 0.5, h: 0.4, rot: 0, text, sub, bg });
    const n = 8;
    const step = (W - 0.5) / n;
    for (let i = 0; i < n; i += 1) {
      const at = P.compose(
        x - W / 2 + 0.25 + step * (i + 0.5),
        2.44,
        front + 0.55,
        [0.42, 0, 0],
        step,
        0.03,
        1.05,
      );
      B.geo(
        "paint",
        P.cached("box", () => new THREE.BoxGeometry(1, 1, 1)),
        at,
        i % 2 ? 0xffffff : bg,
      );
    }
  }

  /** All shops of a block. */
  function build(B, ctx, b) {
    const R = rect(b);
    b.shops.forEach((s, i) => unit(B, ctx, b, R.x0 + W * (i + 0.5), s));
    for (let i = 0; i <= b.shops.length; i += 1) {
      const x = R.x0 + W * i;
      B.aabb("plaster", x - 0.1, 0, b.z0 + 0.2, x + 0.1, TOP, R.z1, b.wall);
    }
    B.aabb("plaster", R.x0, 0, b.z0 + 0.2, R.x1, TOP, R.z0 - 0.02, b.wall); // the store rooms behind
    K().col(ctx, R.x0 - 0.1, R.x1 + 0.1, b.z0 + 0.15, R.z0, "shop-wall");
  }

  P.BlockShops = { rect, build };
})((window.KQ = window.KQ || {}));
