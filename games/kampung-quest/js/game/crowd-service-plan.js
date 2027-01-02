/* ============================================================================
 * FILE: crowd-service-plan.js
 * PURPOSE: Works out where people stand, walk and sit at every counter of the register (G.ServicePlan): the queue,
 *          the spot to order at, a table or a place to stand and eat, the shelves to look at in a shop, and where
 *          the cook and the person at the till work. Made once, after the world is built.
 * BUSINESS CONTEXT: PLAY-033 ("people viewing, buying food; stalls cooking, serving"). Every spot and every walk
 *   between two spots is checked against the colliders, so nobody walks through a table.
 * DEPENDENCIES: KQ.Counters (world/cook.js, world/shop-room.js), crowd-zones.js (clear, segmentClear), KQ.Sim.Service.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const PI = Math.PI;
  const Z = () => G.CrowdZones;
  /** The body radius the walks are checked with (people turn their shoulders between two chairs). */
  const SLIM = 0.24;
  /** From the counter's edge to a customer's feet, and between two people in a queue (m). */
  const REACH = 0.6;
  const GAP = 0.78;
  /** From a stool to the place behind it where its guest stands up: clear of the stool, which is solid (m). */
  const OFF_STOOL = 0.74;

  /** The way a counter faces: its own `rot`, or south / north by its `s`. */
  const rotOf = (c) => (c.rot === undefined ? (c.s > 0 ? 0 : PI) : c.rot);

  /** World point of a counter: u along it (to the till), v away from it (negative = behind it). */
  function at(c, u, v) {
    const [s, k] = [Math.sin(rotOf(c)), Math.cos(rotOf(c))];
    return { x: c.x + k * u + s * v, z: c.z - s * u + k * v };
  }

  /** Heading of a customer facing the counter, and of the person behind it. */
  const facing = (c) => ({ in: rotOf(c) + PI, out: rotOf(c) });

  /** Can a person stand here? */
  const free = (world, p) => Z().clear(world, p.x, p.z, 0.28);
  /** Can a person walk these points one after the other? */
  function walkable(world, path) {
    for (let i = 1; i < path.length; i += 1) {
      const [a, b] = [path[i - 1], path[i]];
      if (!Z().segmentClear(world, a.x, a.z, b.x, b.z, SLIM)) return false;
    }
    return true;
  }

  /** The queue behind the one who orders: straight out from the counter, or along it where a table is in the way. */
  function queue(world, c, n) {
    const f = facing(c);
    const line = (du, dv, heading) => {
      const out = [];
      for (let i = 1; i <= n; i += 1)
        out.push({ ...at(c, c.t.till + du * i, REACH + dv * i), heading, act: "queue" });
      return out;
    };
    const straight = line(0, GAP, f.in);
    if (c.line !== "side" && straight.every((p) => free(world, p))) return straight;
    const side = line(GAP, 0, f.out - PI / 2).filter((p) => free(world, p));
    return side;
  }

  /** Is the walk from the counter to this place and back to the end of the queue open? Returns both, or null. */
  function trip(world, from, exit, place, tail) {
    const out = [from, exit, place];
    const back = [place, tail];
    if (walkable(world, out) && walkable(world, back)) return { out, back };
    const around = [place, exit, tail];
    return walkable(world, out) && walkable(world, around) ? { out, back: around } : null;
  }

  /** Free stools near the counter that one can walk to: the seat is kept for this counter's customers. */
  function seatsNear(world, seats, ways, n) {
    const { from, exit, tail } = ways;
    const near = seats
      .map((s) => ({ s, d: U.dist(s.x, s.z, exit.x, exit.z) }))
      .filter((e) => e.s.table && !e.s.taken && e.d < 8.5)
      .sort((a, b) => a.d - b.d);
    const out = [];
    near.forEach(({ s }) => {
      if (out.length >= n || out.some((o) => o.seat.table === s.table)) return;
      const len = Math.hypot(s.x - s.table.x, s.z - s.table.z) || 1;
      const off = OFF_STOOL / len;
      const step = { x: s.x + (s.x - s.table.x) * off, z: s.z + (s.z - s.table.z) * off };
      const t = free(world, step) && trip(world, from, exit, step, tail);
      if (t) out.push({ ...step, heading: s.heading, act: "seat", seat: s, ...t });
    });
    return out;
  }

  /** Two places to stand and eat, facing each other, out of the queue's way. */
  function pairNear(world, c, ways, used) {
    const { from, exit, tail } = ways;
    for (let v = 1.9; v < 5.6; v += 0.6)
      for (let k = 0; k < 14; k += 1) {
        const u = c.t.till + (k % 2 ? -1 : 1) * (1.5 + 0.45 * Math.floor(k / 2));
        const a = at(c, u - 0.45, v);
        const b = at(c, u + 0.45, v);
        if (used.some((q) => U.dist(q.x, q.z, a.x, a.z) < 1.7)) continue;
        if (!free(world, a) || !free(world, b)) continue;
        const [ta, tb] = [trip(world, from, exit, a, tail), trip(world, from, exit, b, tail)];
        if (!ta || !tb) continue;
        used.push(a, b);
        const h = Math.atan2(b.x - a.x, b.z - a.z);
        return [{ ...a, heading: h, act: "stand", ...ta }, { ...b, heading: h + PI, act: "stand", ...tb }]; // prettier-ignore
      }
    return [];
  }

  /** Where customers go with their food: stools if there are any, else a place to stand and eat; 3, 2 or 1 of them. */
  function homes(world, c, seats, ways, used) {
    const want = c.line === "side" ? 3 : 2;
    const sit = seatsNear(world, seats, ways, want);
    if (sit.length === want) return sit;
    const pair = pairNear(world, c, ways, used);
    return pair.length ? pair : sit.slice(0, 1);
  }

  /** The stops of a food counter: the queue from its end, the order, then one step for every place to eat. */
  function foodStops(world, c, seats, used) {
    const from = { ...at(c, c.t.till, REACH), heading: facing(c).in, act: "order" };
    const line = queue(world, c, 2);
    const tail = line[line.length - 1] || from;
    const exits = [at(c, c.t.till + 0.05, REACH + 0.72), at(c, c.t.till + 0.75, REACH + 0.6), at(c, c.t.till - 0.75, REACH + 0.6)]; // prettier-ignore
    const exit = exits[line.length && line[0].heading === from.heading ? 1 : 0];
    const ways = { from, exit: free(world, exit) ? exit : exits[2], tail };
    const list = homes(world, c, seats, ways, used);
    list.forEach((h) => h.seat && (h.seat.taken = "service:" + c.id));
    // everybody keeps their own place to eat, which works out when the round is a multiple of the places
    const spare = list.length ? (line.length + 1 + list.length) % list.length : 0;
    const wait = line.slice(0, line.length - spare).reverse();
    if (spare) list.forEach((h) => (h.back = h.back.slice(0, -1).concat(wait[0] || from)));
    return { queue: wait, order: from, homes: list };
  }

  /** The stops of a shop: the shelves to look at one after the other, the till, and the way out to the window. */
  function shopStops(world, c) {
    const u = [c.t.till, 0, -c.t.till].find((v) => free(world, at(c, v, REACH))); // past a lamp or a palm at the till
    const from = { ...at(c, u === undefined ? c.t.till : u, REACH), heading: facing(c).in, act: "order" }; // prettier-ignore
    if (c.order) Object.assign(from, c.order);
    const looks = c.looks.filter((p) => free(world, p)).map((p) => ({ act: "look", ...p }));
    return { queue: looks.slice(0, -1), order: from, homes: looks.slice(-1).map((p) => ({ ...p, out: [from, p], back: [p, looks[0]] })) }; // prettier-ignore
  }

  /** Where the people behind the counter work: the stove, the till, and which way they face. */
  function staff(c) {
    const behind = -(c.depth + 0.33);
    const spot = (u) => ({ ...at(c, u, behind), heading: facing(c).out });
    const till = spot(c.t.till - (c.duo ? 0.15 : 0));
    return { stove: spot(c.t.at), pass: spot(c.duo ? c.t.till - 0.95 : c.t.till), till };
  }

  /** The plan of one counter, or null when nobody could stand there. */
  function plan(world, c, seats, used) {
    const stops = c.kind === "shop" ? shopStops(world, c) : foodStops(world, c, seats, used);
    if (!free(world, stops.order)) return null;
    const n = stops.queue.length + 1 + stops.homes.length;
    return { id: c.id, c, n, ...stops, staff: staff(c), y: c.floor };
  }

  /**
   * Every counter's plan of this region, one a step (a generator that returns the list). `seats` is the shared seat
   * list (stools it uses are taken off it).
   */
  function* build(world, seats) {
    const used = [];
    const plans = [];
    for (const c of KQ.Counters.list(KQ.region === "haramain" ? "haramain" : "kampung")) {
      plans.push(plan(world, c, seats, used));
      yield;
    }
    return plans.filter(Boolean);
  }

  G.ServicePlan = { build, staff, at, facing };
})((window.KQ = window.KQ || {}));
