/* Kampung Quest — the high-speed railway between Makkah and Madinah (KQ.WorldParts.HolyRail), PLAY-033: two stations of one
   kit (tree columns opening into a vaulted roof with diamond skylights, fronts of steel lace over glass doors, black glass
   kiosks, rings of light), their platforms, the line into the hills, and the one train. The train is its own small group:
   it waits in the city the hero is in, and game/rail-ride.js moves it. The plan is P.RAIL (layout-hijaz.js).
   Inspired by the real line's stations; no operator's name or mark is used. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const PI = Math.PI;
  const BAY = 12;
  const FLOOR = 0.12;
  /** Length of the train and of a coach (couplings included); the middle coach's doors are 5.5 m from its middle. */
  const TRAIN = { length: 77.6, coach: 13.2, nose: 19, door: 5.5, y: 0.12, floor: 0.62 };
  const put = (...a) => P.Env.put(...a);

  /** The roof: a tree column and its vault per bay, three rows deep; rings of light where the vaults are highest. */
  function roof(c, r) {
    for (let i = 0; i < r.cols; i += 1)
      [0, 12, 24].forEach((d) => {
        const x = r.x0 + i * BAY;
        put(c.B, "rail_vault", x, FLOOR - 0.02, r.at(d), 0);
        K().solid(c.colliders, x - 0.5, r.at(d) - 0.5, x + 0.5, r.at(d) + 0.5, "post");
        if (i && d < 24) put(c.B, "rail_ring", x - 6, 11.35, r.at(d + 6), 0);
        if (i && d < 24) c.lamps.push({ x: x - 6, y: 8.3, z: r.at(d + 6) });
      });
  }

  /** One glass front between two columns with its 4.4 m doorway; `alongX` false turns it. */
  function screen(c, x, z, alongX) {
    put(c.B, "rail_screen", x, FLOOR - 0.02, z, alongX ? 0 : PI / 2);
    [-1, 1].forEach((k) => {
      const a = k * 2.15;
      const b = k * 6;
      if (alongX) K().solid(c.colliders, x + a, z - 0.12, x + b, z + 0.12, "shop-wall");
      else K().solid(c.colliders, x - 0.12, z + a, x + 0.12, z + b, "shop-wall");
    });
  }

  /** The glass walls round the hall: the front, both ends and the platform side. */
  function walls(c, r) {
    for (let i = 0; i < r.cols - 1; i += 1)
      [0, 24].forEach((d) => screen(c, r.x0 + (i + 0.5) * BAY, r.at(d), true));
    [r.x0, r.x1].forEach((x) => [6, 18].forEach((d) => screen(c, x, r.at(d), false)));
  }

  /** The hall's fittings: ticket desk, coffee counter, benches, and the boards. */
  function hall(c, r) {
    const kiosk = (x, text, sub, bg) => {
      const z = r.at(7);
      put(c.B, "rail_kiosk", x, FLOOR, z, r.out);
      K().solid(c.colliders, x - 2.6, z - 1.9, x + 2.6, z + 1.9, "shop-wall");
      P.Env.board(c.B, { x, y: 2.62, z: z - r.s * 1.53, w: 4.4, h: 0.44, rot: r.out, text, sub, bg }); // prettier-ignore
    };
    kiosk(r.x0 + 6, "TICKETS", "", "#1f6f52");
    kiosk(r.x1 - 6, "COFFEE & DATES", "", "#7a4a1f");
    for (let i = 0; i < r.cols - 1; i += 1) {
      const x = r.x0 + (i + 0.5) * BAY;
      if (Math.abs(x - r.cx) < 1) continue;
      put(c.B, "bench_park", x, FLOOR, r.at(19), r.out);
      K().solid(c.colliders, x - 0.95, r.at(19) - 0.3, x + 0.95, r.at(19) + 0.3, "bench");
    }
    const board = (d, rot, y, o) =>
      P.Env.board(c.B, Object.assign({ x: r.cx, y, z: r.at(d), rot }, o));
    const green = { bg: "#14503c", fg: "#ffffff" };
    board(-0.16, r.out, 4.3, Object.assign({ w: 9.6, h: 1.25, text: r.name + " STATION", sub: "High-speed trains to " + r.to }, green)); // prettier-ignore
    board(23.84, r.out, 4.1, Object.assign({ w: 7, h: 0.9, text: "PLATFORM 1", sub: "Next train: " + r.to }, green)); // prettier-ignore
    board(24.16, r.in, 4.1, Object.assign({ w: 7, h: 0.9, text: r.name, sub: "Welcome" }, green));
  }

  /** A mast of the overhead line; its wire reaches the next one, 24 m on. */
  function mast(B, x, z, side, s) {
    put(B, "rail_mast", x, 0, z, side > 0 ? -PI / 2 : PI / 2, { s: [1, 1, s] });
  }

  /** The open line in the desert, where the ride is filmed (game/rail-ride.js); nobody can walk there. */
  function desert(c) {
    const d = P.RAIL.desert;
    for (let x = d.x0 + BAY / 2, i = 0; x < d.x1; x += BAY, i += 1) {
      put(c.B, "rail_track", x, 0, d.z, PI / 2);
      if (i % 2 === 0) mast(c.B, x, d.z - 3.1, -1, 1);
    }
  }

  /** The platform's edge, the line with its buffers, wires and wall, and the tunnel mouth in the hill. */
  function line(c, r) {
    const B = c.B;
    const z = (d) => r.at(d);
    const slab = (key, x0, d0, x1, d1, y1, col) =>
      B.aabb(key, x0, 0, Math.min(z(d0), z(d1)), x1, y1, Math.max(z(d0), z(d1)), col);
    slab("terrazzo", r.x0 - 6, -6, r.x1 + 6, 29.6, FLOOR, 0xe9e3d6);
    slab("tiles", r.x0 - 6, 28.5, r.x1 + 6, 28.9, FLOOR + 0.006, 0xe8b73a);
    const len = r.portal - r.stop;
    const n = Math.round(len / BAY);
    const s = len / (n * BAY);
    for (let i = 0; i < n; i += 1) {
      const x = r.stop + BAY * s * (i + 0.5);
      put(B, "rail_track", x, 0, r.track, PI / 2, { s: [1, 1, s] });
      if (i % 2 === 0) mast(B, x, z(34.7), r.s, s);
    }
    put(B, "rail_portal", r.portal, 0, r.track, -PI / 2);
    B.box("paint", r.stop + 0.4, 0.75, r.track, 0.7, 1.1, 2.6, 0xc23a30);
    B.box("concrete", r.stop - 0.4, 0.6, r.track, 1, 1.2, 3.2, 0xc9c0ac);
    slab("sandstone", r.stop - 4, 38, r.portal, 38.6, 2.4, 0xefe2c4);
    slab("limestone", r.stop - 4, 37.9, r.portal, 38.7, 2.55, 0xf4ead2);
    // nobody walks onto the line
    K().solid(c.colliders, r.x0 - 6, r.edge, r.x1 + 6, r.edge + r.s * 3, "fence");
  }

  /** One station with everything on it. */
  function station(c, r) {
    line(c, r);
    roof(c, r);
    walls(c, r);
    hall(c, r);
  }

  /** The train: a nose at each end and three coaches, 77.6 m, along x, its middle at the group's origin. */
  function train(kit) {
    const B = new P.Batch(Object.assign({}, P.Materials.UV_SCALES, P.HolyKit.UV));
    const half = (TRAIN.length - TRAIN.nose) / 2;
    put(B, "rail_nose", half, 0, 0, PI / 2);
    put(B, "rail_nose", -half, 0, 0, -PI / 2);
    [-1, 0, 1].forEach((k) => put(B, "rail_coach", k * TRAIN.coach, 0, 0, PI / 2));
    const g = new THREE.Group();
    g.name = "railTrain";
    B.build(kit.mats, g);
    return g;
  }

  /** The train group with `park(city)`: it stands at that city's platform. */
  function build(kit) {
    const g = train(kit);
    const api = {
      group: g,
      /** x of the train's middle when it stands at station r. */
      berth: (r) => r.nose - TRAIN.length / 2,
      /** Set while a ride moves the train: the world then leaves it where it is. */
      held: false,
      park(city) {
        if (api.held) return;
        const r = P.RAIL[city];
        g.position.set(api.berth(r), TRAIN.y, r.track);
      },
    };
    api.park("makkah");
    return api;
  }

  P.HolyRail = { station, desert, build, TRAIN };
})((window.KQ = window.KQ || {}));
