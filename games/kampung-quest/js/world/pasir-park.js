/* Kampung Quest — Pasir Ris Park (KQ.WorldParts.PasirPark), PLAY-036: the playground, the pole maze, the kitchen garden,
   the lily pond, the mangrove boardwalk, the bird tower, the pony paddock and the trees, all between the beach and
   Drive 3 and west of the canal, as on the real map. Models: pasir_set.py. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const put = (...a) => P.Env.put(...a);
  const PI = Math.PI;
  const pt = (x, y, z) => ({ x, y, z });
  const PLAY_Y = 0.12;
  const BIRD = { x: 596, z: -158 };

  P.Playground.PLACES.pasirpark = {
    y: PLAY_Y,
    poi: "pasir_playground",
    items: [
      { id: "slide", tower: 1, x: 587.5, z: -221, rot: 0 },
      { id: "swing", x: 578, z: -211.5, rot: 0 },
      { id: "wheel", x: 577.5, z: -219.5, rot: 0 },
      { id: "seesaw", x: 577.6, z: -226.6, rot: 0 },
      { id: "dome", x: 597.4, z: -225.4, rot: 0 },
      { id: "duck", x: 584.6, z: -211.6, rot: 0.5 },
      { id: "boat", x: 588.4, z: -212, rot: -0.4 },
    ],
  };

  /** Up the three stairs of the bird tower to the lookout, and round its middle deck. */
  const BIRD_UP = [
    pt(-2.7, 0, -1.76), pt(-1.8, 0.15, -1.76), pt(1.8, 3.2, -1.76), pt(2.1, 3.2, -1.6), pt(2.1, 3.2, 1.6), pt(1.8, 3.35, 1.76),
    pt(-1.8, 6.4, 1.76), pt(-2.1, 6.4, 1.6), pt(-2.1, 6.4, -1.6), pt(-1.5, 6.6, -1.76), pt(1.5, 9, -1.76), pt(2, 9, -1.5),
    pt(2, 9, 0.6), pt(0, 9, 1.7),
  ]; // prettier-ignore
  P.Playground.PLACES.birdtower = {
    y: 0,
    poi: "bird_tower",
    items: [
      {
        ...{ id: "birds", model: "pr_bird_tower", boxes: [[-2.75, -2.75, 2.75, 2.75]], rot: 0 },
        ...BIRD,
        rides: [{ id: "birds", kind: "climb", climb: "walk", upTime: 9, look: "birds", use: pt(-3.3, 0, -1.76), up: BIRD_UP }],
      },
    ],
  }; // prettier-ignore

  /** The playground: a big round of coloured rubber, the play hut, seats for the parents. */
  function playground(B, ctx, R) {
    B.aabb("paving", R.x0 - 0.15, 0, R.z0 - 0.15, R.x1 + 0.15, PLAY_Y - 0.01, R.z1 + 0.15, 0xffffff); // prettier-ignore
    B.aabb("rubber", R.x0, 0, R.z0, R.x1, PLAY_Y, R.z1, 0xe0b27a);
    B.floors.push({ minX: R.x0, maxX: R.x1, minZ: R.z0, maxZ: R.z1, y: PLAY_Y });
    [
      [587.5, -219, 6.2, 0x4fa9a0],
      [577.8, -222, 3.9, 0xd98a5a],
      [596.8, -225, 3.6, 0x6f9fd0],
      [578, -211.5, 3.6, 0x8fc04a],
    ].forEach(([x, z, r, c], i) => B.cyl("rubber", x, PLAY_Y - 0.005 + i * 0.001, z, r, 0.02, 28, c)); // prettier-ignore
    ctx.plays.push(P.Playground.build(B, ctx, "pasirpark"));
    put(B, "pr_play_pavilion", 596.4, PLAY_Y, -211.6, 0);
    K().col(ctx, 594, 598.8, -213.5, -208, "playground");
    K().sign(B, ctx, { x: 587, y: 1.5, z: R.z1 + 0.9, w: 3.8, h: 0.7, text: "PASIR RIS PARK", sub: "Playground", bg: "#2f6b3f", posts: true }); // prettier-ignore
    K().col(ctx, 585, 589, R.z1 + 0.75, R.z1 + 1, "sign");
    [[574.5, 0], [581, 0], [593, 0]].forEach(([x, r]) => K().bench(B, ctx, x, R.z1 + 2.2, r + PI)); // prettier-ignore
  }

  /** The kitchen garden: raised beds in two rows, a scarecrow of flower pots is left out on purpose (no figures). */
  function kitchen(B, ctx, R) {
    B.aabb("soil", R.x0, 0, R.z0, R.x1, 0.02, R.z1, 0xc9ac80);
    for (let z = R.z0 + 3; z < R.z1 - 2; z += 3.7)
      [R.x0 + 3, R.x1 - 3].forEach((x) => {
        put(B, "pr_kitchen_bed", x, 0.02, z, 0);
        K().col(ctx, x - 1.25, x + 1.25, z - 0.65, z + 0.65, "planter");
      });
    P.Env.board(B, { x: R.x0 + 6, y: 1.4, z: R.z1 + 0.1, w: 2.6, h: 0.56, rot: 0, text: "KITCHEN GARDEN", sub: "Chilli · Kangkong · Pandan", bg: "#5a7a34" }); // prettier-ignore
    [-1.1, 1.1].forEach((d) => B.aabb("wood", R.x0 + 6 + d - 0.05, 0, R.z1, R.x0 + 6 + d + 0.05, 1.7, R.z1 + 0.09, 0x8a5a34)); // prettier-ignore
    K().col(ctx, R.x0 + 4.7, R.x0 + 7.3, R.z1 - 0.1, R.z1 + 0.2, "sign");
  }

  /* ------------------------------------------------------------------------------------- the maze */
  const CELL = 3;
  const [COLS, ROWS] = [5, 7];

  /** A maze that always has one way: { open: Set of "c,r,E|S" } from a fixed seed (a walk that backs out of dead ends). */
  function carve() {
    let seed = 20;
    const rnd = (n) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * n);
    };
    const open = new Set();
    const seen = new Set(["2,6"]);
    const stack = [[2, 6]];
    while (stack.length) {
      const [c, r] = stack[stack.length - 1];
      const next = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(
        ([a, b]) => a >= 0 && b >= 0 && a < COLS && b < ROWS && !seen.has(a + "," + b),
      ); // prettier-ignore
      if (next.length) {
        const [a, b] = next[rnd(next.length)];
        open.add(a !== c ? Math.min(a, c) + "," + r + ",E" : c + "," + Math.min(b, r) + ",S");
        seen.add(a + "," + b);
        stack.push([a, b]);
      } else stack.pop();
    }
    return open;
  }

  /** The pole maze: entrance in the middle of its south side, the flag in the middle of the north row. */
  function maze(B, ctx, R) {
    const x0 = (R.x0 + R.x1) / 2 - (COLS * CELL) / 2;
    const z0 = (R.z0 + R.z1) / 2 - (ROWS * CELL) / 2;
    const open = carve();
    B.aabb("soil", R.x0, 0, R.z0, R.x1, 0.02, R.z1, 0xd8bd92);
    const wall = (x, z, along) => {
      put(B, "pr_maze_poles", x, 0.02, z, along ? 0 : PI / 2);
      const [hx, hz] = along ? [CELL / 2, 0.14] : [0.14, CELL / 2];
      K().col(ctx, x - hx, x + hx, z - hz, z + hz, "maze");
    };
    for (let r = -1; r < ROWS; r += 1)
      for (let c = 0; c < COLS; c += 1)
        if (!open.has(c + "," + r + ",S") && !(r === ROWS - 1 && c === 2))
          wall(x0 + (c + 0.5) * CELL, z0 + (r + 1) * CELL, true);
    for (let r = 0; r < ROWS; r += 1)
      for (let c = -1; c < COLS; c += 1)
        if (!open.has(c + "," + r + ",E")) wall(x0 + (c + 1) * CELL, z0 + (r + 0.5) * CELL, false);
    const flag = { x: x0 + 2.5 * CELL, z: z0 + 0.5 * CELL };
    B.cyl("paint", flag.x, 1.5, flag.z - 0.8, 0.05, 3, 8, 0xf6f3ec);
    K().col(ctx, flag.x - 0.06, flag.x + 0.06, flag.z - 0.86, flag.z - 0.74, "post");
    B.box("paint", flag.x + 0.5, 2.65, flag.z - 0.8, 0.95, 0.6, 0.03, 0xe8432f);
    ctx.pasirMaze = { flag, open: { x: x0 + 2.5 * CELL, z: z0 + ROWS * CELL } };
    K().sign(B, ctx, { x: x0 + 1.4, y: 1.5, z: R.z1 + 0.6, w: 2.8, h: 0.66, text: "THE MAZE", sub: "Find the red flag", bg: "#8a5a34", posts: true }); // prettier-ignore
    K().col(ctx, x0 - 0.1, x0 + 2.9, R.z1 + 0.45, R.z1 + 0.7, "sign");
  }

  /* ------------------------------------------------------------------------------------- the water side */

  /** The lily pond. */
  function lily(B, ctx, R) {
    const [x, z] = [(R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2];
    P.Pasir.pondAt(B, ctx, { x, z, a: 11.6, b: 9.4 });
    [
      [x - 5.6, z - 2.2, 0.4],
      [x + 5, z + 2.4, 2.1],
    ].forEach(([px, pz, rot]) => put(B, "lotus_pond", px, 0.02, pz, rot, { s: 0.72 }));
    K().bench(B, ctx, x, R.z1 + 1.6, PI);
  }

  const WALK = { z: -150, x0: 604, x1: 632 }; // the boardwalk; its platform is beyond x1

  /** The boardwalk: the ramp up, the spans, the platform; rails solid on both sides. */
  function boardwalk(B, ctx) {
    const { z, x0, x1 } = WALK;
    put(B, "pr_boardwalk_ramp", x0 + 2, 0, z, 0);
    for (let x = x0 + 6; x < x1; x += 4) put(B, "pr_boardwalk", x, 0, z, 0);
    put(B, "pr_boardwalk_end", x1 + 2, 0, z, 0);
    for (let i = 0; i < 12; i += 1)
      B.floors.push({ minX: x0 + i / 3, maxX: x0 + (i + 1) / 3, minZ: z - 1, maxZ: z + 1, y: (0.9 * (i + 1)) / 12 }); // prettier-ignore
    B.floors.push({ minX: x0 + 4, maxX: x1 + 0.1, minZ: z - 1, maxZ: z + 1, y: 0.9 });
    B.floors.push({ minX: x1, maxX: x1 + 4, minZ: z - 2, maxZ: z + 2, y: 0.9 });
    const c = (a, b, p, q) => K().col(ctx, a, b, p, q, "rail");
    [-1, 1].forEach((s) => {
      c(x0 - 0.1, x1, z + s * 1.02 - 0.09, z + s * 1.02 + 0.09);
      c(x1, x1 + 4, z + s * 1.94 - 0.09, z + s * 1.94 + 0.09);
      c(x1, x1 + 0.12, z + Math.min(s * 1.06, s * 1.9), z + Math.max(s * 1.06, s * 1.9));
    });
    c(x1 + 3.85, x1 + 4.05, z - 2, z + 2);
    P.Env.board(B, { x: x0 - 1.6, y: 1.45, z: z - 2.2, w: 2.4, h: 0.6, rot: -PI / 2, text: "MANGROVE WALK", sub: "Quiet, please", bg: "#3f5a34" }); // prettier-ignore
    B.aabb("wood", x0 - 1.58, 0, z - 3.3, x0 - 1.5, 1.8, z - 1.1, 0x74522f);
    c(x0 - 1.8, x0 - 1.4, z - 3.4, z - 1);
  }

  /** The mangroves: mud and standing water one stays out of, the trees on their stilts on both sides of the walk. */
  function mangrove(B, ctx, R) {
    const x0 = WALK.x0 + 3;
    B.aabb("soil", x0, 0, R.z0, R.x1, 0.02, R.z1, 0x8d8468);
    [
      [613, -139, 5, 3.4], [627, -133, 7, 4], [618, -166, 7, 4.6], [631, -160, 5, 4], [612, -177, 4, 3], [630, -176, 6, 3.6],
      [622, -150, 9, 3.6], [614, -128, 4.4, 2.6],
    ].forEach(([x, z, a, b], i) => {
      const s = new THREE.Shape();
      s.absellipse(0, 0, a, b, 0, PI * 2);
      B.geo("dark", new THREE.ShapeGeometry(s, 20), P.compose(x, 0.03 + i * 0.001, z, [-PI / 2, 0, 0], 1, 1, 1), 0x5f8f8a); // prettier-ignore
    }); // prettier-ignore
    const spots = [];
    for (let i = 0; i < 40; i += 1) {
      const x = x0 + 1.6 + ((i * 7.3) % (R.x1 - x0 - 3.2));
      const z = R.z0 + 2 + ((i * 11.9) % (R.z1 - R.z0 - 4));
      const near = Math.abs(z - WALK.z) < 3.1 || spots.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.4); // prettier-ignore
      if (!near) spots.push([x, z]);
    }
    spots.forEach(([x, z], i) =>
      put(B, i % 3 ? "pr_mangrove_a" : "pr_mangrove_b", x, 0.02, z, i * 1.3, { s: 0.85 + (i % 4) * 0.07 }),
    ); // prettier-ignore
    K().col(ctx, x0, R.x1, R.z0, WALK.z - 2.1, "mangrove");
    K().col(ctx, x0, R.x1, WALK.z + 2.1, R.z1, "mangrove");
    K().col(ctx, WALK.x1 + 4.05, R.x1, WALK.z - 2.1, WALK.z + 2.1, "mangrove");
  }

  /** Trees of the park: [x, z, scale]. */
  const TREES = [
    [488, -118, 1.1], [500, -130, 1], [512, -120, 1.05], [528, -132, 1.1], [546, -122, 1], [574, -122, 1.1], [590, -130, 1],
    [492, -150, 1], [508, -160, 1.1], [526, -154, 0.95], [544, -164, 1.05], [552, -142, 1], [574, -140, 1.1], [578, -160, 0.95],
    [494, -182, 1.05], [510, -196, 1], [496, -212, 1.1], [512, -226, 1], [534, -228, 1.05], [550, -222, 1], [566, -214, 0.95],
    [568, -166, 1], [604, -196.4, 0.9], [642, -206, 1], [643, -226, 1.05], [620, -193, 0.95], [566, -234, 1], [664, -214, 1.1],
    [680, -222, 1], [698, -212, 1.05], [712, -226, 1], [738, -122, 1.1], [756, -130, 1], [776, -120, 1.05], [800, -128, 1.1],
    [824, -120, 1], [846, -130, 1.05], [872, -124, 1], [740, -160, 1], [764, -156, 1.1], [790, -166, 1], [816, -156, 1.05],
    [842, -168, 1], [870, -158, 1.1], [738, -196, 1.05], [760, -206, 1], [784, -198, 1.1], [812, -210, 1], [838, -200, 1.05],
    [866, -212, 1], [748, -230, 1], [776, -234, 0.95], [804, -232, 1], [834, -234, 1.05], [862, -232, 1],
  ]; // prettier-ignore

  /** Seats along the beach path and lamps at the paths' crossings. */
  function furniture(B, ctx) {
    [500, 530, 575, 606, 672, 705, 745, 790, 840].forEach((x) => K().bench(B, ctx, x, -249, PI));
    [[562.4, -243.6], [562.4, -198], [562.4, -147.6], [656.8, -243.6], [656.8, -202], [656.8, -142], [727.4, -243.6], [727.4, -190]].forEach(([x, z]) => P.Gelam.lampPost(B, ctx, x, z)); // prettier-ignore
    put(B, "pr_bike_stand", 565.6, 0, -196, PI);
    K().col(ctx, 564.1, 567.1, -196.6, -195.4, "bikes");
    [
      [556, -238],
      [648.4, -190],
      [664, -236],
      [732, -212],
    ].forEach(([x, z], i) => {
      put(B, "heliconia", x, 0, z, i);
      K().col(ctx, x - 0.9, x + 0.9, z - 0.9, z + 0.9, "plant");
    });
  }

  /** Build the park. */
  function build(B, ctx) {
    const S = ctx.L.pasir;
    playground(B, ctx, S.playground);
    kitchen(B, ctx, S.kitchen);
    maze(B, ctx, S.maze);
    lily(B, ctx, S.lily);
    mangrove(B, ctx, S.mangrove);
    boardwalk(B, ctx);
    ctx.plays.push(P.Playground.build(B, ctx, "birdtower"));
    P.Stables.pasir.build(B, ctx);
    furniture(B, ctx);
    TREES.forEach(([x, z, s]) => K().tree(x, z, s, "rain"));
  }

  P.PasirPark = { build, WALK, BIRD };
})((window.KQ = window.KQ || {}));
