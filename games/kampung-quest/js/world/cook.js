/* ============================================================================
 * FILE: cook.js
 * PURPOSE: The kitchens of both cities (KQ.WorldParts.Cook): puts the modelled cooking stations (env-data-cook.js) on a
 *          stall's counter, with the fire, smoke and steam each one gives off, and keeps the register of counters
 *          (KQ.Counters) that the crowd serves and queues at.
 * BUSINESS CONTEXT: PLAY-033 ("stalls cooking, serving"; "cooking, fire showing, smoke"). Every dish is halal.
 * DEPENDENCIES: env-kit.js (models), cook-fx.js (fire and smoke), store-reg.js (opening hours).
 * HOW TO TEST: tests/kampung-quest-shops.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  /* What burns and smokes on each station, in its own axes (x along the counter, y up, +z to the customer).
     fire: [kind, x, y, z, width, height, flare]   plume: [x, y, z, width, rise, opacity, smoke 0..1] */
  const coals = [-0.72, -0.5, -0.29, -0.08, 0.14, 0.36, 0.58];
  const FX = {
    cook_griddle: {
      fire: [-0.62, -0.42, -0.22, -0.02].map((x) => ["gas", x, 0.03, 0.335, 0.09, 0.07]),
      plume: [[-0.6, 0.16, 0, 0.3, 0.9, 0.34], [-0.2, 0.16, -0.05, 0.3, 0.8, 0.26]], // prettier-ignore
    },
    cook_wok: {
      fire: [
        ["fire", -0.5, 0.13, 0.13, 0.3, 0.2],
        ["fire", -0.62, 0.13, 0.1, 0.2, 0.2],
        ["fire", -0.38, 0.13, 0.1, 0.2, 0.2],
        ["fire", -0.5, 0.27, -0.04, 0.34, 0.34, 1.1],
        ["gas", 0.12, 0.13, 0.13, 0.14, 0.13],
        ["gas", 0.28, 0.13, 0.13, 0.14, 0.13],
        ["spark", -0.5, 0.3, 0, 0.02, 0.7, 0.3],
      ],
      plume: [[-0.5, 0.34, 0, 0.42, 1.5, 0.5, 0.35], [0.2, 0.32, 0, 0.36, 1.1, 0.42]], // prettier-ignore
    },
    cook_satay: {
      fire: coals
        .map((x, i) => ["fire", x, 0.1, 0.04 - 0.08 * (i % 2), 0.17, 0.2 + 0.07 * (i % 3), 0.7])
        .concat([
          ["spark", -0.5, 0.2, 0, 0.018, 0.8, 0.5],
          ["spark", 0.25, 0.2, 0, 0.018, 0.9, 0.5],
          ["glow", -0.1, 0.16, 0, 1.7, 0.6],
        ]),
      plume: [[-0.6, 0.24, 0, 0.6, 2, 0.42, 1], [0.1, 0.24, 0, 0.66, 2.2, 0.46, 1], [0.55, 0.24, 0, 0.5, 1.7, 0.3, 0.8]], // prettier-ignore
    },
    cook_soup: {
      fire: [-0.5, -0.34, 0.08, 0.24].map((x) => ["gas", x, 0.035, 0.1, 0.12, 0.09]),
      plume: [[-0.42, 0.48, 0, 0.44, 1.3, 0.6], [0.16, 0.42, 0, 0.4, 1.2, 0.55]], // prettier-ignore
    },
    cook_teh: { plume: [[-0.55, 0.68, 0, 0.24, 0.8, 0.4], [0.02, 0.14, 0.12, 0.22, 0.35, 0.3]] }, // prettier-ignore
    cook_lauk: { plume: [[-0.4, 0.2, 0.1, 0.36, 0.5, 0.18]] },
    cook_rice: { plume: [[-0.36, 0.36, 0, 0.36, 0.8, 0.5]] },
    cook_steamer: { plume: [[-0.24, 0.56, 0, 0.44, 1.2, 0.5], [0.24, 0.44, 0, 0.5, 1.4, 0.66]] }, // prettier-ignore
    cook_fry: {
      fire: [-0.52, -0.42, -0.32]
        .map((x) => ["gas", x, 0.04, 0.15, 0.13, 0.1])
        .concat([
          ["spark", -0.42, 0.19, 0, 0.022, 0.12, 0.3],
          ["spark", -0.36, 0.19, 0.08, 0.022, 0.1, 0.3],
        ]),
      plume: [[-0.42, 0.22, 0, 0.4, 1.1, 0.42, 0.2]],
    },
    cook_tannour: {
      fire: [["fire", -0.24, 0.44, -0.05, 0.34, 0.42, 0.5], ["fire", -0.36, 0.44, 0.02, 0.24, 0.3], ["glow", -0.24, 0.9, -0.05, 0.9, 0.7]], // prettier-ignore
      plume: [[-0.24, 1.0, -0.05, 0.46, 1.6, 0.34, 0.7]],
    },
    cook_spit: { plume: [[0, 1.5, 0.05, 0.3, 0.8, 0.2, 0.2]] },
    cook_sand: {
      fire: [["glow", -0.2, 0.08, 0.3, 0.9, 0.2]],
      plume: [[-0.42, 0.22, 0.1, 0.16, 0.5, 0.4], [-0.1, 0.22, -0.13, 0.16, 0.5, 0.4]], // prettier-ignore
    },
  };

  /** A point of a thing standing at (x, z) and turned by 0 or PI (the only turns a counter has) or anything else. */
  function turn(x, z, rot, px, pz) {
    const [c, s] = [Math.cos(rot), Math.sin(rot)];
    return { x: x + px * c + pz * s, z: z - px * s + pz * c };
  }

  /** Put one station into the world with its fire and smoke. `o`: { store: id of the stall it belongs to, c: colours }. */
  function station(B, ctx, name, x, y, z, rot, o) {
    P.Env.put(B, name, x, y, z, rot, o);
    const fx = FX[name];
    const K = (ctx.kitchen = ctx.kitchen || { fires: [], plumes: [], spits: [] });
    const store = o && o.store;
    if (name === "cook_spit") K.spits.push({ x, y: y + 0.92, z, store });
    if (!fx) return;
    (fx.fire || []).forEach(([kind, px, py, pz, w, h, flare]) =>
      K.fires.push({ kind, ...turn(x, z, rot, px, pz), y: y + py, w, h, flare, store }),
    );
    (fx.plume || []).forEach(([px, py, pz, w, rise, a, smoke]) =>
      K.plumes.push({ ...turn(x, z, rot, px, pz), y: y + py, w, rise, a, smoke, store }),
    );
  }

  /* ------------------------------------------------------------------------------- the counters people buy at ------------------------------------------------------------------------------- */

  /**
   * What stands on a counter, what the cook does there and what is handed over.
   * on: [station, place along the counter]; cook: the poses while cooking; at: where the cook stands to do it;
   * till: where a customer orders and pays; give: what the customer carries away; duo: one cooks and another serves.
   */
  const TRADES = {
    prata: { on: [["cook_griddle", -0.75], ["cook_till", 1.35]], cook: ["flip", "press"], at: -0.75, till: 1.05, give: "plate" }, // prettier-ignore
    lemak: { on: [["cook_lauk", -1.0], ["cook_rice", 0.6], ["cook_till", 1.6]], cook: ["scoop"], at: 0.35, till: 1.15, give: "plate" }, // prettier-ignore
    soto: { on: [["cook_soup", -1.3], ["cook_wok", 0.2], ["cook_till", 1.6]], cook: ["toss", "stir"], at: -0.05, till: 1.2, give: "plate" }, // prettier-ignore
    drinks: { on: [["cook_teh", -1.0], ["cook_kuih", 0.6], ["cook_till", 1.6]], cook: ["pull"], at: -0.9, till: 1.15, give: "tumbler" }, // prettier-ignore
    satay: { on: [["cook_satay", -0.9], ["cook_prep", 0.75], ["cook_till", 1.6]], cook: ["grill"], at: -0.9, till: 1.15, give: "plate" }, // prettier-ignore
    // the tents are narrower: one station and the till
    t_satay: { on: [["cook_satay", -0.55], ["cook_till", 1.0]], cook: ["grill"], at: -0.55, till: 0.95, duo: true, give: "plate" }, // prettier-ignore
    t_griddle: { on: [["cook_griddle", -0.6], ["cook_till", 0.98]], cook: ["press", "flip"], at: -0.7, till: 0.95, duo: true, give: "bag" }, // prettier-ignore
    t_wok: { on: [["cook_wok", -0.6], ["cook_till", 0.98]], cook: ["toss", "stir"], at: -0.6, till: 0.95, duo: true, give: "plate" }, // prettier-ignore
    t_fry: { on: [["cook_fry", -0.6], ["cook_till", 0.95]], cook: ["stir"], at: -0.8, till: 0.95, duo: true, give: "bag" }, // prettier-ignore
    t_steam: { on: [["cook_steamer", -0.9], ["cook_kuih", 0.6]], cook: ["scoop"], at: -0.6, till: 0.95, give: "bag" }, // prettier-ignore
    t_kuih: { on: [["cook_kuih", -0.65], ["cook_till", 0.98]], cook: ["scoop"], at: -0.6, till: 0.95, give: "bag" }, // prettier-ignore
    t_drinks: { on: [["cook_teh", -0.55], ["cook_till", 0.98]], cook: ["pull"], at: -0.5, till: 0.95, give: "tumbler" }, // prettier-ignore
    drinks_cold: {
      goods: "goods_drinks",
      on: [],
      cook: ["pull"],
      at: -0.3,
      till: 0.95,
      give: "tumbler",
    },
    t_bread: { on: [["cook_prep", -0.7], ["cook_till", 0.98]], cook: ["press"], at: -0.6, till: 0.95, duo: true, give: "bag" }, // prettier-ignore
    // the cafes of the shophouses: a worktop 2.6 m wide
    s_teh: { on: [["cook_teh", -0.6], ["cook_till", 1.05]], cook: ["pull"], at: -0.5, till: 0.98, give: "tumbler" }, // prettier-ignore
    s_kopi: { on: [["cook_teh", -0.6], ["cook_till", 1.05]], cook: ["pull", "wipe"], at: -0.5, till: 0.98, give: "tumbler" }, // prettier-ignore
    s_kuih: { on: [["cook_steamer", -0.85], ["cook_kuih", 0.35], ["cook_till", 1.1]], cook: ["scoop"], at: -0.6, till: 0.98, give: "plate" }, // prettier-ignore
    s_lauk: { on: [["cook_lauk", -0.6], ["cook_till", 1.05]], cook: ["scoop"], at: -0.4, till: 0.98, give: "plate" }, // prettier-ignore
    s_ice: { on: [], cook: ["scoop", "wipe"], at: -0.3, till: 0.6, give: "tumbler" },
    t_coffee: { on: [["cook_sand", -0.55], ["cook_till", 0.98]], cook: ["pull"], at: -0.4, till: 0.95, give: "tumbler" }, // prettier-ignore
  };

  const counters = new Map();
  /** The counters people are served at: { id, region, x, z (the counter's customer edge), s (+1 faces south), y, depth, ... }. */
  KQ.Counters = {
    add(c) {
      counters.set(c.id, c);
      return c;
    },
    get: (id) => counters.get(id),
    list: (region) => Array.from(counters.values()).filter((c) => !region || c.region === region),
  };

  /**
   * Fit a counter out and register it.
   * @param {object} o { id, region, trade, x (middle), z (the counter's customer edge), s (+1: customers to the south),
   *   top (worktop height), depth (counter depth), floor, store (whose hours count), uniform, colours }
   */
  function counter(B, ctx, o) {
    const t = TRADES[o.trade];
    const rot = o.s > 0 ? 0 : Math.PI;
    t.on.forEach(([name, u]) =>
      station(B, ctx, name, o.x + o.s * u, o.top, o.z - o.s * o.depth * 0.5, rot, { store: o.store, near: o.near }),
    ); // prettier-ignore
    return KQ.Counters.add(Object.assign({ kind: "food", t }, o));
  }

  /** The cooking of a canopied stall (stall_tent at x, z, its front bar on z, facing s), with its own opening hours. */
  function tent(B, ctx, o) {
    const s = o.s;
    const goods = TRADES[o.trade].goods;
    if (goods) P.Env.put(B, goods, o.x, o.floor, o.z, s > 0 ? 0 : Math.PI);
    const rec = KQ.Stores.add({ id: o.id, type: "tent", region: o.region, name: o.text, hours: o.hours || [9, 22.75], rect: rectOf(o) }); // prettier-ignore
    const piece = (kind, u, half, d0, d1) => rec.piece(kind, o.x + s * u - half, o.x + s * u + half, o.z - s * d0, o.z - s * d1); // prettier-ignore
    piece("counter", 0, 1.6, 0.45, 1.55);
    if (goods) piece(goods, 0, 1.4, 0.45, 1.55);
    TRADES[o.trade].on.forEach(([name, u]) => piece(name, u, 0.4, 0.55, 1.45));
    return counter(B, ctx, {
      duo: Boolean(TRADES[o.trade].duo),
      ...o,
      store: o.id,
      z: o.z - s * 0.45,
      depth: 1.1,
      top: o.floor + 1.0,
    });
  }

  /** Where a customer of counter `id` orders: in front of its till, `d` metres from the counter's edge. */
  function tillSpot(id, d) {
    const c = KQ.Counters.get(id);
    const rot = c.rot === undefined ? (c.s > 0 ? 0 : Math.PI) : c.rot;
    const [s, k] = [Math.sin(rot), Math.cos(rot)];
    return { x: c.x + k * c.t.till + s * d, z: c.z - s * c.t.till + k * d };
  }

  /** The ground a tent stands on. */
  function rectOf(o) {
    const back = o.z - o.s * 4.3;
    return { x0: o.x - 1.75, x1: o.x + 1.75, z0: Math.min(o.z, back), z1: Math.max(o.z, back) };
  }

  /** The turning chicken of every shawarma spit of the world, one instanced mesh; returns its per-frame update. */
  function spits(group, mats, list) {
    if (!list.length) return () => undefined;
    let mesh = null;
    P.Stream.whenSet("cook", group, function () {
      mesh = P.instanced(P.Env.geometry("cook_spit_meat"), mats.paint, list, {});
      mesh.name = "cookSpits";
      group.add(mesh);
    });
    let a = 0;
    return function (dt) {
      if (!mesh) return;
      a = (a + dt * 0.7) % (Math.PI * 2);
      list.forEach((p, i) => mesh.setMatrixAt(i, P.compose(p.x, p.y, p.z, a + i, 1, 1, 1)));
      mesh.instanceMatrix.needsUpdate = true;
    };
  }

  /** The moving part of all kitchens built so far; the returned object's update(dt, world state) runs every frame. */
  function finish(group, mats, ctx) {
    const k = ctx.kitchen || { fires: [], plumes: [], spits: [] };
    const fx = P.CookFx.build(group, k);
    const turnSpits = spits(group, mats, k.spits);
    return {
      update(dt, s) {
        const { minute, tier, rig } = s;
        fx.update({ dt, minute, tier, target: rig.target, night: rig.night });
        turnSpits(dt);
      },
      debug: fx.debug,
    };
  }

  P.Cook = { station, counter, tent, tillSpot, finish };
})((window.KQ = window.KQ || {}));
