/* ============================================================================
 * FILE: crowd-hijaz.js
 * PURPOSE: The fixed spots of the crowd in Makkah's Hijaz quarter and at the two railway stations (G.CrowdHijaz.build):
 *          the keepers of the two carts, people at the shop fronts of the souq and the balcony lane, chat circles,
 *          families on the garden's grass, the embroiderers' visitors, and travellers with bags in the halls and on
 *          the platforms. People strolling along the streets come from the walk graph (crowd-holy-more.js).
 * BUSINESS CONTEXT: PLAY-033 (a district that feels lived in). No mesh here: the one instanced crowd kit draws
 *   everybody, and every spot is checked against the colliders.
 * DEPENDENCIES: crowd-zones.js (clear), KQ.WorldParts.HIJAZ / RAIL (the plan), KQ.Sim.Crowd.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;
  const SC = () => KQ.Sim.Crowd;
  const H = (a, b) => SC().hash01(a + ":" + b);
  const plan = () => KQ.WorldParts.HIJAZ;

  /** One standing spot with a look, dropped when something solid stands on it. */
  function put(out, world, id, kind, x, z, heading, look) {
    if (G.CrowdZones.clear(world, x, z, 0.4)) out.push({ id, kind, holy: "hold", x, z, heading, look });
  } // prettier-ignore

  /** Behind each food cart. */
  function keepers(world) {
    const out = [];
    plan().carts.forEach((c, i) =>
      put(out, world, "vendor:" + c.id, "vendor", c.x, c.z + 1.5, PI, {
        pose: "order",
        role: "adult",
        bag: i ? "#2f7f72" : "#b5432f",
      }),
    );
    return out;
  }

  /** People at the shop fronts: [x from, x to, line, heading] of the souq's two sides and the lane's. */
  function shoppers(world) {
    const p = plan();
    const out = [];
    const rows = [
      [34, 54, p.souq.z0 + 1.5, PI],
      [34, 54, p.souq.z1 - 1.5, 0],
      [p.lane.x0 + 3, p.lane.x1 - 9, p.lane.z0 + 1.6, PI],
      [p.lane.x0 + 3, p.lane.x1 - 9, p.lane.z1 - 1.6, 0],
    ];
    rows.forEach(([x0, x1, z, heading], r) => {
      for (let x = x0, i = 0; x < x1; x += 3.4, i += 1) {
        if (H("hzshop" + r, i) < 0.3) continue;
        const pose = H("hzpose" + r, i) < 0.5 ? "order" : "wait";
        put(out, world, "vendor:hz" + r + ":" + i, "vendor", x, z, heading, { pose, role: "any" });
      }
    });
    return out;
  }

  /** Travellers in a station's hall and along its platform, most with a bag. */
  function travellers(world, r) {
    const out = [];
    const add = (id, x, d, heading) => {
      const bag = H("railbag", id) < 0.65;
      const pose = H("railpose", id) < 0.3 ? "phone" : "wait";
      const look = { pose, prop: bag ? "bag" : null, role: "any" };
      put(out, world, "stop:rail:" + id, "stop", x, r.at(d), heading, look);
    };
    for (let i = 0; i < r.cols * 3; i += 1)
      add(r.city + "p" + i, r.x0 + 1.5 + i * 3.6 + H("rx", i), 26.6 + H("rz", i), r.in);
    for (let i = 0; i < r.cols * 2; i += 1)
      add(r.city + "h" + i, r.x0 + 3 + i * 5.3, i % 2 ? 9.4 : 16.4, i % 2 ? r.out : r.in);
    return out;
  }

  /** Chat circles: [x, z, people]. */
  const CHATS = [
    [-6, 188, 3],
    [17, 202, 3],
    [-17.5, 206, 4],
    [6.5, 219, 3],
    [-7, 221, 2],
    [36, 204.5, 2],
    [47, 207.6, 3],
    [-31, 205, 3],
    [-45, 207.4, 2],
    [-57, 204.8, 3],
    [-80, 205, 3],
    [-95, 206, 2],
    [-51, 234, 3],
    [-28, 233, 2],
    [-46, 158.6, 3],
    [28, 158.8, 3],
    [61, 212, 3],
    [66, 234, 3],
    [92, 240, 4],
    [90, 158, 2],
  ];
  /** Families sitting on the grass of the garden: [x, z, people]. */
  const PICNICS = [
    [-82, 226, 4],
    [-74, 232, 3],
    [-84, 240, 4],
    [-79, 246, 3],
  ];

  /** The circles of one list, as chats (standing) or rests (sitting). */
  function circles(world, list, kind) {
    const out = [];
    list.forEach(function (c, j) {
      if (!G.CrowdZones.clear(world, c[0], c[1], 1.2)) return;
      const gid = kind + ":hijaz:" + j;
      const r = kind === "chat" ? 0.5 + 0.08 * c[2] : 0.85;
      SC()
        .circleSlots(c[0], c[1], c[2], r, H(gid, "a") * PI * 2)
        .forEach((q, i) => {
          const base = { id: gid + ":" + i, kind, x: q.x, z: q.z, heading: q.heading };
          const extra =
            kind === "chat"
              ? { group: gid, index: i, size: c[2] }
              : { holy: "hold", look: { pose: "sit_legs", role: i > 1 ? "kid" : "adult" } };
          out.push(Object.assign(base, extra));
        });
    });
    return out;
  }

  G.CrowdHijaz = {
    build(world) {
      const r = KQ.WorldParts.RAIL;
      return [].concat(
        keepers(world),
        shoppers(world),
        travellers(world, r.makkah),
        travellers(world, r.madinah),
        circles(world, CHATS, "chat"),
        circles(world, PICNICS, "rest"),
      );
    },
  };
})((window.KQ = window.KQ || {}));
