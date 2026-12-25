/* Kampung Quest — the playground of block 483 (KQ.WorldParts.BlockPlay), PLAY-036: the climbing frame with its purple and
   its green slide, a wall, a red ladder and a net to climb, the compass that spins, on blue and brown rubber with the
   court beside it. Model: b483_set.py; drawn after photos of the real one, see
   features/kampung-quest-towns/reference/playground-483.png. The rides are run by game/play-ride.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const PI = Math.PI;
  const pt = (x, y, z) => ({ x, y, z });
  const ORIGIN = { x: 813.4, z: -91.1 };
  const TOP = 0.15; // the rubber
  const BLUE = 0x4f86b8;
  const BROWN = 0xb06a52;

  /** From deck A down the purple slide, and round to the stairs again. */
  const PURPLE = {
    down: [pt(0.65, 1.52, 0.5), pt(0.63, 1.49, 0.95), pt(0.5, 0.98, 1.75), pt(0.33, 0.45, 2.6), pt(0.27, 0.36, 3), pt(0.23, 0.36, 3.3)],
    off: pt(0.18, 0, 4),
  }; // prettier-ignore
  const DECK_A = [pt(0.65, 1.5, 0), pt(0.65, 1.5, 0.35)];

  /** What one can climb and slide on, about the frame's origin (x east, z towards the road). */
  const RIDES = [
    {
      id: "slide_purple",
      kind: "slide",
      climb: "walk",
      use: pt(3.75, 0, 0),
      up: [pt(3.75, 0, 0), pt(3.15, 0.04, 0), pt(1.33, 1.5, 0)],
      over: [pt(1.33, 1.5, 0), ...DECK_A],
      ...PURPLE,
      back: [pt(0.18, 0, 4), pt(3.4, 0, 2.6), pt(4, 0, 1), pt(3.75, 0, 0)],
    },
    {
      id: "slide_green",
      kind: "slide",
      climb: "climb",
      use: pt(-3.65, 0, -2.2),
      up: [pt(-3.65, 0, -2), pt(-3.65, 0.05, -1.66), pt(-3.65, 1.02, -0.86), pt(-3.65, 1.1, -0.5)],
      over: [pt(-3.65, 1.1, -0.5), pt(-3.3, 1.1, 0), pt(-3, 1.3, 0), pt(-2.8, 1.5, 0), pt(-2.35, 1.5, 0), pt(-2.35, 1.5, -0.35)],
      down: [pt(-2.35, 1.52, -0.5), pt(-2.33, 1.49, -0.95), pt(-2.2, 1.11, -1.45), pt(-2.1, 0.96, -1.85), pt(-1.95, 0.49, -2.45), pt(-1.88, 0.37, -2.9), pt(-1.83, 0.36, -3.3)],
      off: pt(-1.75, 0, -4),
      back: [pt(-1.75, 0, -4), pt(-3.2, 0, -3.7), pt(-3.65, 0, -2)],
    },
    {
      id: "slide_ladder",
      kind: "slide",
      climb: "climb",
      use: pt(-5.5, 0, 0),
      up: [pt(-5.45, 0, 0), pt(-5.2, 0.05, 0), pt(-4.42, 1.05, 0), pt(-4.1, 1.1, 0)],
      over: [pt(-4.1, 1.1, 0), pt(-3.3, 1.1, 0), pt(-3, 1.3, 0), pt(-2.8, 1.5, 0), pt(-1.7, 1.5, 0), pt(-0.85, 1.53, 0), pt(0, 1.5, 0), ...DECK_A],
      ...PURPLE,
    },
    {
      id: "net",
      kind: "climb",
      climb: "climb",
      use: pt(-4.78, 0, -1.5),
      up: [pt(-4.78, 0, -0.98), pt(-4.78, 1.1, -0.95)],
      kid: [pt(-5.2, 0, -0.98), pt(-5.2, 1.1, -0.95)],
      say: "You can see your block from up here!",
    },
  ]; // prettier-ignore

  /** Posts, decks and boards one bumps into; the ways between them stay open underneath. */
  const BOXES = [
    [-0.1, -0.75, 1.4, 0.75],
    [1.4, -0.58, 3.25, 0.58],
    [-1.7, -0.55, -0.1, 0.55],
    [-4.36, -0.72, -1.6, 0.72],
    [-4.25, -1.6, -3.05, -0.72],
    [-5.56, -0.72, -4.36, -0.58],
    [-5.15, -0.4, -4.36, 0.4],
    [-2.65, -3.45, -1.5, -0.72],
    [-0.1, 0.75, 1, 3.45],
  ];

  P.Playground.PLACES.block483 = {
    y: TOP,
    poi: "playground_483",
    items: [
      { id: "frame", model: "b483_play", boxes: BOXES, rot: 0, ...ORIGIN, rides: RIDES },
      { id: "compass", x: ORIGIN.x + 0.65, z: ORIGIN.z - 0.71, rot: 0, use: pt(0, 0, -0.62) },
    ],
  };

  /** A flat patch of rubber cut along the wavy line between brown and blue. */
  function blue(B, R) {
    const s = new THREE.Shape();
    const line = [[2.4, R.z0], [3.6, R.z0 + 4], [4.8, R.z0 + 5.6], [1.6, R.z0 + 7], [-1.6, R.z1]]; // prettier-ignore
    s.moveTo(R.x1, -R.z0);
    line.forEach(([dx, z]) => s.lineTo(R.x0 + 4.2 + dx, -z));
    s.lineTo(R.x1, -R.z1);
    const g = new THREE.ShapeGeometry(s);
    B.geo("rubber", g, P.compose(0, TOP + 0.004, 0, [-PI / 2, 0, 0], 1, 1, 1), BLUE);
  }

  /** The rubber floor with its white edge. */
  function rubber(B, R) {
    B.aabb("paving", R.x0 - 0.12, 0, R.z0 - 0.12, R.x1 + 0.12, TOP - 0.01, R.z1 + 0.12, 0xffffff);
    B.aabb("rubber", R.x0, 0, R.z0, R.x1, TOP, R.z1, BROWN);
    B.floors.push({ minX: R.x0, maxX: R.x1, minZ: R.z0, maxZ: R.z1, y: TOP });
    blue(B, R);
  }

  /** The ball court: green with a red key, white lines, a hoop. */
  function court(B, ctx, C) {
    const y = 0.12;
    const xm = (C.x0 + C.x1) / 2;
    const line = (x0, z0, x1, z1) => B.aabb("marking", x0, y, z0, x1, y + 0.008, z1, 0xf4f4f0);
    B.aabb("tiles", C.x0 - 0.1, 0, C.z0 - 0.1, C.x1 + 0.1, y - 0.01, C.z1 + 0.1, 0xf4f4f0);
    B.aabb("tiles", C.x0, 0, C.z0, C.x1, y, C.z1, 0x7fb095);
    B.aabb("tiles", xm - 1.3, y, C.z0, xm + 1.3, y + 0.004, C.z0 + 4.2, 0xc4574c);
    [xm - 1.3, xm + 1.24].forEach((x) => line(x, C.z0, x + 0.06, C.z0 + 4.2));
    line(xm - 1.3, C.z0 + 4.14, xm + 1.3, C.z0 + 4.2);
    B.cyl("metal", xm, 1.7, C.z0 + 0.15, 0.08, 3.4, 10, 0x2b5fa8);
    B.box("metal", xm, 3.0, C.z0 + 0.45, 0.08, 0.08, 0.6, 0x2b5fa8);
    B.box("paint", xm, 3.15, C.z0 + 0.78, 1.5, 0.95, 0.05, 0xffffff);
    B.box("paint", xm, 3.0, C.z0 + 0.81, 0.55, 0.4, 0.02, 0xc8352c);
    const ring = P.cached("hoop483", () => new THREE.TorusGeometry(0.23, 0.02, 6, 18));
    const at = P.compose(xm, 2.75, C.z0 + 1.06, [PI / 2, 0, 0], 1, 1, 1);
    B.geo("metal", ring, at, 0xe8702a);
    P.collide(ctx.colliders, xm - 0.12, xm + 0.12, C.z0, C.z0 + 0.3, "pillar");
  }

  /** Build it on its ground. */
  function build(B, ctx) {
    const F = ctx.L.pasir.play483;
    rubber(B, F.rubber);
    court(B, ctx, F.court);
    ctx.plays.push(P.Playground.build(B, ctx, "block483"));
  }

  P.BlockPlay = { build };
})((window.KQ = window.KQ || {}));
