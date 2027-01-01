/* Kampung Quest — the water park of Downtown East (KQ.WorldParts.PasirWater), PLAY-036: the tower with the big raft
   slide and the four racing lanes, their landing pools, the splash garden with its tipping bucket and water mushrooms.
   The slides are rides of a playground (playground.js), so game/play-ride.js runs them: up the stairs of the tower,
   down on a swim ring or a mat. Models: pasir_set.py, whose RAFT_PATH and racer_z give the lines below. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const put = (...a) => P.Env.put(...a);
  const pt = (x, y, z) => ({ x, y, z });
  const TOWER = { x: 688, z: -164 };
  const START = { x: 2.3, z: 1.1 }; // where the slides leave the tower's deck, each on its side

  /** The raft slide's line from its start [x, height, z] (pasir_set.py RAFT_PATH, every fourth point and the bends). */
  const RAFT = [
    [0, 8.4, 0], [2.44, 8.21, 0], [4.87, 7.87, 0.04], [7.28, 7.35, 0.38], [9.55, 6.63, 1.25], [10.54, 6.2, 1.94],
    [11.15, 5.72, 2.98], [11.3, 5.21, 4.19], [10.92, 4.68, 5.32], [10, 4.14, 6.12], [8.95, 3.61, 6.72], [7.77, 3.11, 7.05],
    [6.61, 2.63, 7.38], [5.8, 2.21, 8.26], [6.04, 1.83, 9.36], [7.12, 1.5, 9.9], [8.31, 1.23, 10.12], [10.73, 0.82, 9.86],
    [13.16, 0.53, 9.78], [15.6, 0.5, 9.8], [16.6, 0.34, 9.8], [19.4, 0.3, 9.8],
  ]; // prettier-ignore
  /** The racing lanes' heights at every 1/16 of their 12 m. */
  const RACE = [8.6, 8.57, 8.43, 8.17, 7.71, 7.01, 6.12, 5.07, 3.97, 2.92, 2.02, 1.32, 0.84, 0.57, 0.44, 0.4, 0.4]; // prettier-ignore

  /** Up the four flights of the tower, from the foot of the stairs to the deck. */
  const STAIRS = [
    pt(-2.7, 0, -0.64), pt(-1.5, 0.1, -0.64), pt(1.5, 2.1, -0.64), pt(1.9, 2.1, -0.7), pt(1.9, 2.1, -1.65), pt(1.5, 2.2, -1.68),
    pt(-1.5, 4.2, -1.68), pt(-1.9, 4.2, -1.6), pt(-1.9, 4.2, -0.7), pt(-1.5, 4.3, -0.64), pt(1.5, 6.3, -0.64), pt(1.9, 6.3, -0.7),
    pt(1.9, 6.3, -1.65), pt(1.5, 6.4, -1.68), pt(-1.5, 8.4, -1.68), pt(-1.9, 8.4, -1.5),
  ]; // prettier-ignore

  const LANE = 0.31; // the hero's racing lane, from the middle of the four
  const RIDES = [
    {
      id: "raft",
      kind: "slide",
      climb: "walk",
      prop: "pr_tube",
      upTime: 8,
      downTime: 8.5,
      splash: true,
      line: "Round the big bend and into the pool!",
      use: pt(-2.8, 0, -0.64),
      up: STAIRS,
      over: [pt(-1.9, 8.4, -1.5), pt(-1.8, 8.4, 1), pt(1.5, 8.4, START.z)],
      down: RAFT.map(([x, y, z]) => pt(START.x + x, y + 0.1, START.z + z)),
      off: pt(21.6, 0, 16.7),
    },
    {
      id: "racer",
      kind: "slide",
      climb: "walk",
      prop: "pr_mat",
      upTime: 8,
      downTime: 4.2,
      splash: true,
      line: "Ready, steady, go!",
      use: pt(-2.8, 0, -1.7),
      up: STAIRS,
      over: [pt(-1.9, 8.4, -1.5), pt(-1.7, 8.4, 0.4), pt(-1.8, 8.45, START.z + LANE)],
      down: RACE.map((y, i) => pt(-START.x - (12 * i) / 16, y + 0.06, START.z + LANE)).concat([
        pt(-16, 0.32, START.z + LANE),
        pt(-18.6, 0.3, START.z + LANE),
      ]),
      off: pt(-18.5, 0, 5.4),
    },
  ];

  P.Playground.PLACES.waterpark = {
    y: 0,
    poi: "water_park",
    items: [
      { id: "tower", model: "pr_slide_tower", boxes: [[-2.3, -2.3, 2.3, 2.3]], rot: 0, ...TOWER, rides: RIDES }, // prettier-ignore
      { id: "duck", x: 668.4, z: -149.4, rot: 0.5 },
      { id: "boat", x: 680, z: -150, rot: -0.4 },
    ],
  };

  /** A raised pool in a tiled rim, solid for walkers. R = { x0, x1, z0, z1 }. */
  function pool(B, ctx, R) {
    const w = 0.32;
    const rim = (x0, z0, x1, z1) => {
      B.aabb("tiles", x0, 0, z0, x1, 0.4, z1, 0x3fa9c0);
      B.aabb("paving", x0 - 0.03, 0.4, z0 - 0.03, x1 + 0.03, 0.45, z1 + 0.03, 0xffffff);
    };
    rim(R.x0, R.z0, R.x1, R.z0 + w);
    rim(R.x0, R.z1 - w, R.x1, R.z1);
    rim(R.x0, R.z0 + w, R.x0 + w, R.z1 - w);
    rim(R.x1 - w, R.z0 + w, R.x1, R.z1 - w);
    B.aabb("tiles", R.x0 + w, 0, R.z0 + w, R.x1 - w, 0.3, R.z1 - w, 0x59c8e0);
    for (let x = R.x0 + 1.4; x < R.x1 - 1; x += 2.2)
      B.aabb("marking", x, 0.3, R.z0 + 0.8, x + 0.9, 0.303, R.z0 + 0.86, 0xe6fbff); // light on the water
    K().col(ctx, R.x0, R.x1, R.z0, R.z1, "pool");
  }

  /** The splash garden: wet tiles, the bucket, the mushrooms. */
  function splash(B, ctx) {
    B.aabb("rubber", 664, 0, -158, 684, 0.05, -147, 0x4fb3c8);
    [
      [668, -154.6, 2.4, 0xf2b431],
      [676, -152, 2.8, 0xe8554a],
      [680, -155.6, 1.8, 0x8fc04a],
      [672, -149.6, 1.7, 0xf6fbfa],
    ].forEach(([x, z, r, tint]) => B.cyl("rubber", x, 0.03, z, r, 0.06, 24, tint));
    put(B, "pr_splash_bucket", 676, 0.05, -152.4, 0);
    [-1.25, 1.25].forEach((d) => K().col(ctx, 676 + d - 0.2, 676 + d + 0.2, -153.4, -151.4, "post")); // prettier-ignore
    [
      [668, -154.6, 1, 0.9],
      [680.4, -155.6, 0.8, 0.72],
      [672, -156.6, 0.7, 1.08], // this one's water falls in strands, wider than its cap
    ].forEach(([x, z, s, r]) => {
      put(B, "pr_mushroom", x, 0.05, z, 0, { s });
      K().col(ctx, x - r, x + r, z - r, z + r, "post");
    });
  }

  /** The four wooden seats of an umbrella table, turned with it. */
  function tableSeats(ctx, x, z, rot) {
    for (let k = 0; k < 4; k += 1) {
      const a = rot + (k * Math.PI) / 2;
      const [sx, sz] = [x + Math.sin(a) * 0.97, z + Math.cos(a) * 0.97];
      K().col(ctx, sx - 0.19, sx + 0.19, sz - 0.19, sz + 0.19, "stool");
    }
  }

  /** Rings and rafts to take up, sunshades, palms. */
  function things(B, ctx) {
    [0, 1, 2, 3].forEach((i) => put(B, "pr_tube", 683.6, i * 0.255, -168.6, i));
    [0, 1, 2].forEach((i) => put(B, "pr_raft", 681.4, i * 0.42, -169, i * 0.4));
    [0, 1, 2, 3].forEach((i) => put(B, "pr_mat", 685.6, i * 0.05, -170, 0));
    K().col(ctx, 680.6, 686.4, -170.4, -168, "rings");
    [694, 700, 706, 712].forEach((x, i) => {
      put(B, "umbrella_table", x, 0, -168.2, i, { c: { a: [0xe8554a, 0xf2b431, 0x2f9fb5, 0x8fc04a][i] } }); // prettier-ignore
      K().col(ctx, x - 0.6, x + 0.6, -168.8, -167.6, "table");
      tableSeats(ctx, x, -168.2, i);
    });
    [
      [663.6, -170.4],
      [676, -170.6],
      [697, -170.8],
      [709, -170.8],
      [716.6, -165],
    ].forEach(([x, z], i) => {
      put(B, "pr_palm", x, 0, z, i * 1.7, { s: 0.9 });
      K().col(ctx, x - 0.25, x + 0.25, z - 0.25, z + 0.25, "plant");
    });
  }

  /** The slides' solid parts: their posts and what hangs too low to walk under. */
  function solids(ctx) {
    const c = (x0, x1, z0, z1) => K().col(ctx, x0, x1, z0, z1, "slide");
    c(692.8, 706, -155.4, -151.6); // the last run of the raft slide
    c(697.7, 702.4, -163.6, -155.4); // its bend
    c(692.6, 694, -163.6, -162.2);
    c(673.2, 683.6, -164.3, -161.5); // the racing lanes
  }

  /** The fence round it, open at its two gates. */
  function fence(B, ctx, W) {
    const rail = (o) => P.PasirShore.rail(B, ctx, o);
    const tint = 0x2f9fb5;
    rail({ axis: "x", at: W.z1, a: W.x0, b: 687, tint });
    rail({ axis: "x", at: W.z1, a: 693, b: W.x1, tint });
    rail({ axis: "x", at: W.z0, a: W.x0, b: 687, tint });
    rail({ axis: "x", at: W.z0, a: 693, b: W.x1, tint });
    rail({ axis: "z", at: W.x0, a: W.z0, b: W.z1, tint });
    rail({ axis: "z", at: W.x1, a: W.z0, b: W.z1, tint });
    [687, 693].forEach((x) => {
      B.cyl("paint", x, 1.7, W.z1, 0.14, 3.4, 10, 0xf2b431);
      K().col(ctx, x - 0.18, x + 0.18, W.z1 - 0.18, W.z1 + 0.18, "post");
    });
    K().sign(B, ctx, { x: 690, y: 3.1, z: W.z1 + 0.08, w: 6.1, h: 0.9, text: "WATER PARK", sub: "Splash · Slide · Laugh", bg: "#1f8fa8" }); // prettier-ignore
    B.box("paint", 690, 3.1, W.z1, 6.3, 1.05, 0.1, 0xf2b431);
  }

  /** Build the water park. */
  function build(B, ctx) {
    const W = ctx.L.pasir.water;
    B.aabb("paving", W.x0 - 0.5, 0, W.z0 - 6, W.x1 + 0.5, 0.03, W.z1 + 5, 0xf2e8d2);
    ctx.plays.push(P.Playground.build(B, ctx, "waterpark"));
    put(B, "pr_raft_slide", TOWER.x + START.x, 0, TOWER.z + START.z, 0);
    put(B, "pr_racer", TOWER.x - START.x, 0, TOWER.z + START.z, 0);
    pool(B, ctx, { x0: 706.1, x1: 716.4, z0: -157.6, z1: -148.6 });
    pool(B, ctx, { x0: 664.2, x1: 673.2, z0: -166, z1: -159.6 });
    splash(B, ctx);
    things(B, ctx);
    solids(ctx);
    fence(B, ctx, W);
  }

  P.PasirWater = { build, pool, TOWER, tableSeats };
})((window.KQ = window.KQ || {}));
