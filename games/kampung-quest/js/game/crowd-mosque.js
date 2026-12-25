/* ============================================================================
 * FILE: crowd-mosque.js
 * PURPOSE: People at the kampung's mosques (G.CrowdMosque). In the big mosque: rows behind the first saf that fill
 *          before each prayer, pray in step with the neighbours and empty again, and readers with a Quran at every
 *          hour. At every mosque: people who walk there from the streets around, go in, and come out afterwards.
 * BUSINESS CONTEXT: PLAY-044: the mosque is always open, and people stream in for the evening prayers.
 * HOW IT WORKS: who is there when is pure (js/sim/mosque-day.js). A row place is a slot of the crowd
 *   (`slot.mosque`); somebody who walks in takes the next free place under their own face, and stands up from it to
 *   walk home. The two mosques whose hall is a closed building take people in at the door.
 * DEPENDENCIES: crowd-walkers.js, crowd-members.js, crowd-zones.js, npc-goals.js (the cast's places), npc-agent.js.
 * HOW TO TEST: tests/kampung-quest-mosque.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const DAY = () => KQ.Sim.MosqueDay;
  const QIBLA = -Math.PI / 2;
  /** The most places used in the hall and the most people on their way there at once, by quality tier. */
  const ROOM = { low: 24, med: 42, high: 60 };
  const STREAM = { low: 6, med: 10, high: 14 };
  /** People are sent on their way while the hero is this near (m) to a mosque. */
  const NEAR = 75;
  /** Worshippers set out at least this far from the gate. */
  const FROM = 22;
  /** The rows behind the first saf: x of each, the first z, places SIDE apart (shoulder to shoulder). */
  const ROWS = { xs: [-42.6, -40.2, -37.8, -35.4], z0: -33.4, side: 0.8, n: 15 };
  /** The aisle just south of the rows, inside the men's door, and the one inside the women's. */
  const AISLE = { men: { x: -33.6, z: -32 }, women: { x: -38, z: -20.75 } };
  /** Readers' places [x, z]: by the bookshelf, at the back wall and at a pillar; the last two in the women's part. */
  const READERS = [[-34.3, -42.6], [-50.6, -38.4], [-34.2, -28.2], [-50.6, -42.6], [-43.2, -28], [-33.4, -23.4], [-34.6, -21.8]]; // prettier-ignore

  /** The mosques: where the walk ends (`poi`) and the door people go in by. The first has an open hall. */
  const MOSQUES = [
    { poi: "mosque_gate", men: "mosque_hall", women: "mosque_hall_women", hall: true },
    { poi: "masjid_gelam", door: { x: 248.1, z: 30 } },
    { poi: "masjid_pasir", door: { x: 875, z: -17.1 } },
  ];

  const tierOf = (C, table) => table[C.tier] || table.med;

  /** Clothes for the mosque: covered, a songkok or kopiah for the men, a tudung for the women. */
  function dressed(o, seed) {
    const draw = U.rng(U.hash(seed + ":mosque"));
    o.long = true;
    o.shorts = false;
    if (o.female) {
      const white = draw() < 0.35;
      o.skirt = true;
      if (white) o.top = o.legs = "#f4f1e8";
      else o.legs = o.top;
      if (!/^tudung/.test(o.head))
        o.headColour = white ? "#fbfaf5" : KQ.Sim.Crowd.shade(o.top, 0.2);
      o.head = o.kid ? "tudung_kid" : "tudung";
      return o;
    }
    const songkok = draw() < 0.55;
    o.head = songkok ? "songkok" : "kopiah";
    o.headColour = songkok ? "#1c1c22" : "#fbfaf5";
    if (draw() < 0.4) o.top = "#f4f1e8";
    return o;
  }

  /** The outfit of the person at a place in the hall. */
  function outfit(slot, seed) {
    const r = KQ.Sim.Crowd.hash01(seed + ":age");
    const kid = slot.row && r < 0.14; // whoever reads alone, also at night, is grown up
    const role = kid ? "kid" : r < 0.4 ? "elder" : "adult";
    return dressed(KQ.Sim.Crowd.outfit(seed, role, slot.female), seed);
  }

  /** One place in the hall. */
  function place(world, id, x, z, more) {
    const base = { id: "mosque:" + id, kind: "mosque", mosque: true, x, z, heading: QIBLA };
    return Object.assign(base, { y: world.heightAt(x, z) }, more);
  }

  /** Every place in the hall that is free ground: the rows (men, women) and the readers. */
  function slots(world, npcSlots) {
    if (KQ.region === "haramain") return [];
    const free = (x, z, r) => G.CrowdZones.clear(world, x, z, r);
    const men = [];
    ROWS.xs.forEach(function (x) {
      for (let k = 0; k < ROWS.n; k += 1) {
        const z = ROWS.z0 - k * ROWS.side;
        if (free(x, z, 0.55)) men.push({ x, z });
      }
    });
    // the women's part is small: the neighbours have its first places, the crowd its last ones
    const women = npcSlots.women.slice(G.NpcGoals.WOMEN_KEPT);
    const row = (list, name, female) =>
      list.map((p, rank) =>
        place(world, name + ":" + rank, p.x, p.z, { row: true, rank, n: list.length, female }),
      );
    const readers = READERS.filter((p) => free(p[0], p[1], 0.35)).map((p, i) =>
      place(world, "read:" + i, p[0], p[1], {
        reader: i,
        female: p[1] > -25,
        room: free(p[0] - 0.7, p[1], 0.5), // to bow down in front of them
      }),
    );
    return row(men, "men", false).concat(row(women, "women", true), readers);
  }

  /** How many of a row's places this tier uses. */
  const roomOf = (C, s) => Math.min(s.n, s.female ? 8 : tierOf(C, ROOM));

  /** Is somebody at this place now? */
  function active(C, s, minute) {
    if (!s.row) return DAY().readerHere(s.reader, minute);
    if (s.kept || s.rank >= roomOf(C, s)) return false; // kept: somebody is on the way to it
    return DAY().placeTaken(s.id, s.rank, roomOf(C, s), minute);
  }

  /** What a person at a place does: read, sit and wait, or pray in step with everybody. */
  function step(m, dt, C) {
    const s = m.slot;
    const phase = DAY().state(C.lastMinute).phase;
    const prayer = phase === "pray";
    const praying = prayer && (s.row || s.room);
    const reads = !prayer && (!s.row || (!m.kid && KQ.Sim.Crowd.hash01(m.id) < 0.25)); // nobody reads on beside the rows
    m.pose = praying ? G.NpcAgent.prayPose() : reads ? "quran" : "julus";
    m.prop = reads ? "quran" : null;
    m.rate = 0.12;
    m.heading = U.dampAngle(m.heading, s.heading, 6, dt);
  }

  /** The way from the door of the hall to a place, along the aisle and the gap behind its row. */
  function wayIn(s) {
    const a = s.female ? AISLE.women : AISLE.men;
    const gap = s.x + 1.15;
    return [a, { x: gap, z: a.z }, { x: gap, z: s.z }, { x: s.x, z: s.z }];
  }

  /** The next free place for somebody who comes in: the front-most of the tier's places. */
  function nextPlace(C, female) {
    return C.slots.find(
      (s) => s.row && s.female === female && s.rank < roomOf(C, s) && !C.byId.has(s.id) && !s.kept,
    );
  }

  /** A walker reached a place: they become the person who has it. */
  function settle(C, w, s) {
    s.kept = false;
    w.gone = true;
    const at = C.members.indexOf(w);
    if (at === -1) return;
    C.byId.delete(w.id);
    if (C.byId.has(s.id)) return void C.members.splice(at, 1);
    const m = G.CrowdMembers.create(s, 0, true);
    Object.assign(m, { outfit: w.outfit, kid: w.kid, scale: w.scale, x: w.x, z: w.z });
    m.heading = w.heading;
    C.members[at] = m;
    C.byId.set(m.id, m);
  }

  /** Go through the hall's door to a place; with every place taken, turn round and go home. */
  function enterHall(C, w) {
    const s = nextPlace(C, Boolean(w.outfit.female));
    if (!s || DAY().state(C.lastMinute).phase === "leave") return void (w.toMosque = false);
    s.kept = true;
    w.place = s;
    G.CrowdWalkers.goOn(w, wayIn(s), (m) => settle(C, m, s));
  }

  /** Go in at the door of a closed hall: out of sight behind it. */
  function goIn(w) {
    w.gone = true;
    w.leaving = true;
  }

  /** The mosque of this world the hero is near to, or null. */
  function nearby(C, hero) {
    const poi = (q) => C.world.pois[q.poi];
    return (
      MOSQUES.find((q) => poi(q) && U.dist(poi(q).pos.x, poi(q).pos.z, hero.x, hero.z) < NEAR) ||
      null
    );
  }

  /** Cut a route at the hall's door: the last points lead across the rows. */
  function toDoor(path, female) {
    const inside = (p) => (female ? p.z < -19.5 && p.z > -46 && p.x < -34 : p.x < -32.6);
    const k = path.findIndex(inside);
    return k > 0 ? path.slice(0, k) : path;
  }

  /** Send one group from a street out of sight to the mosque. */
  function send(C, q, hero, room) {
    const gate = C.world.pois[q.poi].pos;
    const far = (n) => U.dist(n.x, n.z, gate.x, gate.z) > FROM;
    const make = (w) => {
      dressed(w.outfit, w.id);
      w.prop = null;
      w.toMosque = true;
      const poi = q.hall ? (w.outfit.female ? q.women : q.men) : q.poi;
      return C.world.pois[poi].node;
    };
    return G.CrowdWalkers.spawnTo(C, hero, { type: "worshipper", far, make, room }).map((w) => {
      if (q.hall) w.path = toDoor(w.path, w.outfit.female);
      else w.path = w.path.concat([q.door]);
      w.onArrive = q.hall ? (m) => enterHall(C, m) : goIn;
      return w;
    });
  }

  /** One person comes out of the door of a closed hall and walks home. */
  function comeOut(C, q) {
    const id = "out:" + C.serial;
    const o = dressed(KQ.Sim.Crowd.outfit(id, "adult"), id);
    const w = G.CrowdWalkers.adopt(C, o, q.door.x, q.door.z);
    if (w) Object.assign(w, { show: 0.05, fromMosque: true });
  }

  /** Twice a second: keep the stream at the gate going. Returns the new walkers. */
  function stream(C, hero, minute, room) {
    const q = KQ.region === "haramain" ? null : nearby(C, hero);
    if (!q || room < 1) return [];
    const flow = DAY().flow(minute);
    const cap = tierOf(C, STREAM);
    const count = (key) => C.members.filter((m) => m[key] && !m.leaving).length;
    if (!q.hall && count("fromMosque") < Math.floor(cap * flow.out) && C.rng() < 0.35)
      comeOut(C, q);
    if (count("toMosque") >= Math.ceil(cap * flow.in)) return [];
    return send(C, q, hero, room);
  }

  /** The prayer is over for this person: up, out through the door and home. False when they stay for now. */
  function getUp(C, m, hero) {
    const s = m.slot;
    if (!s.row || U.dist(m.x, m.z, hero.x, hero.z) > NEAR) return false;
    const door = s.female ? AISLE.women : AISLE.men;
    const out = wayIn(s).reverse().slice(1);
    const w = G.CrowdWalkers.adopt(C, m.outfit, door.x, door.z);
    if (!w) return false; // no room on the streets just now: they stay seated
    C.byId.delete(m.id);
    C.members.splice(C.members.indexOf(m), 1);
    Object.assign(w, { x: m.x, z: m.z, y: m.y, heading: m.heading, path: out.concat(w.path) });
    Object.assign(w, { fromMosque: true, rising: true });
    return true;
  }

  /** Free the places kept for people who never arrived. */
  function tidy(C) {
    const on = new Set(C.members.map((m) => m.place).filter(Boolean));
    C.slots.forEach((s) => s.kept && !on.has(s) && (s.kept = false));
  }

  G.CrowdMosque = { slots, active, outfit, step, stream, getUp, tidy, MOSQUES };
})((window.KQ = window.KQ || {}));
