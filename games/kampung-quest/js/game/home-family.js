/* ============================================================================
 * FILE: home-family.js
 * PURPOSE: The people who live in the hero's home (G.HomeFamily): Ibu, Ayah and little Adik in the kampung
 *          flat, Umm and Abu in the Makkah flat. They are built the first time the hero steps in (humanoid
 *          figures from figures/home-cast.js, inside the home's own group, so they cost nothing in the
 *          street), follow the day (`Sim.HomeLife`: breakfast 07:00, lunch after Zohor, dinner after Maghrib;
 *          otherwise the sofa, a cushion, the Qur'an, the kitchen), walk between places, sit on their own seats
 *          and eat with the same right-hand bite loop and pooled props as the hero (`G.Dine`). Say hi works
 *          with them (the salaam, a wave).
 * BUSINESS CONTEXT: "make NPCs eat at home too" (features/kampung-quest-homes/notes-interactions.md).
 * DEPENDENCIES: home.js (enter / leave / update), world/home.js (spots.meal), dine.js, sim/home-life.js,
 *   collide.js, say-hi.js, greetings.js, figures (build, Animator, seatDrop).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const F = () => KQ.Figures;
  const SPEED = 1.15;
  const RADIUS = 0.28;
  const PLAN_EVERY = 0.6;
  /** How close the hero must be to say hi to somebody at home. */
  const REACH = 2.4;
  /** The crossing point of the living area every route goes through (local to the flat, see world/home.js). */
  const HUB = { x: 9.0, z: -4.4 };
  /** Which seat of the table each member likes best (indices into meal.seats), and the sofa / cushion slot. */
  const LIKES = {
    home_ibu: { seat: [0, 1, 2, 3, 4], rest: 0 },
    home_ayah: { seat: [1, 0, 3, 2, 4], rest: 1 },
    home_adik: { seat: [2, 3, 4, 1, 0], rest: 2 },
    home_umm: { seat: [0, 1, 2, 3], rest: 0 },
    home_abu: { seat: [1, 0, 3, 2], rest: 1 },
  };
  const ROLE = {
    home_ibu: "ibu",
    home_ayah: "ayah",
    home_adik: "adik",
    home_umm: "umm",
    home_abu: "abu",
  };
  const F0 = { home: null, members: [], t: 0, plan: 0, book: null };

  /** The home the family lives in, with its meal places (null in a world without a home). */
  const homeOf = () => (G.Home && G.Home.available() ? G.Home.home() : null);

  /** Prayer times in minutes since midnight, for `Sim.HomeLife`. */
  function times() {
    const T = KQ.PRAYER_TIMES;
    const p = KQ.Sim.Clock.parseHHMM;
    return { zohor: p(T.zohor), maghrib: p(T.maghrib) };
  }

  /** Make one member: the figure in the home's group, its animator and its place on the floor. */
  function make(home, id) {
    const group = F().build(id);
    group.name = "home-" + id;
    home.group.add(group);
    F().mergeRig(group);
    const rig = group.userData.rig;
    const m = {
      id,
      name: F().CAST[id].name,
      role: ROLE[id],
      kid: Boolean(F().CAST[id].kid),
      group,
      rig,
      anim: F().Animator(rig),
      x: 0,
      y: 0,
      z: 0,
      heading: 0,
      path: [],
      goal: null,
      act: "",
      pose: "idle",
      seat: null,
      dine: null,
      sit: 0,
      stuck: 0,
      wave: 0,
    };
    G.Greetings.setActor(id, () => where(m));
    return m;
  }

  /** Where a bubble over a member goes. */
  function where(m) {
    return { x: m.x, y: m.y, z: m.z, head: (m.kid ? 0.82 : 1.0) * (m.pose === "sit" ? 0.75 : 1) };
  }

  /** Build the family of this home once (on the first visit) and register their Say hi entries. */
  function build(home) {
    if (home.family) return home.family;
    const ids = (F().HOME_FAMILY && F().HOME_FAMILY[home.kind]) || [];
    home.family = ids.filter((id) => F().CAST[id]).map((id) => make(home, id));
    return home.family;
  }

  /** Local-to-world of the hub (the home's own origin). */
  function hubOf(home) {
    return { x: HUB.x + home.origin.x, z: HUB.z + home.origin.z };
  }

  /** The place for an activity: { x, y, z, heading, pose?, seat?, approach?, book? } or a standing spot. */
  function placeFor(home, m, act) {
    const meal = home.spots.meal;
    const like = LIKES[m.id];
    if (act === "eat") return seatSpot(meal.seats, m, like.seat);
    if (act === "kitchen") return standSpot(meal.kitchen, m);
    const list = meal.sofa.length ? meal.sofa : meal.cushion;
    const at = list[(like.rest + (act === "quran" ? 1 : 0)) % list.length];
    return Object.assign(frontApproach(at, home), { seat: at, book: act === "quran" });
  }

  /** The first free seat from a member's list of favourites, taken for them. */
  function seatSpot(seats, m, order) {
    const free = order.map((i) => seats[i]).filter(Boolean);
    const own = free.find((s) => s.taken === m.id) || free.find((s) => !s.taken);
    if (!own) return null;
    own.taken = m.id;
    return { seat: own, book: false };
  }

  /** A spot at the kitchen counter, a little apart for each member. */
  function standSpot(k, m) {
    const off = m.role === "adik" ? 0.8 : m.role === "ayah" ? -0.7 : 0;
    return { stand: { x: k.x + off, z: k.z, heading: k.heading } };
  }

  /** A sofa or cushion seat is entered from the front: the approach point 0.85 m ahead of the seat. */
  function frontApproach(seat) {
    seat.approach = {
      x: seat.x + Math.sin(seat.heading) * 0.85,
      z: seat.z + Math.cos(seat.heading) * 0.85,
    };
    return {};
  }

  /**
   * The way to a seat: the hub, a point out to the side of the seat's approach (so nobody cuts across the
   * chairs and the table, which have colliders), then the approach itself.
   */
  function routeToSeat(home, s) {
    const hub = hubOf(home);
    const a = s.approach || {
      x: s.x - Math.sin(s.heading) * 0.7,
      z: s.z - Math.cos(s.heading) * 0.7,
    };
    const side = Math.sign(hub.x - a.x) || -1;
    const out = {
      x: a.x + Math.cos(s.heading) * side * 1.8,
      z: a.z - Math.sin(s.heading) * side * 1.8,
    };
    return [hub, out, a];
  }

  /** The way from the member's place to a spot. */
  function routeTo(home, m, spot) {
    if (spot.stand) return [hubOf(home), { x: spot.stand.x, z: spot.stand.z }];
    return routeToSeat(home, spot.seat);
  }

  /** Free whatever the member holds (a seat, a meal, the book) before they go elsewhere. */
  function letGo(m) {
    if (m.dine) G.Dine.end(m.dine);
    m.dine = null;
    if (m.seat && m.seat.taken === m.id) m.seat.taken = null;
    m.seat = null;
    showBook(m, false);
  }

  /** A closed Qur'an in the lap of a member who is reading (one pooled prop for the home). */
  function showBook(m, on) {
    const h = F0.home;
    if (!on) {
      if (m.book) F().Props.release(m.book);
      m.book = null;
      return;
    }
    if (m.book || !h) return;
    m.book = F().Props.acquire("book");
    h.group.add(m.book);
  }

  /** Decide what a member does now; a change sends them off to the new place. */
  function replan(home, m, act, snap) {
    if (m.act === act && m.goal) return;
    letGo(m);
    const spot = placeFor(home, m, act);
    if (!spot) return;
    m.act = act;
    m.goal = spot;
    m.seat = spot.seat && !spot.stand ? spot.seat : null;
    if (m.seat && !m.seat.taken) m.seat.taken = m.id;
    m.path = routeTo(home, m, spot);
    if (snap) snapTo(m);
  }

  /** Put a member at their goal at once (the first frame inside the home). */
  function snapTo(m) {
    const g = m.goal;
    const at = g.stand || g.seat;
    const fit = g.stand ? null : fitOf(m, g.seat);
    m.x = fit ? fit.x : at.x;
    m.z = fit ? fit.z : at.z;
    m.y = fit ? fit.y : 0;
    m.heading = at.heading;
    m.path = [];
    m.sit = g.stand ? 0 : 1;
    m.pose = g.stand ? "idle" : g.seat.pose || "sit";
    settled(m);
  }

  /** Where the figure's origin goes to sit on a seat: hips on the top, back at the backrest (measured from the body). */
  function fitOf(m, seat) {
    return F().SeatFit.at(m.rig, seat, seat.pose || "sit");
  }

  /** The member has reached their goal: sit (or stand) and, at the table, start eating. */
  function settled(m) {
    const g = m.goal;
    if (!g) return;
    m.anim.play(m.pose, 0.3);
    if (g.stand) return;
    if (g.book) {
      showBook(m, true);
      placeBook(m);
    }
    if (m.act === "eat" && !m.dine && g.seat.table) startMeal(m);
  }

  /** The book lies on the lap of a reader (world position, flat). */
  function placeBook(m) {
    if (!m.book) return;
    m.book.position.set(
      m.x + Math.sin(m.heading) * 0.2,
      m.y + 0.55,
      m.z + Math.cos(m.heading) * 0.2,
    );
    m.book.rotation.set(0, m.heading, 0);
  }

  /** Begin the meal with props: the dish, the spoon or the right hand, the glass or the coffee. */
  function startMeal(m) {
    const item = G.HomeMeal.dishFor(F0.home);
    m.dine = G.Dine.begin(m.rig, {
      item: item.id,
      seat: m.goal.seat,
      auto: true,
      extras: item.extras,
    });
  }

  /** Walk along the path (sliding along walls), then lower onto the seat. */
  function move(m, dt) {
    const to = m.path[0];
    if (!to) return false;
    const d = U.dist(m.x, m.z, to.x, to.z);
    const step = Math.min(d, SPEED * dt);
    if (d > 0.04) {
      const bx = m.x;
      const bz = m.z;
      m.x += ((to.x - m.x) / d) * step;
      m.z += ((to.z - m.z) / d) * step;
      G.Collide.settle(S().world.colliders, m, RADIUS);
      m.heading = U.dampAngle(m.heading, Math.atan2(m.x - bx, m.z - bz), 9, dt);
      m.stuck = Math.hypot(m.x - bx, m.z - bz) < 0.2 * SPEED * dt ? m.stuck + dt : 0;
    }
    m.y = U.damp(m.y, 0, 8, dt); // stand up as they set off
    if (d < 0.1 || m.stuck > 2) {
      m.path.shift();
      m.stuck = 0;
      if (!m.path.length) arrive(m);
    }
    m.pose = "walk";
    return true;
  }

  /** The end of the route: turn to the seat or the counter and settle. */
  function arrive(m) {
    const g = m.goal;
    if (g.stand) {
      m.heading = g.stand.heading;
      m.pose = "idle";
      return settled(m);
    }
    m.sit = 0.001;
    m.from = { x: m.x, z: m.z, y: m.y, heading: m.heading };
    return undefined;
  }

  /** Lower onto the seat over half a second. */
  function lower(m, dt) {
    const g = m.goal;
    if (!g || g.stand || m.sit <= 0 || m.sit >= 1 || m.path.length) return;
    m.sit = Math.min(1, m.sit + dt / 0.6);
    const e = m.sit * m.sit * (3 - 2 * m.sit);
    const fit = fitOf(m, g.seat);
    m.x = U.lerp(m.from.x, fit.x, e);
    m.z = U.lerp(m.from.z, fit.z, e);
    m.y = U.lerp(m.from.y, fit.y, e);
    m.heading = U.dampAngle(m.heading, g.seat.heading, 12, dt);
    m.pose = g.seat.pose || "sit";
    if (m.sit >= 1) settled(m);
  }

  /** One member, one frame: walk or lower, set the pose and the group, advance the animation. */
  function stepOne(m, dt) {
    if (m.goal && m.path.length) move(m, dt);
    else if (m.sit > 0 && m.sit < 1) lower(m, dt);
    if (m.wave > 0 && !m.seat) {
      m.wave -= dt;
      m.pose = "wave";
    } else if (m.wave > 0) m.wave -= dt;
    m.group.position.set(m.x, m.y, m.z);
    m.group.rotation.y = m.heading;
    if (m.pose !== m.anim.current()) m.anim.play(m.pose, 0.3);
    if (m.pose === "walk") m.anim.setRate(1);
    m.anim.update(dt);
    placeBook(m);
  }

  /** Re-read the clock every so often: a new meal or routine sends people off. */
  function plan(home, snap) {
    const minute = S().sim.clock.minute;
    F0.members.forEach((m) =>
      replan(home, m, KQ.Sim.HomeLife.activity(m.role, minute, times()), snap),
    );
  }

  /** The hero stepped into the home: build the family (once), put each person where the clock says. */
  function enter(home) {
    F0.home = home;
    F0.members = build(home);
    home.spots.meal.seats.forEach((s) => (s.taken = null));
    F0.members.forEach((m) => (m.group.visible = true));
    plan(home, true);
    F0.plan = 0;
  }

  /** The hero left: stop every meal and hide the people (the home's group is hidden too). */
  function leave() {
    F0.members.forEach((m) => {
      letGo(m);
      m.goal = null;
      m.act = "";
      m.group.visible = false;
    });
    F0.home = null;
  }

  /** Per frame, while the hero is inside. */
  function update(dt) {
    const home = F0.home;
    if (!home) return;
    F0.plan -= dt;
    if (F0.plan <= 0) {
      F0.plan = PLAN_EVERY;
      plan(home, false);
    }
    F0.members.forEach((m) => stepOne(m, dt));
  }

  /** Say hi to a member: the salaam, a wave (a person at the table keeps eating), the tally. */
  function sayHi(id) {
    const m = F0.members.find((x) => x.id === id);
    if (!m) return false;
    return G.Hi.sayHiHome({ id: m.id, kid: m.kid, x: m.x, z: m.z }, () => (m.wave = 1.6));
  }

  /** The "Say hi" target for the nearest family member within reach, or null (ranks after Eat and the lift). */
  function target(hero) {
    if (!F0.home || !G.Home.state.inside) return null;
    let best = null;
    F0.members.forEach((m) => {
      const d = U.dist(hero.x, hero.z, m.x, m.z);
      if (d <= REACH && (!best || d < best.dist) && G.Hi.homeReady(m.id)) best = { m, dist: d };
    });
    if (!best) return null;
    const m = best.m;
    return {
      kind: "hi",
      id: m.id,
      label: "Say hi",
      aria: "Say hi to " + m.name,
      x: m.x,
      z: m.z,
      dist: best.dist,
      enabled: true,
      h: m.kid ? 1.2 : 1.4,
      family: m.id,
      rank: KQ.Sim.Actions.RANK.hi,
    };
  }

  /** What a test can see. */
  function debug() {
    return {
      inside: Boolean(F0.home),
      members: F0.members.map((m) => ({
        id: m.id,
        act: m.act,
        pose: m.pose,
        x: Number(m.x.toFixed(2)),
        y: Number(m.y.toFixed(2)),
        z: Number(m.z.toFixed(2)),
        heading: Number(m.heading.toFixed(2)),
        eating: Boolean(m.dine),
        walking: m.path.length > 0,
        seat: m.seat ? { x: m.seat.x, y: m.seat.y, z: m.seat.z } : null,
        hips: hipsY(m),
      })),
    };
  }

  /** World height of the member's hips (to check them against the seat). */
  function hipsY(m) {
    m.rig.hips.updateWorldMatrix(true, false);
    return Number(m.rig.hips.getWorldPosition(new THREE.Vector3()).y.toFixed(3));
  }

  G.HomeFamily = {
    enter,
    leave,
    update,
    sayHi,
    target,
    debug,
    routeToSeat,
    members: () => F0.members,
    hub: hubOf,
  };
})((window.KQ = window.KQ || {}));
