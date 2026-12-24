/* ============================================================================
 * FILE: crowd-zones-centre.js
 * PURPOSE: The fixed spots of the town centre crowd (G.CrowdZonesCentre.build): a stall-holder behind every bazaar
 *          stall and a short queue at each food stall; cashiers and browsing customers in the mall's walk-in shops,
 *          a counter person and queue at its food counters and kiosk; the librarian and browsers in the library;
 *          commuters on the MRT concourse and on each platform; people waiting at the two town bus stops; chat
 *          circles in the plaza and the atrium. Readers and diners sit on the real chairs and stools (world seat
 *          spots / table colliders, see seats.js).
 * BUSINESS CONTEXT: PLAY-018 (every shop and stall is populated with people that fit its type). Nothing here adds
 *   a mesh: everything is drawn by the one instanced crowd kit, and every spot is checked against the colliders.
 * DEPENDENCIES: crowd-zones.js (clear, openPoints), KQ.Sim.Crowd, KQ.WorldParts.LAYOUT.centre.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const C = () => KQ.Sim.Crowd;
  const PI = Math.PI;
  const L = () => KQ.WorldParts.LAYOUT.centre;
  const clear = (world, x, z) => G.CrowdZones.clear(world, x, z);

  /** One spot, dropped when something solid stands on it. */
  function put(out, world, slot) {
    if (clear(world, slot.x, slot.z)) out.push(slot);
  }

  /** A stall-holder behind every bazaar stall that sells dates, clothes or toys, facing the lane. */
  function bazaarKeepers(world) {
    const Z = L().bazaar;
    const W = KQ.WorldParts.CentreBazaar.W;
    const x0 = Z.x0 + 2;
    const n = Math.floor((Z.x1 - 2 - x0) / W);
    const out = [];
    const cols = ["#d9392b", "#2f7d4f", "#2a63b0", "#e8a02a", "#7b3f9e"];
    for (let i = 0; i < n; i += 1) {
      const cx = x0 + W * (i + 0.5);
      [0, 1].forEach((row) => {
        const north = row === 0;
        if (KQ.WorldParts.CentreBazaar.cooks(row, i)) return; // its own cook and customers (crowd-service.js)
        put(out, world, {
          id: "keeper:bz:" + row + ":" + i,
          kind: "keeper",
          x: cx,
          z: north ? Z.laneZ0 - 1.9 : Z.laneZ1 + 1.9,
          heading: north ? 0 : PI,
          group: "keeper:bz",
          uniform: cols[(i + row * 2) % cols.length],
          cap: true,
        });
      });
    }
    return out;
  }

  /** A short queue at each food counter of the mall (the first person leans at the counter). */
  function stallQueues(world) {
    const out = [];
    Object.keys(world.pois)
      .filter((k) => /^stall_mall_/.test(k))
      .forEach((id) => {
        const p = world.pois[id];
        C()
          .queueSlots(p.pos.x + 1.0, p.pos.z, 3, 0.8, 1, p.facing)
          .forEach((q, i) =>
            put(out, world, {
              id: "queue:" + id + ":" + i,
              kind: "queue",
              x: q.x,
              z: q.z,
              heading: q.heading,
              index: i,
              group: "queue:" + id,
            }),
          );
      });
    return out;
  }

  /** The mall's counters: a person behind each food counter and the kiosk. */
  function mallKeepers(world) {
    const out = [];
    ["stall_mall_cafe", "stall_mall_kuih"]
      .filter((id) => world.pois[id])
      .forEach((id) => {
        const p = world.pois[id].pos;
        put(out, world, {
          id: "keeper:" + id,
          kind: "keeper",
          x: p.x,
          z: p.z + 2.1,
          heading: PI,
          group: "keeper:mall",
          uniform: "#7b3f9e",
        });
      });
    const k = world.pois.mall_kiosk;
    if (k)
      put(out, world, {
        id: "keeper:kiosk",
        kind: "keeper",
        x: k.pos.x,
        z: k.pos.z - 3.0,
        heading: 0,
        group: "keeper:mall",
        uniform: "#d9392b",
        cap: true,
      });
    return out;
  }

  /** The five north walk-in shops: a cashier at the counter's end, customers at the shelves and the display table. */
  function mallShops(world) {
    const M = L().mall;
    const w = (M.x1 - M.x0) / 5;
    const out = [];
    const uni = ["#e8432f", "#7b3f9e", "#2a63b0", "#1a8c7a", "#2f3b4a"];
    for (let i = 0; i < 5; i += 1) {
      const x0 = M.x0 + i * w;
      const x1 = x0 + w;
      const cx = (x0 + x1) / 2;
      const zb = M.z0;
      put(out, world, {
        id: "keeper:mallshop:" + i,
        kind: "keeper",
        x: x0 + 0.55,
        z: zb + 1.0,
        heading: 0,
        group: "keeper:mall",
        uniform: uni[i],
      });
      [
        [x0 + 1.5, zb + 3.2, -PI / 2],
        [x1 - 1.5, zb + 3.2, PI / 2],
        [cx, zb + 5.0, PI],
        [cx + 1.6, zb + 4.6, PI],
      ].forEach((s, j) =>
        put(out, world, {
          id: "shop:mall:" + i + ":" + j,
          kind: "shop",
          x: s[0],
          z: s[1],
          heading: s[2],
          group: "shop:mall:" + i,
          index: j,
        }),
      );
    }
    return out;
  }

  /** The librarian at the desk and a few browsers among the shelves. */
  function library(world) {
    const Lb = L().library;
    const out = [];
    const door = (Lb.x0 + Lb.x1) / 2;
    put(out, world, {
      id: "keeper:lib",
      kind: "keeper",
      x: door,
      z: Lb.z1 - 5.1,
      heading: 0,
      group: "keeper:lib",
      uniform: "#3b4a8a",
    });
    G.CrowdZones.openPoints(
      world,
      { name: "libBrowse", x0: Lb.x0 + 2, x1: Lb.x1 - 2, z0: Lb.z0 + 2, z1: Lb.z1 - 7 },
      1.1,
      2.4,
    )
      .slice(0, 5)
      .forEach((p, i) =>
        put(out, world, {
          id: "shop:lib:" + i,
          kind: "shop",
          x: p.x,
          z: p.z,
          heading: p.r * 6.28,
          group: "shop:lib",
          index: i,
        }),
      );
    return out;
  }

  /** Commuters facing the gates on each concourse, and waiting along each platform edge (the deck is 5 m up). */
  function stations(world) {
    const out = [];
    const M = L().mrt;
    M.stations.forEach((s) => {
      [-4.4, -3.2, 3.2, 4.4, -5.8, 5.8].forEach((dx, i) =>
        put(out, world, {
          id: "lift:" + s.id + ":" + i,
          kind: "lift",
          x: s.gate.x + dx,
          z: s.gate.stand.z + 1.0 + (i % 2) * 0.8,
          heading: PI,
          group: "lift:" + s.id,
        }),
      );
      [-9, -6, -3.5, 4, 7, 10].forEach((dx, i) =>
        out.push({
          id: "lift:" + s.id + ":deck:" + i,
          kind: "lift",
          x: s.gate.x + dx,
          z: s.platform.z0 + 7.5, // clear of the escalator well on the south half of the platform
          y: M.deckY + KQ.WorldParts.Escalator.PLAT_RISE,
          heading: PI,
          group: "lift:" + s.id + ":deck",
        }),
      );
    });
    return out;
  }

  /** People waiting at the two town bus stops. */
  function busStops(world) {
    const out = [];
    L().busStops.forEach((b) => {
      const mid = (b.x0 + b.x1) / 2;
      [-4.5, -3.2, -1.9, 3.0, 4.3].forEach((dx, i) =>
        [0.6, 1.6].forEach((dz, row) => {
          const z = b.side === "S" ? b.z0 + dz : b.z1 - dz;
          put(out, world, {
            id: "bus:" + b.id + ":" + row + ":" + i,
            kind: "bus",
            x: mid + dx,
            z,
            heading: b.side === "S" ? PI : 0,
            group: "bus:" + b.id,
          });
        }),
      );
    });
    return out;
  }

  /** The three open areas where chat circles form: plaza, atrium, bazaar lane. */
  function chatAreas() {
    const C0 = L();
    return [
      {
        name: "plazaChat",
        x0: C0.plaza.x0 + 3,
        x1: C0.plaza.x1 - 3,
        z0: C0.plaza.z0 + 3,
        z1: C0.plaza.z1 - 3,
        groups: 3,
      },
      {
        name: "atriumChat",
        x0: C0.mall.x0 + 12,
        x1: C0.mall.x1 - 12,
        z0: -16.5,
        z1: -13,
        groups: 1,
      },
      {
        name: "bazaarChat",
        x0: C0.bazaar.x0 + 4,
        x1: C0.bazaar.x1 - 4,
        z0: C0.bazaar.laneZ0 + 2,
        z1: C0.bazaar.laneZ1 - 2,
        groups: 4,
      },
    ];
  }

  /** The slots of one chat circle at open point `p`. */
  function chatCircle(area, p, n) {
    const size = p.r < 0.5 ? 2 : p.r < 0.85 ? 3 : 4;
    const gid = "chat:" + area.name + ":" + n;
    return C()
      .circleSlots(p.x, p.z, size, 0.5 + 0.08 * size, p.r * 6)
      .map((q, i) => ({
        id: gid + ":" + i,
        kind: "chat",
        x: q.x,
        z: q.z,
        heading: q.heading,
        group: gid,
        index: i,
        size,
      }));
  }

  /** Chat circles in a list of areas { name, x0, x1, z0, z1, groups }. */
  function chats(world, areas) {
    const out = [];
    areas.forEach((area) => {
      const taken = [];
      G.CrowdZones.openPoints(world, area, 1.4, 2.5).forEach((p) => {
        if (taken.length >= area.groups || taken.some((q) => U.dist(p.x, p.z, q.x, q.z) < 6))
          return;
        taken.push(p);
        out.push(...chatCircle(area, p, taken.length));
      });
    });
    return out;
  }

  G.CrowdZonesCentre = {
    chats,
    build: (world) => {
      if (!KQ.WorldParts.LAYOUT.centre || !world.pois.mall) return [];
      return [].concat(
        bazaarKeepers(world),
        stallQueues(world),
        mallKeepers(world),
        mallShops(world),
        library(world),
        stations(world),
        busStops(world),
        chats(world, chatAreas()),
      );
    },
  };
})((window.KQ = window.KQ || {}));
