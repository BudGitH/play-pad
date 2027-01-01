/* Kampung Quest — Downtown East (KQ.WorldParts.PasirEast), PLAY-036: the open hall behind its big gate with the food
   court on the west side, the bowling lanes and the arcade on the east side, and north of the water park
   (pasir-water.js) the resort with its holiday houses round a pool. Models: pasir_set.py. The games are run by
   game/bowling.js and game/arcade.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const put = (...a) => P.Env.put(...a);
  const PI = Math.PI;
  const FLOOR = 0.115;
  const TOP = 6.4; // the ceiling
  const HUES = [0xf2b431, 0xe8554a, 0x2f9fb5, 0x8fc04a, 0xd9669a, 0x7a5fc0];

  /** The bowling lanes: the middle of each (12 m long, the bowler at the south end), lane 2 is the hero's. */
  const LANES = [702, 703.6, 705.2, 706.8].map((x) => ({ x, z: -131.2 }));
  /** The arcade machines: [model, x, z, rot]; [0] hoops, [1] dance floor, then the claw machines. */
  const ARCADE = [
    ["pr_arcade_a", 713.6, -124.2, -PI / 2],
    ["pr_arcade_b", 713.6, -128.4, -PI / 2],
    ["pr_arcade_c", 714.6, -132.2, -PI / 2],
    ["pr_arcade_c", 714.6, -133.8, -PI / 2],
    ["pr_arcade_a", 713.6, -136.4, -PI / 2],
  ];

  /** The floor, the ceiling with its coloured fins, and the columns. */
  function hall(B, ctx, E) {
    const z1 = E.z1 - 6; // the gate stands before it
    B.aabb("terrazzo", E.x0, 0, E.z0, E.x1, FLOOR, z1, 0xf2ece0);
    B.aabb("paving", E.x0, 0, z1, E.x1, FLOOR, -112.3, 0xe9dcc6);
    B.floors.push({ minX: E.x0, maxX: E.x1, minZ: E.z0, maxZ: -112.3, y: FLOOR });
    B.aabb("tiles", 687.4, FLOOR, E.z0, 692.6, FLOOR + 0.004, z1, 0xf2c56a);
    B.aabb("paint", E.x0 - 0.8, TOP, E.z0 - 0.4, E.x1 + 0.8, TOP + 0.4, z1 + 1.2, 0xfbf7ee);
    for (let x = E.x0 + 2, i = 0; x < E.x1; x += 4, i += 1) {
      B.aabb("paint", x - 0.09, TOP - 0.5, E.z0 + 0.4, x + 0.09, TOP, z1 + 0.6, HUES[i % 6]);
      if (i % 2) K().lampStrip(B, ctx, x + 2, TOP - 0.05, -130, 0.2, 9, 1.2);
    }
    for (let x = E.x0 + 0.5, i = 0; x < E.x1; x += 9.2, i += 1)
      [E.z0 + 0.5, z1 - 0.4].forEach((z) => {
        if (Math.abs(x - 690) < 3 && z > -130) return;
        B.cyl("paint", x, TOP / 2, z, 0.22, TOP, 12, 0xfbf7ee);
        B.cyl("paint", x, 0.7, z, 0.24, 1.4, 12, HUES[(i + 2) % 6]);
        K().col(ctx, x - 0.25, x + 0.25, z - 0.25, z + 0.25, "column");
      });
  }

  /** The back wall (open in the middle: the way to the water park) and the coloured panels on it. */
  function walls(B, ctx, E) {
    [
      [E.x0, 686.6],
      [693.4, E.x1],
    ].forEach(([a, b], j) => {
      K().wall(B, ctx, { axis: "x", at: E.z0 + 0.1, a, b, t: 0.2, h: TOP, mat: "plaster", color: 0xf6efe2 }); // prettier-ignore
      for (let x = a + 0.8, i = j; x + 2 < b; x += 2.6, i += 1)
        B.aabb("paint", x, 3.2, E.z0 + 0.2, x + 2, 5.6 - (i % 3) * 0.5, E.z0 + 0.26, HUES[i % 6]);
    });
    K().wall(B, ctx, { axis: "z", at: E.x1 - 0.1, a: E.z0, b: E.z1 - 6, t: 0.2, h: TOP, mat: "plaster", color: 0xf6efe2 }); // prettier-ignore
    K().sign(B, ctx, { x: 690, y: 4.6, z: E.z0 + 0.32, w: 5.8, h: 0.9, text: "WATER PARK", sub: "This way", bg: "#1f8fa8" }); // prettier-ignore
    B.aabb("paint", 686.6, 3.9, E.z0, 693.4, TOP, E.z0 + 0.2, 0xf6efe2);
    K().sign(B, ctx, { x: 690, y: 4.6, z: E.z0 - 0.1, w: 5.8, h: 0.9, rot: PI, text: "FOOD · BOWLING · ARCADE", bg: "#c8553a" }); // prettier-ignore
  }

  /** The gate with its name, and the forecourt's trees and seats. */
  function front(B, ctx, E) {
    put(B, "pr_east_gate", E.gate, 0, -117.5, 0);
    [-8.4, -3.2, 3.2, 8.4].forEach((d) =>
      K().col(ctx, E.gate + d - 0.5, E.gate + d + 0.5, -119.9, -115.1, "gate"),
    );
    K().sign(B, ctx, { x: E.gate, y: 4.775, z: -115.1, w: 8.4, h: 1.05, text: "DOWNTOWN EAST", bg: "#e8554a" }); // prettier-ignore
    [668, 676, 706, 712].forEach((x, i) => {
      K().planter(B, ctx, x - 2, -114.6, x + 2, -113.2, [0xe24f7a, 0xf2c230][i % 2]);
      K().bench(B, ctx, x, -116, PI);
    });
  }

  /** Bowling: the lanes with their pins, balls, the low wall round them, the board. */
  function bowling(B, ctx) {
    LANES.forEach(({ x, z }, i) => {
      put(B, "pr_bowling_lane", x, FLOOR, z, 0);
      if (i !== 1) pins(x, z).forEach(([px, pz]) => put(B, "pr_pin", px, FLOOR + 0.119, pz, 0));
    });
    [700.4, 708.4].forEach((x) => {
      put(B, "pr_ball_rack", x, FLOOR, -124.4, 0);
      K().col(ctx, x - 0.6, x + 0.6, -124.65, -124.15, "rack");
    });
    put(B, "pr_ball", 700.4, FLOOR, -125.4, 0, { c: { ball: 0x4aa85a } });
    const [a, b] = [LANES[0].x - 0.8, LANES[3].x + 0.8];
    K().col(ctx, a, b, -137.2, -127, "lane");
    B.aabb("paint", a - 0.12, 0, -137.2, a, 0.9, -127, 0x2f3a55);
    B.aabb("paint", b, 0, -137.2, b + 0.12, 0.9, -127, 0x2f3a55);
    K().sign(B, ctx, { x: (a + b) / 2, y: 2.1, z: -137.1, w: 6.2, h: 1.3, text: "BOWLING", sub: "Ten pins, big smiles", bg: "#2f3a55", fg: "#ffd36a", posts: true }); // prettier-ignore
  }

  /** Where the ten pins of a lane at (x, z) stand: [x, z]. */
  function pins(x, z) {
    const out = [];
    for (let row = 0; row < 4; row += 1)
      for (let i = 0; i <= row; i += 1) out.push([x + (i - row / 2) * 0.3, z - 4.45 - row * 0.262]);
    return out;
  }

  /** The arcade along the east wall. */
  function arcade(B, ctx) {
    ARCADE.forEach(([name, x, z, rot]) => {
      put(B, name, x, FLOOR, z, rot);
      const [hx, hz] = { pr_arcade_a: [1.2, 0.56], pr_arcade_b: [0.3, 0.86], pr_arcade_c: [0.5, 0.56] }[name]; // prettier-ignore
      const cx = name === "pr_arcade_b" ? x + 0.88 : x; // one stands on the dance floor
      K().col(ctx, cx - hx, cx + hx, z - hz, z + hz, "arcade");
    });
    K().sign(B, ctx, { x: 715.75, y: 4, z: -130.4, w: 6, h: 1, rot: -PI / 2, text: "ARCADE", sub: "Hoops · Dance · Claw", bg: "#7a3f9e" }); // prettier-ignore
  }

  /* ------------------------------------------------------------------------------------- the resort */

  /** One holiday house, two floors, its door towards the pool (s = 1: south, -1: north). */
  function chalet(B, ctx, x, z, s, hue) {
    const face = z + s * 3.2;
    const at = (d0, d1) => [Math.min(face + s * d0, face + s * d1), Math.max(face + s * d0, face + s * d1)]; // prettier-ignore
    const box = (key, x0, x1, y0, y1, d0, d1, tint) => {
      const [a, b] = at(d0, d1);
      B.aabb(key, x + x0, y0, a, x + x1, y1, b, tint);
    };
    B.aabb("plaster", x - 4.4, 0, z - 3.2, x + 4.4, 5.6, z + 3.2, 0xfaf5ea);
    box("paint", -4.4, -2.2, 0.4, 5.6, 0, 0.06, hue);
    box("wood", -0.6, 0.6, 0.12, 2.3, 0, 0.07, 0x8a5a34);
    [1, -2].forEach((w) => box("glass", w + 0.2, w + 2.6, 3.4, 5, 0, 0.05, 0x9fc6d4));
    box("glass", 1.2, 3.8, 0.7, 2.3, 0, 0.05, 0x9fc6d4);
    box("paint", -4.5, 4.5, 2.8, 2.95, -0.05, 1.5, 0xf4efe2); // the balcony, on two posts
    [-4.3, 4.3].forEach((d) => box("wood", d - 0.07, d + 0.07, 0, 2.8, 1.3, 1.44, 0xb98a55));
    for (let d = -4.4; d <= 4.41; d += 0.55) box("wood", d - 0.03, d + 0.03, 2.95, 3.85, 1.4, 1.46, 0xb98a55); // prettier-ignore
    box("wood", -4.5, 4.5, 3.85, 3.93, 1.36, 1.5, 0xb98a55);
    P.Hawker.slope(B, x - 5, x + 5, z - 4, 5.45, z, 7.4);
    P.Hawker.slope(B, x - 5, x + 5, z + 4, 5.45, z, 7.4);
    const [a, b] = at(0, 1.5);
    K().col(ctx, x - 4.4, x + 4.4, z - 3.2, z + 3.2, "chalet");
    [-4.3, 4.3].forEach((d) => K().col(ctx, x + d - 0.1, x + d + 0.1, a, b, "chalet"));
  }

  /** The resort: four houses on the north side, a pool with palms and sunshades, a board. */
  function resort(B, ctx) {
    const R = ctx.L.pasir.resort;
    B.aabb("paving", R.x0, 0, R.z1 - 12, R.x1, 0.06, R.z1, 0xefe2cc);
    [668.5, 681.5, 698.5, 711.5].forEach((x, i) =>
      chalet(B, ctx, x, R.z0 + 4, 1, [0x4f9fb8, 0xe8a04a, 0x7fae5c, 0xd9778a][i]),
    );
    P.PasirWater.pool(B, ctx, { x0: 680, x1: 700, z0: -187, z1: -181 });
    [667, 674, 706, 713].forEach((x, i) => {
      put(B, "umbrella_table", x, 0.06, -183.4, i, { c: { a: HUES[i] } });
      K().col(ctx, x - 0.6, x + 0.6, -184, -182.8, "table");
      P.PasirWater.tableSeats(ctx, x, -183.4, i);
    });
    [663.6, 677.4, 703, 716.6].forEach((x, i) => {
      put(B, "pr_palm", x, 0, -188.4, i * 1.4, { s: 0.85 });
      K().col(ctx, x - 0.25, x + 0.25, -188.65, -188.15, "plant");
    });
    K().sign(B, ctx, { x: 690, y: 1.5, z: -177.6, w: 4.4, h: 0.8, text: "HOLIDAY RESORT", bg: "#1f6a5c", posts: true }); // prettier-ignore
    K().col(ctx, 687.7, 692.3, -177.8, -177.5, "sign");
  }

  /** Build Downtown East, the water park and the resort. */
  function build(B, ctx) {
    const E = ctx.L.pasir.east;
    hall(B, ctx, E);
    walls(B, ctx, E);
    front(B, ctx, E);
    P.PasirFood.serve(B, ctx, "east", [667.5, 673, 678.5, 684].flatMap((x) => [[x, -129], [x, -124.6]])); // prettier-ignore
    bowling(B, ctx);
    arcade(B, ctx);
    P.PasirWater.build(B, ctx);
    resort(B, ctx);
  }

  /** The meshes of the hero's lane: ten pins, the ball and its radius. */
  function laneMeshes(group) {
    const paint = { vertexColors: true, roughness: 0.3, metalness: 0.05 };
    const mat = new THREE.MeshStandardMaterial(paint);
    const pinGeo = P.Env.geometry("pr_pin");
    const ballGeo = P.Env.geometry("pr_ball", { c: { ball: 0x2f6fd0 } });
    ballGeo.center();
    ballGeo.computeBoundingBox();
    const make = (geo) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      group.add(m);
      return m;
    };
    const set = Array.from({ length: 10 }, () => make(pinGeo));
    return { set, ball: make(ballGeo), r: ballGeo.boundingBox.max.y };
  }

  /** One pin `k` (0..1) of the way over: it tips, slides back and leans to its side. */
  function tip(m, [x, z], y, lean, k) {
    m.rotation.set(-k * 1.45, 0, -lean * k * 0.9);
    m.position.set(x + lean * k * 0.3, y + k * 0.05, z - k * 0.35);
    P.Env.moved(m);
  }

  /** The ball and the ten pins of the hero's lane, as meshes of their own (game/bowling.js moves them). */
  function movers(group) {
    const { x, z } = LANES[1];
    const y = FLOOR + 0.119;
    const at = pins(x, z);
    const { set, ball, r } = laneMeshes(group);
    const start = z + 4.6;
    /** The pins that stand. */
    const show = (standing) =>
      set.forEach((m, i) => {
        tip(m, at[i], y, 0, 0);
        m.visible = standing[i];
      });
    P.PasirEast.game = {
      at: { x, z },
      /** Metres from the line to the head pin. */
      reach: start - at[0][1] - r,
      show,
      /** The ball `side` metres off the middle, `d` metres down the lane, turned by `turn`; gone at the back. */
      ball(side, d, turn) {
        ball.position.set(x + side, y + r, start - d);
        ball.rotation.x = -turn;
        ball.visible = start - d > z - 5.6;
        P.Env.moved(ball);
      },
      /** The falling pins `t` seconds after the ball reached them; then they are swept away. */
      tumble(fallen, t) {
        fallen.forEach((f) => {
          tip(set[f.pin], at[f.pin], y, f.lean, Math.max(0, Math.min(1, (t - f.t * 0.18) / 0.4)));
          set[f.pin].visible = t < 1.5;
        });
      },
      /** As it stands when nobody plays. */
      rest() {
        show(set.map(() => true));
        ball.visible = false;
      },
    };
    P.PasirEast.game.rest();
  }

  P.PasirEast = { build, movers, LANES, ARCADE, pins, FLOOR };
})((window.KQ = window.KQ || {}));
