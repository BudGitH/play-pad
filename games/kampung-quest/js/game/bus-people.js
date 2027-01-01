/* ============================================================================
 * FILE: bus-people.js
 * PURPOSE: The people of the town bus at its stop: 1-3 passengers get up, walk to the front door and step out
 *          onto the pavement (handed to the crowd walkers); once they are out, 1-3 people waiting at the stop walk
 *          up to the same door, step in and sit down. Seated people are drawn in the windows by vehicle-occupants.js.
 * BUSINESS CONTEXT: AC-P26 (features/kampung-quest-playability/requirements.md). Owner request "you will see people in the bus, people entering the bus, leaving the bus".
 *   Counts are chosen by the pure rule KQ.Sim.Traffic.boarding and are visible in __kq.vehicles().bus.
 * HOW IT FITS: bus.js calls plan(B) when the bus stops and step(B) every frame while it dwells; the bus waits
 *   (a few seconds at most) for anyone still walking up. Everyone steps out and in politely, nobody is pushed.
 * DEPENDENCIES: bus.js (the model: G.Bus.model()), vehicle-occupants.js, crowd-walkers.js (adopt, redirect),
 *   vehicle-rig.js, KQ.Sim.Traffic.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  /** When (seconds into the stop) each person starts: getting off first, getting on once they are out. */
  const OFF_AT = 0.9;
  const ON_AT = 1.5;
  /** The way through the bus is along this line (lateral m), between the poles. */
  const AISLE = 0;
  const GAP = 0.9;
  /** After this many seconds of the stop nobody sets off for the door any more, but for the first one (s). */
  const LATEST = 9;
  const S = () => G.S;

  /** The pavement spot outside the front door, in the world. */
  function outsideOf(m) {
    return G.Rig.toWorld(m.B.car, m.OUTSIDE, 0, m.DOOR);
  }

  /** Is the straight way from a to b free? The first bit does not count while it is taken: the bench he sits on. */
  function free(a, b) {
    const n = Math.max(1, Math.ceil(U.dist(a.x, a.z, b.x, b.z) / 0.2));
    let up = false;
    for (let i = 0; i <= n; i += 1) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const z = a.z + ((b.z - a.z) * i) / n;
      const clear = G.CrowdZones.clear(S().world, x, z, 0.25);
      if (up && !clear) return false;
      up = up || clear;
    }
    return up;
  }

  /** Where the kerb itself is taken (the post of a crossing), they walk this far in from it (m). */
  const INSIDE = 0.9;

  /** The way of a waiting person to the door: straight, or to the kerb first and along it. Null: something is in the way. */
  function wayTo(p, to) {
    const door = { x: to.x, z: to.z };
    const along = (z) => [{ x: p.x, z }, { x: to.x, z }, door];
    const ways = [
      [door],
      [{ x: p.x, z: to.z }, door],
      along(to.z + Math.sign(p.z - to.z) * INSIDE),
    ];
    return ways.find((way) => way.every((at, i) => free(i ? way[i - 1] : p, at))) || null;
  }

  /** Crowd people waiting at the stop, close enough to walk to the door in time and with a free way there. */
  function waitingNow(m) {
    const C = S().crowd;
    if (!C) return [];
    const at = outsideOf(m);
    return C.members.filter(
      (p) =>
        p.kind === "bus" &&
        !p.walker &&
        !p.gone &&
        !p.leaving &&
        p.show > 0.6 &&
        U.dist(p.x, p.z, at.x, at.z) < m.BOARD_REACH &&
        wayTo(p, at) !== null,
    );
  }

  /** Plan the stop: who gets off (by their seat) and who gets on, as timed events. */
  function plan(B) {
    const m = G.Bus.model();
    const car = m.B.car;
    const waiting = waitingNow(m);
    const seats = G.Occupants.seatsOf(car).filter((s) => s.kind === "bus").length;
    const n = KQ.Sim.Traffic.boarding(
      G.Occupants.rng,
      G.Occupants.riders(car),
      waiting.length,
      seats,
    );
    B.waitingSeen = waiting.length;
    B.plan = [];
    for (let i = 0; i < n.off; i += 1) B.plan.push({ at: OFF_AT + i * GAP, type: "off" });
    for (let i = 0; i < n.on; i += 1) B.plan.push({ at: ON_AT + i * GAP, type: "on" });
    B.pending = n.on;
    B.sent = 0; // how many of them have set off
    B.coming = []; // who is on the way to the door: { p, idx }
  }

  /** Somebody on the way who gave up (held up by a bicycle, say, and gone since): the bus does not wait for them. */
  function dropLost(B) {
    (B.coming || []).filter((c) => c.p.leaving).forEach((c) => settle(B, c.idx));
  }

  /** One of those who set off is aboard, or never will be: the seat is no longer kept for them. */
  function settle(B, idx) {
    B.coming = B.coming.filter((c) => c.idx !== idx);
    B.reserved = (B.reserved || []).filter((i) => i !== idx);
    B.pending = Math.max(0, B.pending - 1);
  }

  /** Fire the events that are due (the doors must be open enough to step through). */
  function step(B) {
    dropLost(B);
    if (!B.plan.length || B.doors < 0.6) return;
    const m = G.Bus.model();
    while (B.plan.length && B.plan[0].at <= B.elapsed) {
      if (B.plan[0].type === "on" && B.leaving > 0) return; // one door: first out, then in
      const ev = B.plan.shift();
      if (ev.type === "off") alight(m);
      else board(m);
    }
  }

  /** The way from a seat out through the door: aisle, door, pavement. Points are {lat, z, y} in the bus frame. */
  function outPath(m, seat) {
    const f = G.Occupants.BUS_FLOOR;
    return [
      { lat: seat.x, z: seat.z, y: f },
      { lat: AISLE, z: seat.z, y: f },
      { lat: AISLE, z: m.DOOR - 0.6, y: f },
      { lat: 0.8, z: m.DOOR, y: f },
      { lat: 1.25, z: m.DOOR, y: f },
      { lat: m.OUTSIDE, z: m.DOOR, y: 0 },
    ];
  }

  /** The way from the pavement in through the door to a seat. */
  function inPath(m, seat) {
    const f = G.Occupants.BUS_FLOOR;
    return [
      { lat: m.OUTSIDE, z: m.DOOR, y: 0 },
      { lat: 1.25, z: m.DOOR, y: f },
      { lat: 0.8, z: m.DOOR, y: f },
      { lat: AISLE, z: m.DOOR - 0.6, y: f },
      { lat: AISLE, z: seat.z, y: f },
      { lat: seat.x, z: seat.z, y: f },
    ];
  }

  /** One passenger gets up and walks out; at the pavement they join the crowd. */
  function alight(m) {
    const car = m.B.car;
    const entry = G.Occupants.takeRiders(car, 1)[0];
    if (!entry) return;
    const seat = G.Occupants.seatsOf(car)[entry.seat];
    m.B.leaving += 1;
    G.Occupants.walkIn(car, entry.person, outPath(m, seat), m.WALK, function (person, at) {
      const C = S().crowd;
      m.B.leaving = Math.max(0, m.B.leaving - 1);
      if (C) G.CrowdWalkers.adopt(C, person.outfit, at.x, at.z);
      m.B.alighted += 1;
    });
  }

  /** A seat nobody sits in (a passenger seat; the driver's is never given away). */
  function freeSeat(m) {
    const car = m.B.car;
    const taken = m.B.reserved || (m.B.reserved = []);
    const free = G.Occupants.freeSeats(car, "bus").filter((i) => taken.indexOf(i) === -1);
    return free.length ? free[Math.floor(G.Occupants.rng() * free.length)] : -1;
  }

  /** A waiting person walks up to the front door; on arrival they step in and sit down. Too late: the next bus. */
  function board(m) {
    const waiting = waitingNow(m);
    const idx = freeSeat(m);
    const late = m.B.elapsed > LATEST && m.B.sent > 0;
    if (!waiting.length || idx < 0 || late) {
      m.B.pending = Math.max(0, m.B.pending - 1);
      return;
    }
    const to = outsideOf(m);
    const p = waiting.sort(
      (a, b) => U.dist(a.x, a.z, to.x, to.z) - U.dist(b.x, b.z, to.x, to.z),
    )[0];
    m.B.reserved.push(idx);
    m.B.sent += 1;
    m.B.coming.push({ p, idx });
    G.CrowdWalkers.redirect(S().crowd, p, wayTo(p, to), () => arrive(m, p, idx));
  }

  /** The waiting person is at the door: they leave the crowd and walk in. */
  function arrive(m, p, idx) {
    const B = m.B;
    if (!B.coming.some((c) => c.p === p)) return; // that stop is over: they go on their way
    if (B.state !== "stop") return settle(B, idx); // the bus has gone (crowd-walkers lingers and re-routes them)
    B.coming = B.coming.filter((c) => c.p !== p); // at the door: from here on they get in
    p.leaving = true;
    p.show = 0;
    p.gone = true;
    const person = G.Occupants.personFrom(p.outfit);
    const seat = G.Occupants.seatsOf(B.car)[idx];
    G.Occupants.walkIn(B.car, person, inPath(m, seat), m.WALK, function () {
      G.Occupants.seat(B.car, person, idx);
      settle(B, idx);
      B.boarded += 1;
    });
  }

  G.BusPeople = { plan, step };
})((window.KQ = window.KQ || {}));
