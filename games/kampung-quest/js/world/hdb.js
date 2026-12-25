/* Kampung Quest — HDB slab blocks (KQ.WorldParts.HDB): open void deck with pillars, lift lobby, letterboxes and stone
   table sets; 9-12 residential floors with a common corridor (flat doors with gates, kitchen windows, shoe racks) on
   one side and window bays with laundry on the other. The parapets, window bays, end walls, stair core and roof are
   Blender modules placed by hdb-faces.js; the void deck is dressed in hdb-deck.js. Reference: sg-reference.md. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const VOID_H = 3.4;
  const FLOOR_H = 2.5;
  const CORR = 1.6;
  const BAY = 4;
  const TRIM = 0xfbf7ee; // the white floor lines / parapets of a repainted block

  /** Derived frame for a block spec. */
  function frame(b) {
    const s = b.corridor === "+z" ? 1 : -1;
    const zc = s > 0 ? b.z1 : b.z0;
    return {
      b,
      s,
      zc,
      zw: zc - s * CORR,
      zb: s > 0 ? b.z0 : b.z1,
      xc: (b.x0 + b.x1) / 2,
      top: VOID_H + b.floors * FLOOR_H,
      bays: Math.floor((b.x1 - b.x0) / BAY),
      faceOut: s > 0 ? 0 : Math.PI,
      faceBack: s > 0 ? Math.PI : 0,
    };
  }
  const bayX = (f, i) => f.b.x0 + (f.b.x1 - f.b.x0 - f.bays * BAY) / 2 + (i + 0.5) * BAY;

  /** The tiled ground of a void deck, [x0, z0, x1, z1] each: all of it but the shops at its end (block-shops.js has their floors). */
  function deckFloor(b) {
    const [x0, z0, x1, z1] = [b.x0 - 1, b.z0 - 1, b.x1 + 1, b.z1 + 1];
    if (!b.shops) return [[x0, z0, x1, z1]];
    const R = P.BlockShops.rect(b);
    return [
      [x0, z0, x1, R.z0],
      [x0, R.z1, x1, z1],
      [x0, R.z0, R.x0, R.z1],
      [R.x1, R.z0, x1, R.z1],
    ];
  }

  /** Ground floor: tiled void deck, pillars (colliders), slab overhead. */
  function voidDeck(B, f, col, ctx) {
    const b = f.b;
    // Light cream terrazzo (AC-P20): the brown speckled tiles read muddy in the deck's shade.
    deckFloor(b).forEach(([x0, z0, x1, z1]) =>
      B.aabb("terrazzo", x0, 0, z0, x1, 0.14, z1, 0xffe2bd),
    );
    const rows = [b.z0 + 0.5, (b.z0 + b.z1) / 2, b.z1 - 0.5];
    for (let x = b.x0 + 0.5; x <= b.x1 - 0.4; x += BAY) {
      rows.forEach((z, ri) => {
        if (b.liftClear && ri === 2 && Math.abs(x - f.xc - CAVITY.dx) < 1.7) return; // free way to the hero's lift
        if (ri === 1 && (Math.abs(x - f.xc) < 4 || (b.shops && x < b.x0 + 9))) return;
        B.box("plaster", x, VOID_H / 2, z, 0.6, VOID_H, 0.6, TRIM);
        B.box("plaster", x, 0.55, z, 0.63, 1.1, 0.63, b.dado || b.wall);
        B.box("paint", x, 1.16, z, 0.64, 0.12, 0.64, b.band);
        P.collide(col, x - 0.35, x + 0.35, z - 0.35, z + 0.35, "pillar");
      });
    }
    B.aabb("concrete", b.x0, VOID_H - 0.35, b.z0, b.x1, VOID_H, b.z1, 0xe8e6e0);
    const zm = (b.z0 + b.z1) / 2;
    const down = [Math.PI / 2, 0, 0];
    B.plane("paint", f.xc, VOID_H - 0.36, zm, b.x1 - b.x0, b.z1 - b.z0, down, null, 0xfffdf6);
    for (let x = b.x0 + 2.5; x < b.x1 - 1; x += 6) {
      [b.z0 + 2.2, b.z1 - 2.2].forEach((z) => {
        B.box("lamp", x, VOID_H - 0.38, z, 1.2, 0.05, 0.12, 0xffffff);
        ctx.pools.push({ x, z, s: 0.75, y: VOID_H - 0.5 });
      });
    }
  }

  /** The lift shaft cut at street level for the hero's lift (block A): doorway x, depth, height. */
  const CAVITY = { dx: -1.2, halfW: 0.7, depth: 1.8, h: 2.5 };

  /** The core as one solid, or (a home block) carved: left, right, back and top slabs round the lift cavity. */
  function coreShell(B, f, col, z0, z1) {
    const b = f.b;
    const hi = f.top + 2.8;
    const x0 = f.xc - 2.6;
    const x1 = f.xc + 2.6;
    if (!b.home) {
      B.aabb("plaster", x0, 0, z0, x1, hi, z1, b.wall);
      return P.collide(col, f.xc - 2.7, f.xc + 2.7, z0 - 0.1, z1 + 0.1, "core");
    }
    const c = CAVITY;
    const cx0 = f.xc + c.dx - c.halfW;
    const cx1 = f.xc + c.dx + c.halfW;
    const zb = f.s > 0 ? z1 - c.depth : z0 + c.depth;
    const [za, zz] = f.s > 0 ? [z0, zb] : [zb, z1];
    B.aabb("plaster", x0, 0, z0, cx0, hi, z1, b.wall);
    B.aabb("plaster", cx1, 0, z0, x1, hi, z1, b.wall);
    B.aabb("plaster", cx0, 0, za, cx1, hi, zz, b.wall);
    B.aabb("plaster", cx0, c.h, z0, cx1, hi, z1, b.wall);
    P.collide(col, f.xc - 2.7, cx0, z0 - 0.1, z1 + 0.1, "core");
    P.collide(col, cx1, f.xc + 2.7, z0 - 0.1, z1 + 0.1, "core");
    P.collide(col, cx0, cx1, za - 0.1, zz, "core");
  }

  /** Lining of the street lift cavity: steel walls, a mirror, a lit ceiling (walkable floor = the deck). */
  function cavityLining(B, f, z0, z1) {
    const c = CAVITY;
    const cx0 = f.xc + c.dx - c.halfW;
    const cx1 = f.xc + c.dx + c.halfW;
    const zb = f.s > 0 ? z1 - c.depth : z0 + c.depth;
    const zf = f.s > 0 ? z1 : z0;
    B.aabb("metal", cx0, 0.14, Math.min(zb, zf), cx0 + 0.03, c.h, Math.max(zb, zf), 0xc9ccd0);
    B.aabb("metal", cx1 - 0.03, 0.14, Math.min(zb, zf), cx1, c.h, Math.max(zb, zf), 0xc9ccd0);
    B.aabb("metal", cx0, 0.14, zb - f.s * 0.0, cx1, c.h, zb + f.s * 0.03, 0xc9ccd0);
    B.aabb(
      "lamp",
      cx0 + 0.15,
      c.h - 0.03,
      Math.min(zb, zf) + 0.2,
      cx1 - 0.15,
      c.h,
      Math.max(zb, zf) - 0.2,
      0xffffff,
    );
    B.aabb("terrazzo", cx0, 0.14, Math.min(zb, zf), cx1, 0.145, Math.max(zb, zf), 0xcfc6b4);
  }

  /** Lift core rising through the block; lift doors + letterboxes on the void deck. */
  function liftCore(B, f, col, ctx) {
    const b = f.b;
    const z0 = Math.min(f.zw, f.zb) + 2;
    const z1 = Math.max(f.zw, f.zb) - 2;
    coreShell(B, f, col, z0, z1);
    coreBand(B, f, z0, z1);
    if (b.home) cavityLining(B, f, z0, z1);
    const fz = f.s > 0 ? z1 + 0.02 : z0 - 0.02;
    [-1.2, 1.2].forEach((dx) => {
      if (b.home && dx === CAVITY.dx) return; // the hero's lift has real, sliding doors (home.js)
      B.box("metal", f.xc + dx, 1.15, fz, 1.0, 2.1, 0.06, 0xc9ccd0, f.faceOut);
      B.box("paint", f.xc + dx, 1.15, fz + f.s * 0.01, 0.03, 2.1, 0.07, 0x3b3f44, f.faceOut);
    });
    liftSigns(B, f, ctx, z0, z1, fz);
    const home = b.home
      ? { x: f.xc + CAVITY.dx, fz, s: f.s, rot: f.faceOut, depth: CAVITY.depth }
      : null;
    return { x: f.xc, z: fz + f.s * 0.9, facing: f.s > 0 ? 0 : Math.PI, home };
  }

  /** The painted dado band round the core's foot (split either side of a carved lift cavity). */
  function coreBand(B, f, z0, z1) {
    const b = f.b;
    const x0 = f.xc - 2.62;
    const x1 = f.xc + 2.62;
    if (!b.home) return B.aabb("plaster", x0, 0, z0 - 0.02, x1, 1.0, z1 + 0.02, b.band);
    const cx0 = f.xc + CAVITY.dx - CAVITY.halfW;
    const cx1 = f.xc + CAVITY.dx + CAVITY.halfW;
    B.aabb("plaster", x0, 0, z0 - 0.02, cx0, 1.0, z1 + 0.02, b.band);
    B.aabb("plaster", cx1, 0, z0 - 0.02, x1, 1.0, z1 + 0.02, b.band);
  }

  /** Lamp, "BLK n / Lift" sign, back letterboxes and the notice board of the core. */
  function liftSigns(B, f, ctx, z0, z1, fz) {
    const b = f.b;
    B.box("lamp", f.xc, 1.3, fz + f.s * 0.03, 0.12, 0.2, 0.03, 0xffffff, f.faceOut);
    B.plane(
      "decal",
      f.xc,
      2.55,
      fz + f.s * 0.04,
      1.8,
      0.62,
      f.faceOut,
      ctx.atlas.panel({
        w: 2.4,
        h: 0.8,
        text: "BLK " + b.num,
        sub: "Lift · Lif",
        bg: b.sign || b.band,
      }),
    );
    const bz = f.s > 0 ? z0 - 0.03 : z1 + 0.03;
    B.plane("decal", f.xc, 1.45, bz, 3.6, 1.8, f.faceBack, ctx.letterUV);
    if (P.Life) {
      const uv = (ctx.noticeUV = ctx.noticeUV || P.Life.noticeUV(ctx.atlas));
      B.plane("decal", f.xc - 2.668, 1.55, (z0 + z1) / 2, 1.6, 1.07, -Math.PI / 2, uv);
      B.box("metal", f.xc - 2.64, 1.55, (z0 + z1) / 2, 0.04, 1.13, 1.66, 0x4a5562);
    }
  }

  /** Per-floor corridor: the slab, the modelled parapets (hdb-faces.js), the flats' doors and kitchen windows. */
  function corridorFloor(B, f, y, rnd, i) {
    const b = f.b;
    const [z0, z1] = [Math.min(f.zc, f.zw), Math.max(f.zc, f.zw)];
    B.aabb("concrete", b.x0, y - 0.22, z0, b.x1, y, z1, 0xdedbd4);
    P.HdbFaces.corridor(B, f, y, i, rnd, (x) => corridorBay(B, f, y, x, rnd));
  }
  /** One flat along the corridor: door + gate, kitchen window, the odd potted plant. */
  function corridorBay(B, f, y, x, rnd) {
    const s = f.s;
    const zf = f.zw + s * 0.02;
    const out = f.faceOut;
    B.plane("window", x - 0.8, y + 0.95, zf, 1.0, 1.9, out, f.win.uv(8 + Math.floor(rnd() * 4)));
    const key = rnd() < 0.38 ? "windowLit" : "window";
    B.plane(key, x + 0.75, y + 1.45, zf, 1.1, 0.8, out, f.win.uv(Math.floor(rnd() * 8)));
    const pot = rnd() < 0.5 ? 0x3c8a3a : 0xb0603a;
    if (rnd() < 0.45) {
      B.box("plastic", x - 0.1, y + 0.2, f.zw + s * 0.3, 0.3, 0.4, 0.3, pot);
      B.box("hedge", x - 0.1, y + 0.55, f.zw + s * 0.3, 0.42, 0.4, 0.4, 0xd8e8c8);
    }
    if (rnd() < 0.4) shoeRack(B, x - 1.55, y, f.zw + s * 0.22, rnd);
  }

  /** Low shoe rack by a flat door with a few pairs of slippers and shoes on it. */
  function shoeRack(B, x, y, z, rnd) {
    B.box("metal", x, y + 0.25, z, 0.6, 0.5, 0.26, 0x9aa3ab);
    for (let k = 0; k < 3; k++) {
      const c = [0x2a2a2a, 0x3f6fb0, 0xd9663a, 0xe8e8e8][Math.floor(rnd() * 4)];
      B.box("paint", x - 0.18 + k * 0.18, y + 0.53, z, 0.12, 0.05, 0.22, c);
      if (rnd() < 0.5) B.box("paint", x - 0.18 + k * 0.18, y + 0.03, z + 0.2, 0.12, 0.04, 0.24, c);
    }
  }

  const CLOTHES = [0xd94f4f, 0x3f7fd0, 0xf2d24b, 0xffffff, 0x6fbf73, 0xf29ac0, 0x8a6bd1, 0x2b3a55];
  /** Washing on poles at some of the back windows. */
  function washing(B, f, y, rnd) {
    P.HdbFaces.bays(f).forEach((bay) => {
      if (rnd() < 0.5) laundry(B, bay.x - f.s * 1.0, y + 0.78, f.zb - f.s * 0.2, -f.s, rnd);
    });
  }
  /** Bamboo drying poles pushed out of the window holders (dir = outward Z) with garments. */
  function laundry(B, x, y, zf, dir, rnd) {
    const n = 2 + Math.floor(rnd() * 2);
    for (let p = 0; p < n; p++) {
      const px = x - 0.35 + p * 0.35;
      const len = 1.3 + rnd() * 0.3;
      B.box("metal", px, y - 0.12, zf + dir * 0.08, 0.05, 0.05, 0.16, 0x8a9096);
      B.box("wood", px, y, zf + dir * (len / 2), 0.035, 0.035, len, 0xc9b37a);
      let z = 0.25;
      while (z < len - 0.2 && rnd() < 0.85) {
        const w = 0.22 + rnd() * 0.3;
        const h = 0.35 + rnd() * 0.45;
        const c = CLOTHES[Math.floor(rnd() * CLOTHES.length)];
        B.box("paint", px, y - h / 2 - 0.02, zf + dir * (z + w / 2), 0.015, h, w, c);
        z += w + 0.05;
      }
    }
  }

  /** Everything above the void deck (the modules are in hdb-faces.js). */
  function faces(B, f, ctx, rnd) {
    const b = f.b;
    const box = { x0: b.x0, z0: Math.min(f.zw, f.zb), x1: b.x1, z1: Math.max(f.zw, f.zb) };
    const skins = P.Facade.skins();
    const back = P.Facade.wall(skins, box, f.s > 0 ? 2 : 0);
    for (let i = 0; i < b.floors; i += 1) {
      const y = VOID_H + i * FLOOR_H;
      corridorFloor(B, f, y, rnd, i);
      P.HdbFaces.windows(B, f, y, i, back, rnd);
      washing(B, f, y, rnd);
    }
    P.Facade.commit(B, skins, [0xffffff], box);
    P.HdbFaces.gables(B, f, ctx);
    P.HdbFaces.core(B, f, ctx);
    P.HdbFaces.roof(B, f);
  }

  /** Build one block; returns its lift-door spot (the "home door" for block A). */
  function block(B, spec, ctx) {
    const f = frame(spec);
    f.win = ctx.win;
    const rnd = P.rng(spec.num * 7);
    voidDeck(B, f, ctx.colliders, ctx);
    const lift = liftCore(B, f, ctx.colliders, ctx);
    B.aabb(
      "plaster",
      spec.x0,
      VOID_H,
      Math.min(f.zw, f.zb),
      spec.x1,
      f.top,
      Math.max(f.zw, f.zb),
      spec.wall,
    );
    faces(B, f, ctx, rnd);
    const zt = (spec.z0 + spec.z1) / 2;
    const stones = [
      { x: bayX(f, 1), z: zt, stone: true },
      { x: bayX(f, f.bays - 2), z: zt, stone: true },
    ].slice(spec.shops ? 1 : 0);
    ctx.tables.push(...stones);
    if (P.HdbDeck) P.HdbDeck.dress(B, f, ctx, stones);
    if (spec.shops) P.BlockShops.build(B, ctx, spec);
    return { lift, frame: f };
  }

  P.HDB = { block, VOID_H, FLOOR_H, BAY };
})((window.KQ = window.KQ || {}));
