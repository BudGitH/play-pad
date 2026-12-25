/* ============================================================================
 * FILE: crowd-taif.js
 * PURPOSE: The fixed spots of the crowd in Ta'if (G.CrowdTaif.build): the rows that pray in the mosque court (facing
 *          west, to Makkah), friends chatting along the souq and the markets, families on the grass, keepers at the
 *          honey, fruit and flower stalls, rose pickers on the terraces and pilgrims in ihram at the miqat stop.
 *          Strollers come from the walk graph (crowd-holy-more.js) and shopkeepers from crowd-service.js.
 * BUSINESS CONTEXT: PLAY-036 (a town that feels lived in). No mesh here: the one instanced crowd kit draws
 *   everybody, within its caps, and every spot is checked against the colliders.
 * DEPENDENCIES: crowd-zones.js (clear), KQ.Sim.Crowd.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const PI = Math.PI;
  const SC = () => KQ.Sim.Crowd;
  const H = (a, b) => SC().hash01(a + ":" + b);

  /** Chat circles: [x, z, people]. */
  const CHATS = [
    [1077, 24, 3],
    [1096, 33, 3],
    [1114, 24.5, 2],
    [1108, -16, 3],
    [1117, -34, 2],
    [1193, -15, 3],
    [1216, -24, 3],
    [1154, -34, 2],
    [1048, 6, 2],
    [1076, -6, 2],
    [1190, 8, 2],
    [1150, 8, 3],
    // on the rose terraces, before the palace and at the viewpoint
    [1090, -44.5, 3],
    [1078, -55.5, 2],
    [1108, -55.5, 3],
    [1084, -64.5, 2],
    [1106, -64.5, 2],
    [1157, -38.5, 3],
    [1171, -39, 3],
    [1161, -54, 2],
    [1041, 13, 3],
    [1040, 25.5, 2],
    [1048, 23, 3],
    // in the garden
    [1200, 21, 3],
    [1206, 30, 3],
    [1215, 23, 2],
    [1221, 34, 3],
  ];
  /** Families sitting on the grass: [x, z, people]. */
  const PICNICS = [
    [1199, -61, 4],
    [1224, -58, 3],
    [1203, -76, 3],
    [1193, 32, 3],
    [1226, 18, 2],
  ];
  /** Keepers and pickers: [x, z, heading, pose]. */
  const WORKERS = [
    [1085, 25.4, 0, "talk"],
    [1103, 25.4, 0, "talk"],
    [1192, -24, PI / 2, "talk"],
    [1208, -13, PI, "talk"],
    [1106, -30, PI / 2, "wait"],
    [1072, -54, PI, "wait"],
    [1110, -72, PI, "wait"],
    [1088, -57.2, PI, "wait"],
    [1099, -66.2, PI, "wait"],
    [1033.4, 16, -PI / 2, "wait"],
    [1033.4, 22, -PI / 2, "wait"],
  ];

  /** One person at a spot, dropped when something solid stands on it. */
  function put(out, world, slot, pad) {
    if (G.CrowdZones.clear(world, slot.x, slot.z, pad || 0.4)) out.push(slot);
  }

  /** The rows of the mosque court: a column each 1.7 m, facing west. */
  function rows(world) {
    const out = [];
    for (let i = 0; i < 7; i += 1) {
      for (let k = 0; k < 13; k += 1) {
        const x = 1181 - i * 1.7;
        const z = 19 + k * 1.3;
        const id = "pray:taif:" + i + ":" + k;
        const near = Math.abs(x - 1174) < 1.3 && Math.abs(z - 27) < 1.3;
        const slot = {
          id,
          kind: "prayer",
          holy: "prayer",
          x,
          z,
          heading: -PI / 2,
          offset: i * 0.18,
        };
        if (!near) put(out, world, slot, 0.38);
      }
    }
    return out;
  }

  /** The circles of one list, as chats (standing) or rests (sitting). */
  function circles(world, list, kind) {
    const out = [];
    list.forEach(function (c, j) {
      const gid = kind + ":taif:" + j;
      const r = kind === "chat" ? 0.5 + 0.08 * c[2] : 0.85;
      SC()
        .circleSlots(c[0], c[1], c[2], r, H(gid, "a") * PI * 2)
        .forEach((q, i) => {
          const base = {
            id: gid + ":" + i,
            kind,
            x: q.x,
            z: q.z,
            heading: q.heading,
            outing: true,
          };
          const extra =
            kind === "chat"
              ? { group: gid, index: i, size: c[2] }
              : { holy: "hold", look: { pose: "sit_legs", role: i > 1 ? "kid" : "adult" } };
          put(out, world, Object.assign(base, extra));
        });
    });
    return out;
  }

  /** Stall keepers, rose pickers, and pilgrims waiting at the miqat. */
  function standing(world) {
    const out = [];
    const stop = (id, x, z, heading, look) =>
      put(out, world, { id, kind: "stop", holy: "hold", x, z, heading, look });
    WORKERS.forEach(([x, z, heading, pose], i) =>
      stop("stall:taif:" + i, x, z, heading, { pose, role: "adult" }),
    );
    for (let i = 0; i < 10; i += 1) {
      const x = 1080 + i * 2.8 + H("miqat", i);
      const look = { pose: i % 3 ? "wait" : "listen", role: "adult" };
      stop("stop:miqat:" + i, x, 70 + 4 * H("miqatz", i), PI, look);
    }
    return out;
  }

  G.CrowdTaif = {
    build(world) {
      return [].concat(
        rows(world),
        standing(world),
        circles(world, CHATS, "chat"),
        circles(world, PICNICS, "rest"),
      );
    },
  };
})((window.KQ = window.KQ || {}));
