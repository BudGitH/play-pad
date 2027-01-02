/* ============================================================================
 * FILE: crowd-service.js
 * PURPOSE: The people at every counter (G.CrowdService): customers who queue, order, pay, wait, carry their food to a
 *          table and eat, or look along the shelves of a shop and buy; a cook who really works the stove and steps
 *          over with the plate; and someone at the till who greets, takes the money and serves.
 * BUSINESS CONTEXT: PLAY-033 ("people viewing, buying food; stalls cooking, serving"). All are extras of the one
 *   instanced crowd kit. A neighbour of the cast who runs a stall takes the place at the till.
 * DEPENDENCIES: crowd-service-plan.js (where), KQ.Sim.Service (when), crowd-members.js (makeWay, sitOn, outfits),
 *   figures/service-poses.js, service-props.js, KQ.Stores (hours).
 * HOW TO TEST: tests/kampung-quest-shops.spec.mjs, tests/kampung-quest/service.test.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const SV = () => KQ.Sim.Service;
  const SC = () => KQ.Sim.Crowd;
  /** The fastest anyone hurries to where they should be (m/s). */
  const HURRY = 2.1;
  /** Seconds before the next in line moves up, by place from the counter. */
  const LAG = [0.4, 0.8, 1.2];
  /** The share of a counter's customers who come at the quietest hour it is open. */
  const QUIET = 0.5;

  const plans = new Map();

  /** Counters start their rounds at different moments; the time the hero was served in is left out of their round. */
  const clockOf = (p, clock) => (p.host ? p.host.clock : clock - p.lost) + SC().hash01(p.id) * 40;

  /**
   * The hero is the customer at a counter now (order-flow.js): its people do what second `t` of the round asks and
   * the other customers wait where they are; null ends it.
   */
  function host(p, t) {
    const { clock } = G.S.crowd;
    if (t === null) {
      if (p.host) p.lost = clock - p.host.clock;
      p.host = null;
    } else if (p.host) p.host.t = t;
    else p.host = { t, clock: clock - p.lost };
  }

  /** Every person of every counter as crowd slots: "service:<counter>:<who>:<number>". In steps. */
  function* build(world, seats) {
    plans.clear();
    const out = [];
    const counters = yield* G.ServicePlan.build(world, seats);
    counters.forEach((p) => {
      plans.set(p.id, Object.assign(p, { lost: 0, host: null }));
      const base = (who, i) => ({ id: "service:" + p.id + ":" + who + ":" + i, plan: p, serve: who, index: i, group: "service:" + p.id }); // prettier-ignore
      const work = { uniform: p.c.uniform || "#d9392b", cap: true, y: p.y };
      out.push({ ...base("cook", 0), kind: "keeper", ...p.staff.stove, ...work });
      if (p.c.duo) out.push({ ...base("till", 0), kind: "keeper", ...p.staff.till, ...work });
      const kind = p.c.kind === "shop" ? "shop" : "queue";
      for (let k = 0; k < p.n; k += 1) {
        const s = { ...base("guest", k), kind, heading: p.order.heading, y: p.y };
        out.push(Object.assign(s, spotOf(p, k, 0)));
      }
    });
    return out;
  }

  /** The neighbour of the cast who is at work at a counter now, or undefined. */
  const castAt = (C, id) => C.npcs.agents.find((A) => A.cook && !A.hidden && A.goal.stall === id);

  /** Is this person here at this minute? Staff while the counter is open; customers by how busy it is. */
  function active(C, slot, minute) {
    const rec = KQ.Stores.get(slot.plan.c.store);
    if (rec && !KQ.Stores.isOpen(rec, minute)) return false;
    if (slot.serve === "till") return !castAt(C, slot.plan.id);
    if (slot.serve === "cook") return true;
    const late = SC().late((minute % 1440) / 60);
    const busy = QUIET * late + (1 - QUIET) * SC().occupancy(slot.kind, minute);
    return SC().slotActive(slot.id, busy, minute);
  }

  /* ------------------------------------------------------------------------------- customers ------------------------------------------------------------------------------- */

  /** A stop's route and what happens at its end, for customer k at place i of the round. */
  function leg(p, k, i) {
    const q = p.queue.length;
    const home = p.homes[k % p.homes.length];
    if (i > q) return { path: home.out, stop: home, n: i - q - 1 };
    const stop = i === q ? p.order : p.queue[i];
    const prev = i ? p.queue[i - 1] : null;
    const path = prev ? [prev, stop] : home ? home.back : [stop];
    return { path, stop, n: 0 };
  }

  /** Where customer k should be at this moment: { x, z, heading, walk, stop, i, t }. */
  function spotOf(p, k, clock) {
    const { i, t, round } = SV().place(clockOf(p, clock), k, p.n);
    const { path, stop, n } = leg(p, k, i);
    const wait = i <= p.queue.length ? LAG[Math.min(LAG.length - 1, p.queue.length - i)] : 0;
    const d = n ? 1e6 : SV().WALK * Math.max(0, t - wait);
    const w = SV().along(path, d);
    const here = w.done ? { x: stop.x, z: stop.z, heading: stop.heading } : w;
    return { x: here.x, z: here.z, heading: here.heading, walk: !w.done, stop, i, n, t, round };
  }

  /** What a customer carries: nothing before it is served, then a plate, a cup or a bag. */
  function carries(p, at) {
    const got = at.i > p.queue.length || (at.i === p.queue.length && at.t > 11.7);
    return got ? p.c.t.give : null;
  }

  /** The pose of a customer standing at their stop. */
  function guestPose(p, m, at) {
    const act = at.stop.act;
    if (act === "order") return ORDER[SV().customer(at.t)];
    if (act === "look") return SV().browser(at.t);
    if (act === "queue") return m.phoner && at.t > 3 ? "phone" : "wait";
    return p.c.t.give === "tumbler" ? "sip" : "snack";
  }
  const ORDER = { wait: "wait", order: "order", pay: "pay", watch: "peek", take: "take" };

  /** Sit a customer on their stool with the plate in front of them. */
  function seatGuest(m, p, seat) {
    m.pose = SC().hash01(m.id + Math.floor(m.t / 9)) < 0.75 ? "eat" : "sit";
    m.sitting = seat;
    G.CrowdMembers.sitOn(m, seat);
    m.heading = seat.heading;
    m.floor = p.y;
    if (m.prop === "plate") {
      m.prop = "meal";
      m.held = { y: seat.table.top - m.y, z: 0.43 };
    }
  }

  /** Step one customer: go where the round wants them, then do what one does there. */
  function guest(m, dt, C, p) {
    const at = spotOf(p, m.slot.index, C.clock);
    m.prop = carries(p, at);
    m.held = null;
    m.sitting = null;
    const lag = follow(m, at, dt, C);
    m.y = C.world.heightAt(m.x, m.z);
    if (p.host && (at.walk || at.stop.act === "order")) return void (m.pose = "wait"); // the hero's turn
    if (at.walk || lag > 0.12) {
      m.pose = m.prop === "plate" ? "walkplate" : m.prop ? "walkbag" : "walk";
      m.rate = m.prop ? 1.1 : 0.95;
      return;
    }
    if (at.stop.act === "seat") {
      seatGuest(m, p, at.stop.seat);
      m.rate = G.CrowdMembers.rateOf(m.pose);
      return;
    }
    m.pose = guestPose(p, m, at);
    m.rate = G.CrowdMembers.rateOf(m.pose);
    G.CrowdMembers.makeWay(m, dt, C.others, C.world);
  }

  /** Walk toward the wanted place at a person's speed (never jump); returns how far it still is. */
  function follow(m, at, dt, C) {
    const d = U.dist(m.bx, m.bz, at.x, at.z);
    const far = d > 6; // the hero was away: nobody saw it
    const step = far ? d : Math.min(d, HURRY * dt);
    if (d > 1e-4) {
      m.bx += ((at.x - m.bx) / d) * step;
      m.bz += ((at.z - m.bz) / d) * step;
    }
    m.x = m.bx + m.ox;
    m.z = m.bz + m.oz;
    if (at.walk) G.CrowdMembers.makeWay(m, dt, C.others, C.world);
    m.heading = far ? at.heading : U.dampAngle(m.heading, at.heading, 9, dt);
    return d - step;
  }

  /* ------------------------------------------------------------------------------- behind the counter ------------------------------------------------------------------------------- */

  /** The customer who stands at the counter now, if they are really here. */
  function served(C, p) {
    if (p.host) return true;
    const n = p.n;
    const { i } = SV().place(clockOf(p, C.clock), 0, n);
    const k = (((p.queue.length - i) % n) + n) % n;
    const m = C.byId.get("service:" + p.id + ":guest:" + k);
    return m && !m.leaving ? m : null;
  }

  /** Seconds into the current step of a counter's round. */
  const second = (p, C) => (p.host ? p.host.t : SV().place(clockOf(p, C.clock), 0, p.n).t);

  /** Go to a place behind the counter: at a brisk walk, or at once when it was out of sight for a while. */
  function shift(m, x, z, dt) {
    const d = U.dist(m.x, m.z, x, z);
    const k = d > 3 || d < 1e-4 ? 1 : Math.min(1, (3.2 * dt) / d);
    m.x += (x - m.x) * k;
    m.z += (z - m.z) * k;
  }

  /** The prop that goes with each piece of work. */
  const TOOL = { press: "turner", toss: "wokwork", stir: "ladle", scoop: "scoop", pull: "pulltea", grill: "grillwork", flip: "dough", wipe: "cloth" }; // prettier-ignore

  /** What the cook is busy with at the moment: the trade's jobs take turns. */
  function job(p, C) {
    const list = p.c.t.cook;
    const k = Math.floor((C.clock + SC().hash01(p.id + "job") * 9) / 6.5);
    return list[k % list.length];
  }

  /** Step the cook: at the stove, on the way with the plate, or at the till when working alone. */
  function cook(m, dt, C, p) {
    const { stove, pass } = p.staff;
    const far = U.dist(stove.x, stove.z, pass.x, pass.z);
    const w = SV().cook(second(p, C), Boolean(served(C, p)), far, !p.c.duo);
    const full = w.what === "bring" || w.what === "serve" || w.what === "hand";
    shift(m, stove.x + (pass.x - stove.x) * w.u, stove.z + (pass.z - stove.z) * w.u, dt);
    const side = Math.atan2(pass.x - stove.x, pass.z - stove.z);
    const toTill = w.what === "hand" ? side : stove.heading;
    m.heading = U.dampAngle(m.heading, w.walk ? side + (w.walk < 0 ? Math.PI : 0) : toTill, 9, dt);
    m.pose = w.what === "cook" ? job(p, C) : (w.walk ? WALKS : TILLS)[w.what];
    if (m.pose === "stack") m.heading = U.dampAngle(m.heading, stove.heading + Math.PI, 14, dt); // at the shelves behind
    const give = p.c.t.give;
    m.prop = w.what === "cook" ? TOOL[m.pose] || null : full ? give : null;
    if (w.what === "serve" && second(p, C) > 11.7) m.prop = null;
    m.held = { y: p.c.top - p.y, z: p.c.depth * 0.5 + 0.33 };
  }
  const WALKS = { bring: "walkplate", walk: "walk" };
  const TILLS = { wait: "wait", nod: "nod", cashier: "cashier", bring: "take", serve: "serve", wipe: "wipe", hand: "take" }; // prettier-ignore

  /** Step the person at the till: greets, takes the money, turns for the plate, serves; tidies when nobody is there. */
  function till(m, dt, C, p) {
    const t = second(p, C);
    const what = SV().till(t, Boolean(served(C, p)));
    const { x, z, heading } = p.staff.till;
    m.x = x;
    m.z = z;
    const { stove } = p.staff;
    const toCook = Math.atan2(stove.x - x, stove.z - z);
    m.heading = U.dampAngle(m.heading, what === "bring" ? toCook : heading, 8, dt);
    m.pose = TILLS[what];
    const plate = (what === "bring" && t > 10.2) || (what === "serve" && t < 11.7);
    m.prop = plate ? p.c.t.give : TOOL[what] || null;
  }

  /** The pose of a cast neighbour who is at work at a counter (npc-agent.js), so the till's rhythm goes on. */
  function castPose(id) {
    const p = plans.get(id);
    const C = G.S.crowd;
    if (!p || !C) return "idle";
    const what = SV().till(second(p, C), Boolean(served(C, p)));
    return what === "wait" ? "idle" : TILLS[what];
  }

  /** Step anybody of a counter by dt (called by crowd-members.js). */
  function step(m, dt, C) {
    const p = m.slot.plan;
    m.t += dt;
    if (m.slot.serve === "guest") guest(m, dt, C, p);
    else {
      (m.slot.serve === "till" ? till : cook)(m, dt, C, p);
      m.y = p.y;
      m.rate = G.CrowdMembers.rateOf(m.pose);
    }
    m.phase = (m.phase + dt * m.rate) % 1;
    m.show = U.damp(m.show, m.leaving ? 0 : 1, 6, dt);
  }

  /** Before people are let in: every customer's slot moves to where they would be now. */
  function tick(C) {
    C.slots.forEach((s) => s.serve === "guest" && moveSlot(s, C.clock));
  }

  /** Move one customer's slot along the round. */
  function moveSlot(s, clock) {
    const at = spotOf(s.plan, s.index, clock);
    s.x = at.x;
    s.z = at.z;
    s.heading = at.heading;
  }

  G.CrowdService = { build, active, step, tick, castPose, host, castAt: (id) => castAt(G.S.crowd, id), plan: (id) => plans.get(id), plans }; // prettier-ignore
})((window.KQ = window.KQ || {}));
