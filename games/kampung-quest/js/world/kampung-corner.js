/* Kampung Quest — the greenery of the kampung (KQ.WorldParts.KampungCorner), PLAY-033: the heritage corner south of the
   playground (a stilt house one can walk up to, its well, a coop with hens that wander and peck, fruit trees), the
   lotus pond with its footbridge and pavilion in the park, and flower beds along the footpaths. Models: green_set.py. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const PI = Math.PI;

  /** The house (its front faces north, to the footpath), the well, the coop and the hens' yard. */
  const HOUSE = { x: 18.5, z: 58, deck: 1.15 };
  const YARD = { x: 25.6, z: 44.6, r: 2.6 };
  /** The pond's middle and half axes, and its footbridge (crossing it north to south). */
  const POND = { x: 57.5, z: 29.3, a: 5.75, b: 3.45, bridge: 60 };
  const PONDOK = { x: 38, z: 30.6 };

  /** Flower beds, 3 m long: [x, z, 1 when it runs north to south]. */
  const BEDS = [
    [15.4, 51.2, 0], [21.6, 51.2, 0], [9.5, 33.2, 0], [13.2, 33.2, 0], [25.4, 33.2, 0], [29.2, 33.2, 0],
    [32, 21.6, 0], [32, 16.4, 0], [44.4, 22, 0], [40.7, -7.2, 0], [36.4, -10.8, 0], [15.6, -10.8, 0],
    [-26.5, 28.2, 0], [-31, 28.2, 0], [-42.5, 28.2, 0], [-47, 28.2, 0], [-51.5, 28.2, 0],
    [-26.5, 43.4, 0], [-31, 43.4, 0], [-42.5, 43.4, 0], [-47, 43.4, 0], [-51.5, 43.4, 0],
    [-8.6, 48.2, 0], [-13, 48.2, 0], [44.3, -58, 1], [44.3, -53, 1], [44.3, -48, 1],
  ]; // prettier-ignore
  /** Loose plants: [model, x, z, turn, scale]. */
  const PLANTS = [
    ["banana", 11.6, 60.6, 0.4, 1], ["banana", 12.6, 63.6, 2.1, 0.85], ["banana", 26.2, 60.4, 1.1, 1.05], ["banana", 27.8, 63, 3.4, 0.9],
    ["coconut", 9.6, 54.6, 0.3, 1], ["coconut", 30.4, 56.6, 2.6, 0.92], ["coconut", 21, 65.6, 4.1, 1.05], ["coconut", 52.4, 43.4, 1.2, 0.9],
    ["heliconia", 13.4, 52.8, 0, 1], ["heliconia", 23.8, 54.4, 1.4, 1.05], ["heliconia", 63.9, 32.3, 0.6, 0.95], ["heliconia", 51.9, 28.6, 2.2, 0.9],
    ["heliconia", 41.6, 32.4, 0.9, 1], ["heliconia", 35.2, 33, 2.4, 0.95], ["fern_nest", 51.6, 33.2, 0, 1], ["fern_nest", 63.6, 26.4, 1, 1.1],
    ["fern_nest", 35.4, 28, 2, 1], ["fern_nest", 10.4, 45.4, 0.7, 1], ["bougainvillea", 13.3, 50.2, 0.2, 0.9], ["bougainvillea", 23.7, 50.2, 1.8, 0.9],
    ["bougainvillea", 55.2, 17.2, 0.8, 0.8], ["bougainvillea", 64.8, 17.2, 2.6, 0.8], ["bougainvillea", -22.1, 30, 1.1, 0.9], ["bougainvillea", -22.1, 41.4, 2.9, 0.9],
    ["heliconia", 11.4, -34.6, 0.4, 1], ["heliconia", 40.6, -34.2, 1.7, 1], ["fern_nest", 43.8, -42.6, 0.3, 1], ["fern_nest", 67.4, -39.4, 1.3, 1],
  ]; // prettier-ignore
  /** Trunk radius of the plants that stop a walker. */
  const TRUNK = {
    banana: 0.3,
    coconut: 0.22,
    bougainvillea: 0.45,
    heliconia: 0.35,
    fern_nest: 0.35,
  };

  const solid = (ctx, x0, z0, x1, z1, kind) => P.collide(ctx.colliders, x0, x1, z0, z1, kind);
  /** A walkable level that needs no mesh of its own. */
  const floor = (B, x0, z0, x1, z1, y) =>
    B.floors.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, y });

  /** The house with its steps, verandah floor and walls, and the path to it. */
  function house(B, ctx) {
    const { x, z, deck } = HOUSE;
    P.Env.put(B, "kampung_house", x, 0, z, PI);
    B.aabb("paving", x - 0.9, 0, 32, x + 0.9, 0.06, z - 5.1, 0xe2cba4);
    for (let i = 0; i < 6; i += 1)
      floor(B, x - 1.1, z - 5.18 + i * 0.28, x + 1.1, z - 4.9 + i * 0.28, ((i + 1) * deck) / 6);
    floor(B, x - 4.45, z - 3.5, x + 4.45, z + 1.4, deck);
    solid(ctx, x - 4.4, z - 1.45 + 2.9, x + 4.4, z + 3.4, "house");
    solid(ctx, x - 4.4, z - 1.5, x + 4.4, z + 1.45, "house");
    [-1, 1].forEach((s) => {
      solid(ctx, x + s * 2.85 - 1.55, z - 3.5, x + s * 2.85 + 1.55, z - 3.25, "rail");
      solid(ctx, x + s * 4.35 - 0.1, z - 3.5, x + s * 4.35 + 0.1, z - 1.5, "rail");
      solid(ctx, x + s * 1.2 - 0.1, z - 5.4, x + s * 1.2 + 0.1, z - 3.4, "rail");
    });
  }

  /** The well, the coop and the plants of the corner. */
  function yard(B, ctx) {
    P.Env.put(B, "kampung_well", 12.2, 0, 47, 0.3);
    solid(ctx, 11.2, 46.2, 13.2, 47.8, "well");
    P.Env.put(B, "chicken_coop", 28.2, 0, 48.6, PI - 0.25);
    solid(ctx, 26.8, 47.6, 29.6, 49.6, "coop");
  }

  /** The pond: water nobody walks into, except over the footbridge that crosses it. */
  function pond(B, ctx) {
    const { x, z, a, b } = POND;
    P.Env.put(B, "lotus_pond", x, 0, z, 0);
    P.Env.put(B, "pond_bridge", POND.bridge, 0, z, PI / 2);
    const n = 8;
    for (let i = 0; i < n; i += 1) {
      const z0 = z - b + (2 * b * i) / n;
      const mid = Math.min(Math.abs(z0 - z), Math.abs(z0 + (2 * b) / n - z)) / b;
      const w = a * Math.sqrt(Math.max(0, 1 - mid * mid));
      if (w < 1) continue;
      const side = (x0, x1) => x1 > x0 && solid(ctx, x0, z0, x1, z0 + (2 * b) / n, "pond");
      side(x - w, Math.min(x + w, POND.bridge - 0.7));
      side(POND.bridge + 0.7, x + w);
    }
    const steps = 24;
    for (let i = 0; i < steps; i += 1) {
      const t = (i + 0.5) / steps;
      const y = 0.07 + 0.5 * Math.sin(PI * t);
      floor(
        B,
        POND.bridge - 0.75,
        z - 4.2 + (8.4 * i) / steps,
        POND.bridge + 0.75,
        z - 4.2 + (8.4 * (i + 1)) / steps,
        y,
      );
    }
  }

  /** The garden pavilion: three benches round its floor, open to the east. */
  function pondok(B, ctx) {
    const { x, z } = PONDOK;
    P.Env.put(B, "pondok", x, 0, z, PI / 2);
    floor(B, x - 1.9, z - 1.9, x + 1.9, z + 1.9, 0.2);
    solid(ctx, x - 1.75, z - 1.7, x - 1.2, z + 1.7, "pondok");
    solid(ctx, x - 1.2, z - 1.7, x + 1.75, z - 1.2, "pondok");
    solid(ctx, x - 1.2, z + 1.2, x + 1.75, z + 1.7, "pondok");
    const seat = (dx, dz, heading) =>
      ctx.seatSpots.push({ x: x + dx, z: z + dz, y: 0.64, heading, kind: "bench", front: 0.2 });
    [-0.6, 0.6].forEach((d) => {
      seat(-1.42, d, PI / 2);
      seat(d + 0.2, -1.42, 0);
      seat(d + 0.2, 1.42, PI);
    });
  }

  /** Flower beds along the paths and the loose plants. */
  function planting(B, ctx) {
    BEDS.forEach(([x, z, turned]) => {
      P.Env.put(B, "bed_ixora", x, 0, z, turned ? PI / 2 : 0);
      const [w, d] = turned ? [0.5, 1.5] : [1.5, 0.5];
      solid(ctx, x - w, z - d, x + w, z + d, "planter");
    });
    PLANTS.forEach(([name, x, z, rot, s]) => {
      P.Env.put(B, name, x, 0, z, rot, { s });
      const r = TRUNK[name] * s;
      solid(ctx, x - r, z - r, x + r, z + r, "plant");
    });
  }

  /** Six hens wander and peck in the yard: one instanced mesh, moved by a sum of slow sines (never random). */
  function hens(group) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const mesh = P.instanced(
      P.Env.geometry("hen"),
      mat,
      Array.from({ length: 6 }, () => ({ x: YARD.x, y: 0, z: YARD.z })),
      { cast: true, receive: true },
    );
    mesh.name = "hens";
    group.add(mesh);
    return { mesh, k: 0, feedFor: 0 };
  }

  /** Where hen i is at time t: { x, z }. While fed (k = 1) they gather round the middle. */
  function henAt(i, t, k) {
    const a = i * 1.047 + 0.7 * Math.sin(t * 0.11 + i * 2.1);
    const r = YARD.r * (0.45 + 0.5 * Math.sin(t * 0.07 + i * 1.7) ** 2) * (1 - 0.62 * k);
    return { x: YARD.x + Math.cos(a) * r, z: YARD.z + Math.sin(a) * r };
  }

  /** Move the hens; far away they stand still. */
  function animate(h, t, target) {
    if (Math.hypot(target.x - YARD.x, target.z - YARD.z) > 45) return;
    h.feedFor = Math.max(0, h.feedFor - Math.min(0.1, Math.max(0, t - (h.t || t))));
    h.t = t;
    h.k += ((h.feedFor > 0 ? 1 : 0) - h.k) * 0.06;
    const { k } = h;
    for (let i = 0; i < 6; i += 1) {
      const p = henAt(i, t, k);
      const q = henAt(i, t + 0.4, k);
      const way =
        k > 0.2 ? Math.atan2(YARD.x - p.x, YARD.z - p.z) : Math.atan2(q.x - p.x, q.z - p.z);
      const peck = Math.max(0, Math.sin(t * (k > 0.2 ? 9 : 2.4) + i * 1.9)) ** 3;
      const m = P.compose(p.x, 0, p.z, way, 1, 1, 1).clone();
      m.multiply(new THREE.Matrix4().makeRotationX(peck * 0.55));
      h.mesh.setMatrixAt(i, m);
    }
    h.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Build the greenery into the batch. */
  function build(B, ctx) {
    ctx.seatSpots = ctx.seatSpots || [];
    house(B, ctx);
    yard(B, ctx);
    pond(B, ctx);
    pondok(B, ctx);
    planting(B, ctx);
  }

  P.KampungCorner = { build, hens, animate, HOUSE, POND, PONDOK, YARD };
})((window.KQ = window.KQ || {}));
