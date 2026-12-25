/* ============================================================================
 * FILE: crowd-play.js
 * PURPOSE: The crowd's children on the playground equipment (G.CrowdPlay): on the swings, the see-saw, the merry-go-
 *          round and a spring rider, up and down the slide in turn, hanging about on the climbing dome. When the hero
 *          takes a child's seat, the child steps aside and claps; when the hero is on the slide, the others wait.
 * BUSINESS CONTEXT: PLAY-033 (a playground that is played on). Drawn by the one instanced crowd kit.
 * DEPENDENCIES: play-ride.js, crowd-members.js (which hands over slots with `ride`), world/playground.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const M = () => KQ.Sim.PlayRide;
  const POSE = {
    swing: "swing",
    seesaw: "seesaw",
    wheel: "spin_sit",
    duck: "spring",
    boat: "spring",
  };
  /** Which seats children take: one swing, one end of the wheel and the duck stay free for the hero. */
  const FREE = { swing: (n) => n === 0, wheel: (n, s) => s === 0, duck: () => true };

  /** The children's slots of the region's playgrounds. */
  const slots = (world) => world.plays.flatMap(slotsOf);

  /** The children's slots of one playground: on its seats, two (or one each) on its slides, one on a climb. */
  function slotsOf(p) {
    const out = [];
    const add = (key, at, ride) =>
      out.push({
        id: "ride:" + p.name + ":" + key,
        kind: "play",
        x: at.x,
        z: at.z,
        heading: 0,
        ride: Object.assign({ p }, ride),
      });
    p.movers.forEach((m, i) =>
      m.kind.seats.forEach((_, s) => {
        if (FREE[m.id] && FREE[m.id](m.n, s)) return;
        add(m.id + ":" + m.n + ":" + s, KQ.WorldParts.Playground.seat(p, i, s), { i, s });
      }),
    );
    const all = Object.values(p.rides);
    const down = all.filter((r) => r.kind === "slide" && r.back);
    [0, 1].forEach((n) => {
      const r = down[n % down.length];
      if (r) add(r.id + ":" + n, p.use[r.id], { slide: n, r });
    });
    all.filter((r) => r.kind === "climb").forEach((r) => add(r.id, p.use[r.id], { r }));
    return out;
  }

  /** A child on a moving seat; steps aside while the hero has it. */
  function seated(m, C) {
    const { p, i, s } = m.slot.ride;
    const { id } = p.movers[i];
    if (G.PlayRide.heroOn(p, i, s)) return aside(m, p.use[id], C);
    G.PlayRide.kidOn(p, i, s);
    const q = KQ.WorldParts.Playground.seat(p, i, s);
    Object.assign(m, G.PlayRide.bodyAt(q, G.CrowdMembers.seatDrop(m)));
    m.pose = POSE[id];
    const st = G.PlayRide.state(p, i);
    if (st.kind !== "wheel") m.phase = st.phase / (Math.PI * 2);
    return true;
  }

  /** Standing by and clapping for whoever took the seat. */
  function aside(m, use, C) {
    m.x = use.x + 1.1;
    m.z = use.z + 0.5;
    m.y = C.world.heightAt(m.x, m.z);
    m.heading = U.headingTo ? U.headingTo(m, use) : Math.atan2(use.x - m.x, use.z - 1.3 - m.z);
    m.tilt = 0;
    m.pose = "clap";
    return false;
  }

  /** Round and round the slide: up, sit, down, off and back; waits at the foot while the hero slides. */
  function sliding(m, dt, C) {
    const { r, slide: n } = m.slot.ride;
    if (m.roundT === undefined) m.roundT = (n * M().TOTAL) / 2 + 1.5;
    const now = M().round(m.roundT);
    const wait = G.PlayRide.using(r) && now.leg === "back" && now.k > 0.88 - 0.3 * n;
    if (!wait) m.roundT += dt;
    const { leg, k } = M().round(m.roundT);
    const line = { up: r.up.concat(r.over || []), down: r.down, back: r.back }[leg];
    const face = M().along(r.down, 0.5).heading;
    if (line) {
      const at = M().along(line, k);
      Object.assign(m, { x: at.x, y: at.y, z: at.z, heading: at.heading, tilt: 0 });
      if (leg === "down") Object.assign(m, { heading: face, tilt: at.slope * 0.85 });
    } else {
      const at = leg === "sit" ? r.down[0] : r.off;
      Object.assign(m, { x: at.x, y: at.y, z: at.z, heading: face, tilt: 0 });
    }
    const climbing = r.climb === "climb" && k < 0.45;
    m.pose = { up: climbing ? "climb" : "walk", sit: "sit_legs", down: "slide", rest: "hop", back: wait ? "wait" : "walk" }[leg]; // prettier-ignore
    if (leg !== "up" && leg !== "down" && leg !== "sit") m.y = C.world.heightAt(m.x, m.z);
  }

  /** Up a bit, look around, down a bit: on the dome's far side from the hero's way up, on a net beside it. */
  function onClimb(m) {
    const { r } = m.slot.ride;
    const k = 0.42 + 0.3 * Math.sin(m.t * 0.35);
    const at = M().along(r.kid || r.up, k);
    if (r.kid) Object.assign(m, { x: at.x, y: at.y, z: at.z, heading: at.heading, tilt: 0 });
    // the same line, half-way round the dome
    else Object.assign(m, { x: 2 * r.x - at.x, y: at.y, z: 2 * r.z - at.z, heading: at.heading + Math.PI, tilt: 0 }); // prettier-ignore
    m.pose = "climb";
    m.rate = 0.9 * Math.abs(Math.cos(m.t * 0.35));
  }

  /** Step one child on the equipment by dt. */
  function step(m, dt, C) {
    m.t += dt;
    m.rate = G.CrowdMembers.rateOf(m.pose);
    const { ride } = m.slot;
    let own = false;
    if (ride.slide !== undefined) sliding(m, dt, C);
    else if (ride.r) onClimb(m);
    else own = seated(m, C);
    if (!own) m.phase = (m.phase + dt * m.rate) % 1;
    m.floor = ride.p.y; // where the soft shadow lies while the child is up in the air
    m.show = U.damp(m.show, m.leaving ? 0 : 1, 6, dt);
  }

  G.CrowdPlay = { slots, step };
})((window.KQ = window.KQ || {}));
