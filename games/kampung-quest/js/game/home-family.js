/* ============================================================================
 * FILE: home-family.js
 * PURPOSE: The people who live in the hero's home (G.HomeFamily): Ibu, Ayah and little Adik in the kampung
 *          flat, Umm and Abu in the Makkah flat. They are built the first time the hero steps in (humanoid
 *          figures from figures/home-cast.js, inside the home's own group, so they cost nothing in the
 *          street), follow the day (`Sim.HomeLife`: breakfast 07:00, lunch after Zohor, dinner after Maghrib;
 *          otherwise the sofa, a cushion, the Qur'an, the kitchen), walk between places, sit on their own seats
 *          and eat with the same right-hand bite loop and pooled props as the hero (`G.Dine`). Say hi works
 *          with them (the salaam, a wave). Two games of the child's own are run through `direct()`: the
 *          family joins the hero on the sofa (home-tv.js) and a parent cooks at the stove (home-cook.js);
 *          the same override sends everybody to the table for the meal that follows.
 *          Idle people settle: a person who has reached a place stays there (arrival tolerance, a minimum
 *          dwell before the clock sends them elsewhere, one seat each, routes round the furniture).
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
  /** A waypoint counts as reached inside this distance (a body pushed off by a wall still arrives). */
  const ARRIVE = 0.12;
  /** No progress toward a waypoint for this long: skip it (the last one is walked through furniture, no colliders). */
  const STUCK_AFTER = 1.2;
  /** A person who has settled somewhere stays at least this long before the clock sends them elsewhere. */
  const MIN_DWELL = 25;
  /** How close the hero must be to say hi to somebody at home. */
  const REACH = 2.4;
  /** The crossing point of the living area every route goes through (local to the flat, see world/home.js). */
  const HUB = { x: 9.0, z: -4.4 };
  /** Where the cook stands to stir: in front of the hob (local; the hob is at x 10.5-11.05, z -0.62 to -0.27). */
  const STOVE = { x: 10.8, z: -1.0, heading: 0 };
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
  const F0 = { home: null, members: [], t: 0, plan: 0, book: null, direct: {} };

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
      best: Infinity,
      ghost: false,
      dwell: 0,
      tweak: null,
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
    if (act === "eat") return seatSpot(meal.seats, m, LIKES[m.id].seat);
    if (act === "kitchen") return standSpot(meal.kitchen, m);
    if (act === "cook") return { stand: stoveOf(home), cook: true };
    const d = F0.direct[m.id];
    if (act === "tv" && d && d.seat)
      return Object.assign(frontApproach(d.seat, home), { seat: d.seat });
    const at = restSeat(meal, m);
    if (!at) return standSpot(meal.kitchen, m);
    return Object.assign(frontApproach(at, home), { seat: at, book: act === "quran" });
  }

  /** The stove spot in world coordinates (the cook faces the hob). */
  function stoveOf(home) {
    return { x: STOVE.x + home.origin.x, z: STOVE.z + home.origin.z, heading: STOVE.heading };
  }

  /**
   * A sofa or cushion for a member to rest on: the one they already hold, else their favourite (or the next
   * free one). Reading the Qur'an uses the same seat as sitting, so changing between the two never moves anybody.
   */
  function restSeat(meal, m) {
    const list = meal.sofa.length ? meal.sofa : meal.cushion;
    const own = list.find((s) => s.taken === m.id);
    if (own) return own;
    const start = LIKES[m.id].rest;
    for (let k = 0; k < list.length; k += 1) {
      const s = list[(start + k) % list.length];
      if (!s.taken) return s;
    }
    return null;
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

  /** A sofa or cushion seat is entered from the front: the approach point 0.85 m ahead of the seat (on free floor). */
  function frontApproach(seat, home) {
    const x = seat.x + Math.sin(seat.heading) * 0.85;
    const z = seat.z + Math.cos(seat.heading) * 0.85;
    const cols = home && S().world ? S().world.colliders : null;
    const free = cols ? G.Collide.freeSpot(cols, x, z, RADIUS) : null;
    seat.approach = free ? { x: free.x, z: free.z } : { x, z };
    return {};
  }

  /** Where a member walks to for a goal: the stove spot, or beside the seat (the front approach, else behind it). */
  function targetOf(spot) {
    if (spot.stand) return { x: spot.stand.x, z: spot.stand.z };
    const s = spot.seat;
    return (
      s.approach || {
        x: s.x - Math.sin(s.heading) * 0.7,
        z: s.z - Math.cos(s.heading) * 0.7,
      }
    );
  }

  /** The way to a seat or the stove from a place: a route round the furniture (home-route.js), ending beside it. */
  function routeToSeat(home, s, from) {
    return G.HomeRoute.path(home, from || S().player.pos, targetOf({ seat: s }));
  }

  /** The way from the member's place to a spot. */
  function routeTo(home, m, spot) {
    return G.HomeRoute.path(home, m, targetOf(spot));
  }

  /** Is a world point inside the kitchen (the part of the flat past its doorway)? */
  function inKitchen(home, p) {
    return p.x - home.origin.x > 7.7 && p.z - home.origin.z > -3.4;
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

  /** Start a member toward a new spot (letting go of what they held). */
  function setGoal(home, m, act, spot) {
    m.act = act;
    m.goal = spot;
    m.seat = spot.seat && !spot.stand ? spot.seat : null;
    if (m.seat && !m.seat.taken) m.seat.taken = m.id;
    m.path = routeTo(home, m, spot);
    m.best = Infinity;
    m.ghost = false;
    m.stuck = 0;
    m.dwell = 0;
    m.tweak = spot.cook ? stirTweak : null;
  }

  /** Sitting and reading the Qur'an share a seat: change between the two where the member already sits. */
  function reading(m, act) {
    const both = ["sofa", "cushion", "quran"];
    const g = m.goal;
    const here = g && g.seat && !m.path.length && m.sit >= 1;
    if (!here || both.indexOf(act) === -1 || both.indexOf(m.act) === -1) return false;
    if (act !== "quran" && m.act !== "quran") return false;
    m.act = act;
    g.book = act === "quran";
    showBook(m, g.book);
    return true;
  }

  /**
   * Decide what a member does now; a change sends them off to the new place. A routine that comes from the clock
   * (not from a game the child asked for) waits until the member has been settled for MIN_DWELL seconds.
   */
  function replan(home, m, act, snap) {
    if (m.act === act && m.goal) return;
    if (
      m.goal &&
      !snap &&
      !F0.direct[m.id] &&
      m.dwell < MIN_DWELL &&
      m.act !== "" &&
      !mealSwap(m, act)
    )
      return;
    if (reading(m, act)) return;
    letGo(m);
    const spot = placeFor(home, m, act);
    if (!spot) return;
    setGoal(home, m, act, spot);
    if (snap) snapTo(m);
  }

  /** A meal always sends people to the table at once (and sends them back after it). */
  const mealSwap = (m, act) =>
    act === "eat" || m.act === "eat" || m.act === "cook" || m.act === "tv";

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

  /** One step toward a waypoint, sliding along walls (a ghost, after being stuck at the last one, goes through them). */
  function stride(m, to, d, dt) {
    const bx = m.x;
    const bz = m.z;
    const step = Math.min(d, SPEED * dt);
    m.x += ((to.x - m.x) / d) * step;
    m.z += ((to.z - m.z) / d) * step;
    if (!m.ghost) G.Collide.settle(S().world.colliders, m, RADIUS);
    m.heading = U.dampAngle(m.heading, Math.atan2(m.x - bx, m.z - bz), 9, dt);
  }

  /** Track real progress toward the waypoint (not the wiggle of being pushed back by a wall): true when stuck. */
  function noProgress(m, to, dt) {
    const d = U.dist(m.x, m.z, to.x, to.z);
    if (d < m.best - 0.02) {
      m.best = d;
      m.stuck = 0;
      return false;
    }
    m.stuck += dt;
    return m.stuck > STUCK_AFTER;
  }

  /** Walk along the path (sliding along walls), then lower onto the seat. */
  function move(m, dt) {
    const to = m.path[0];
    if (!to) return false;
    const d = U.dist(m.x, m.z, to.x, to.z);
    if (d > ARRIVE * 0.4) stride(m, to, d, dt);
    m.y = U.damp(m.y, 0, 8, dt); // stand up as they set off
    const stuck = noProgress(m, to, dt);
    if (stuck && m.path.length === 1 && !m.ghost) m.ghost = true; // the last leg is walked through the furniture
    if (d < ARRIVE || (stuck && m.path.length > 1)) nextWaypoint(m);
    m.pose = m.path.length ? "walk" : m.pose;
    return true;
  }

  /** On to the next waypoint of the route, or arrive. */
  function nextWaypoint(m) {
    m.path.shift();
    m.stuck = 0;
    m.best = Infinity;
    if (!m.path.length) arrive(m);
  }

  /** The end of the route: turn to the seat or the counter and settle. */
  function arrive(m) {
    const g = m.goal;
    m.ghost = false;
    m.dwell = 0;
    if (g.stand) {
      m.heading = g.stand.heading;
      m.pose = "idle";
      m.sit = 0;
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

  /** The pot's rim over the burner (local to the flat); the cook's hand circles just above it. */
  const POT_RIM = { x: 10.78, y: 1.12, z: -0.5, r: 0.07 };
  const STIR_AT = new THREE.Vector3();

  /** The cook's right hand follows a small circle above the pot (two-bone reach, over the animator's pose). */
  function stirTweak(m) {
    const o = F0.home.origin;
    const t = F0.t * 5;
    STIR_AT.set(
      o.x + POT_RIM.x + POT_RIM.r * Math.cos(t),
      POT_RIM.y,
      o.z + POT_RIM.z + POT_RIM.r * Math.sin(t),
    );
    m.rig.torso.updateWorldMatrix(true, true);
    F().Reach.hand(m.rig, "R", STIR_AT, 1);
  }

  /** One member, one frame: walk or lower, set the pose and the group, advance the animation. */
  function stepOne(m, dt) {
    if (m.goal && m.path.length) move(m, dt);
    else if (m.sit > 0 && m.sit < 1) lower(m, dt);
    else m.dwell += dt;
    if (m.wave > 0 && !m.seat) {
      m.wave -= dt;
      m.pose = "wave";
    } else if (m.wave > 0) m.wave -= dt;
    m.group.position.set(m.x, m.y, m.z);
    m.group.rotation.y = m.heading;
    if (m.pose !== m.anim.current()) m.anim.play(m.pose, 0.3);
    if (m.pose === "walk") m.anim.setRate(1);
    m.anim.update(dt);
    if (m.tweak && !m.path.length) m.tweak(m, dt);
    placeBook(m);
  }

  /** Re-read the clock every so often: a new meal or routine sends people off. */
  function plan(home, snap) {
    const minute = S().sim.clock.minute;
    F0.members.forEach((m) => {
      const d = F0.direct[m.id];
      replan(home, m, d ? d.act : KQ.Sim.HomeLife.activity(m.role, minute, times()), snap);
    });
  }

  /**
   * Send members to a game the child asked for (`{ [memberId]: { act, seat? } }`): "tv" (to a given seat), "cook"
   * (to the stove) or "eat" (to the table). Everybody not named keeps their routine. Takes effect at once.
   */
  function direct(map) {
    Object.keys(map).forEach((id) => (F0.direct[id] = map[id]));
    if (F0.home) plan(F0.home, false);
  }

  /** Give the named members (all when none are named) back to the clock's routine. */
  function release(ids) {
    (ids || Object.keys(F0.direct)).forEach((id) => delete F0.direct[id]);
    if (F0.home) plan(F0.home, false);
  }

  /** The hero stepped into the home: build the family (once), put each person where the clock says. */
  function enter(home) {
    F0.home = home;
    F0.direct = {};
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
      m.tweak = null;
      m.group.visible = false;
    });
    F0.direct = {};
    F0.home = null;
  }

  /** Per frame, while the hero is inside. */
  function update(dt) {
    const home = F0.home;
    if (!home) return;
    F0.t += dt;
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
        dwell: Number(m.dwell.toFixed(1)),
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
    direct,
    release,
    frontApproach,
    stoveOf,
    inKitchen,
    members: () => F0.members,
    hub: hubOf,
  };
})((window.KQ = window.KQ || {}));
