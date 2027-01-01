/* ============================================================================
 * FILE: crowd-walkers.js
 * PURPOSE: The crowd's strollers: commuters, aunties with shopping, joggers, kids running, elders,
 *          friends walking in pairs and cyclists. They appear on the pavements around the hero,
 *          follow the world's walk graph (sidewalks, zebra crossings, spurs to the places) from
 *          one place to the next, sometimes stop to wait or glance around, and drop away when far.
 * BUSINESS CONTEXT: "bustling" world. Walking only ever follows the walk graph, which the world
 *   keeps clear of buildings, so strollers need no collision handling; each keeps to its own side
 *   of the pavement so people passing in opposite directions do not overlap.
 * DEPENDENCIES: pathing.js (G.Path), crowd-members.js, crowd-zones.js, KQ.Sim.Crowd.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const SC = () => KQ.Sim.Crowd;
  /** A stroller held up this long (s) by something in the way leaves even in view (a stopped bus must not wait for them for ever). */
  const STUCK_GIVE_UP = 4;
  const SPAWN_MIN = 28;
  const SPAWN_MAX = 54;
  const LANE = 0.5;
  /** A lane-shifted waypoint must leave this much room (a person's radius) around it. */
  const LANE_CLEAR = 0.3;
  /** A stroller's short list of solid things: good for `time` s or `moved` m, `reach` m wide (no vehicle covers that in the time). */
  const NEAR = { time: 0.5, moved: 3, reach: 14 };
  /** Places a stroller may head for (the mosque hall and wudu area are left to the cast). */
  const SKIP = ["mosque_hall", "mosque_hall_women", "mosque_wudu"];

  /** The graph node ids of the places strollers head for. */
  function destinations(C) {
    if (!C.dests) {
      C.dests = Object.keys(C.world.pois)
        .filter((k) => SKIP.indexOf(k) === -1)
        .map((k) => C.world.pois[k].node);
    }
    return C.dests;
  }

  /** Is (x, z) somewhere a new stroller can appear without anyone noticing? */
  function unseen(C, x, z) {
    return !C.visibleNear(x, z);
  }

  /** A graph node 28-54 m from the hero that is out of sight, or null. */
  function pickSpawnNode(C, hero) {
    const nodes = C.pathP.nodes;
    for (let i = 0; i < 10; i += 1) {
      const n = nodes[Math.floor(C.rng() * nodes.length)];
      const d = U.dist(n.x, n.z, hero.x, hero.z);
      if (G.Shoes.inHall(n)) continue;
      if (d >= SPAWN_MIN && d <= SPAWN_MAX && unseen(C, n.x, n.z)) return n;
    }
    return null;
  }

  /** The polyline sideways by `lane` metres (to the right of the way it goes), segment by segment; null if it clips anything. */
  function shifted(pts, lane, world) {
    const out = [];
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.2) continue;
      const nx = (-(b.z - a.z) / len) * lane;
      const nz = ((b.x - a.x) / len) * lane;
      const ends = out.length ? [b] : [a, b];
      for (let k = 0; k < ends.length; k += 1) {
        const p = { x: ends[k].x + nx, z: ends[k].z + nz };
        const last = out[out.length - 1];
        const free =
          G.CrowdZones.clear(world, p.x, p.z, LANE_CLEAR) &&
          (!last || G.CrowdZones.segmentClear(world, last.x, last.z, p.x, p.z, LANE_CLEAR));
        if (!free) return null;
        out.push(p);
      }
    }
    return out;
  }

  /** The route as waypoints kept to the walker's own side of the pavement, or down the middle where that would clip something. */
  function lanePath(pts, lane, world) {
    const path = shifted(pts, lane, world) || shifted(pts, 0, world);
    return path || pts.map((p) => ({ x: p.x, z: p.z }));
  }

  /** The way from (x, z) to a graph node as lane-shifted waypoints, or null. */
  function routeTo(C, x, z, node, lane) {
    const pts = G.Path.toNode(C.pathP, x, z, node);
    if (!pts || pts.length < 2) return null;
    const path = lanePath(pts, lane, C.world);
    return path.length ? path : null;
  }

  /** The farthest a stroller sets out for (m): beyond that one takes the bus, and the whole way is checked for walls. */
  const WALK_FAR = 160;

  /** The nearest a stroller sets out for (m), and how near to where they just came from is "back again". */
  const WALK_NEAR = 24;
  const BACK = 20;
  /** At most this many strollers are on their way to one place at a time. */
  const SAME_WAY = 5;

  /**
   * Pick where to go next: usually a place, sometimes any corner; never in another part of the world, never just
   * round the corner and never straight back to where they came from (`m.seen`: their last few stops).
   */
  function pickDestination(C, from, m) {
    const seen = (m && m.seen) || [];
    const going = {};
    C.members.forEach((o) => o.walker && (going[o.dest] = (going[o.dest] || 0) + 1));
    const near = C.pathP.nodes.filter(function (n) {
      const d = U.dist(n.x, n.z, from.x, from.z);
      if (G.Shoes.inHall(n)) return false; // the prayer hall is for who comes to pray
      return n !== from && d > 1 && d < WALK_FAR && !(going[n.id] >= SAME_WAY);
    });
    const fresh = near.filter(
      (n) =>
        U.dist(n.x, n.z, from.x, from.z) > WALK_NEAR &&
        seen.every((p) => U.dist(n.x, n.z, p.x, p.z) > BACK),
    );
    const close = fresh.length ? fresh : near;
    const places = new Set(destinations(C));
    const pick = C.rng() < 0.7 ? close.filter((n) => places.has(n.id)) : close;
    const list = pick.length ? pick : close;
    return list.length ? list[Math.floor(C.rng() * list.length)].id : C.pathP.nodes[0].id;
  }

  /** The age role a stroller of this type is drawn from; in a family, the first is the parent and the rest children. */
  function roleOf(type, k) {
    if (type === "family") return k === 0 ? "adult" : "kid";
    if (type === "student") return "student";
    return type === "kid" ? "kid" : type === "elder" ? "elder" : "adult";
  }

  /** The pose a stroller of this type walks with (family members hold hands: a parent and a small child). */
  function poseOf(type, k) {
    return type === "family" && k > 0 ? "walk_hold_kid" : SC().WALKERS[type].pose;
  }

  /** Make a stroller person (not yet placed); `k` is the place in a group (0 = the first). */
  function makeWalker(C, type, id, lane, k) {
    const T = SC().WALKERS[type];
    const female = type === "aunty" ? true : undefined;
    const outfit = SC().outfit(id, roleOf(type, k || 0), female);
    const draw = U.rng(U.hash(id));
    const speed = T.speed[0] + (T.speed[1] - T.speed[0]) * draw();
    return {
      id,
      slot: { id, kind: "walker", sit: false, heading: 0, y: 0 },
      kind: "walker",
      wtype: type,
      outfit,
      kid: outfit.kid,
      scale: outfit.scale,
      x: 0,
      z: 0,
      y: 0,
      heading: 0,
      pose: poseOf(type, k || 0),
      phase: draw(),
      rate: speed * T.cycles,
      show: 0.01,
      leaving: false,
      mode: "walk",
      t: 0,
      draw,
      speed,
      lane,
      path: [],
      wp: 0,
      linger: 0,
      prop: T.prop,
      walker: true,
    };
  }

  /** Does this way lead in at one door of the prayer hall and out at the other? Nobody takes a short cut through it. */
  function throughHall(path, dest) {
    if (G.Shoes.inHall(dest)) return false;
    return path.some((p, i) => i > 0 && G.Shoes.inHall(p) && !G.Shoes.inHall(path[i - 1]));
  }

  /** Start a walker at node `from` heading for `dest`; false when no route exists. */
  function launch(C, m, from, dest) {
    const path = routeTo(C, from.x, from.z, dest, m.lane);
    if (
      !path ||
      throughHall(
        path,
        C.pathP.nodes.find((n) => n.id === dest),
      )
    )
      return false;
    m.path = path;
    m.wp = 0;
    m.dest = dest;
    if (!m.under) {
      m.x = path[0].x;
      m.z = path[0].z;
    }
    m.under = true; // from now on they walk to where a route starts
    m.y = C.world.heightAt(m.x, m.z);
    m.seen = (m.seen || []).concat([{ x: from.x, z: from.z }]).slice(-3);
    return true;
  }

  /** Go somewhere from here: a few places are tried, for not every one has a way to it. False when none has. */
  function setOff(C, m, here) {
    for (let i = 0; i < 4; i += 1) if (launch(C, m, here, pickDestination(C, here, m))) return true;
    return false;
  }

  /** Lanes (metres right of the pavement centre) for a group of n walking side by side. */
  function lanesFor(C, n) {
    if (n === 1) return [C.rng() < 0.5 ? LANE : -LANE];
    return n === 2 ? [-LANE * 0.8, LANE * 0.8] : [-LANE * 1.3, 0, LANE * 1.3];
  }

  /** Spawn one stroller (or a group of friends or a family) on a pavement out of sight. Returns the new members. */
  function spawn(C, hero, minute, room) {
    const from = pickSpawnNode(C, hero);
    if (!from) return [];
    const type = SC().walkerType(minute, C.rng());
    const dest = pickDestination(C, from);
    return group(C, type, from, () => dest, room);
  }

  /**
   * Spawn a group that walks to a given place (the mosque): `far(node)` says which nodes they may come from,
   * `make(walker)` dresses each and returns the node they go to.
   */
  function spawnTo(C, hero, { type, far, make, room }) {
    for (let i = 0; i < 6; i += 1) {
      const from = pickSpawnNode(C, hero);
      if (from && far(from)) return group(C, type, from, make, room);
    }
    return [];
  }

  /** One group of strollers of a type at a node, each to the node `destOf(walker)`. */
  function group(C, type, from, destOf, room) {
    const size = Math.min(SC().walkerGroup(type, C.rng()), Math.max(1, room));
    const id = "walker:" + C.serial++;
    const out = [];
    lanesFor(C, size).forEach(function (lane, i) {
      const m = makeWalker(C, type, id + (i ? "abc"[i - 1] : ""), lane, i);
      if (i && out[0]) {
        m.speed = out[0].speed;
        m.rate = out[0].rate;
      }
      if (launch(C, m, from, destOf(m))) out.push(m);
    });
    return out;
  }

  /** Reached the end of a route: linger a while, or head somewhere else; leave if no route. */
  function arrived(C, m) {
    if (m.onArrive) {
      const done = m.onArrive; // a person walking to a vehicle door (vehicle-occupants.js): hand over
      m.onArrive = null;
      done(m);
      if (!m.gone && !m.path.length)
        Object.assign(m, { linger: 2, lingerPose: "wait", next: pickDestination(C, m, m) });
      return;
    }
    const here = { x: m.x, z: m.z };
    m.fromMosque = false; // one stroller like any other from here
    if (m.draw() < 0.3 && stops(C, m)) return;
    if (!setOff(C, m, here)) m.leaving = true;
  }

  /** Stop for a moment: a few steps aside, where nobody stands. False when there is no room or it is late. */
  function stops(C, m) {
    if (m.wtype === "cyclist" || m.wtype === "jogger") return false;
    if (SC().late(((C.lastMinute + 1440) % 1440) / 60) < 0.5) return false;
    const at = G.CrowdSpace.layBy(C, m);
    if (!at) return false;
    m.path = [at];
    m.wp = 0;
    m.onArrive = function (w) {
      w.linger = 4 + w.draw() * 6;
      w.lingerPose = ["wait", "phone", "browse"][Math.floor(w.draw() * 3)];
      w.next = pickDestination(C, w, w);
    };
    return true;
  }

  /** Give a walker the next points of the way and what happens at the end. */
  function goOn(m, pts, onArrive) {
    Object.assign(m, { path: pts, wp: 0, onArrive, linger: 0 });
  }

  /** Linger in place (waiting, on the phone or looking at the shops), then set off again. */
  function lingering(C, m, dt) {
    m.linger -= dt;
    m.pose = m.lingerPose;
    m.rate = SC().WALKERS.commuter.cycles * 0.2;
    if (m.linger <= 0 && m.next !== undefined) {
      const here = { x: m.x, z: m.z };
      if (!launch(C, m, here, m.next) && !setOff(C, m, here)) m.leaving = true;
      m.next = undefined;
      m.pose = SC().WALKERS[m.wtype].pose;
      m.rate = m.speed * SC().WALKERS[m.wtype].cycles;
    }
  }

  /** The colliders round a stroller, looked up twice a second instead of the whole town for dozens of people each frame. */
  function solidNear(C, m, dt) {
    const n = m.near;
    if (n) n.left -= dt;
    if (n && n.left > 0 && U.dist(m.x, m.z, n.x, n.z) < NEAR.moved) return n.list;
    const list = G.Collide.around(C.world.colliders, m.x, m.z, NEAR.reach);
    m.near = { x: m.x, z: m.z, left: NEAR.time, list };
    return list;
  }

  /** A point of the way counts as reached this near (m) when somebody stands within AT_GOAL of it, or after NO_NEARER seconds without getting nearer. */
  const NEARLY = 1.1;
  const AT_GOAL = 0.7;
  const NO_NEARER = 1;

  /** Held up this long (s), a stroller looks for a way round. */
  const ROUND_AFTER = 0.5;

  /** A step to one side of what is in the way, from where the walk goes on: the first free one, left or right. */
  function goRound(C, m) {
    while (m.wp < m.path.length && m.path[m.wp].round) m.path.splice(m.wp, 1); // the last try led nowhere
    const goal = m.path[m.wp];
    if (!goal) return;
    const side = m.draw() < 0.5 ? 1 : -1;
    const ahead = Math.atan2(goal.x - m.x, goal.z - m.z);
    for (const r of [0.8, 1.4, 2.4]) {
      for (const t of [0.9, -0.9, 1.57, -1.57, 2.3, -2.3]) {
        const turn = t * side;
        const p = {
          x: m.x + Math.sin(ahead + turn) * r,
          z: m.z + Math.cos(ahead + turn) * r,
          round: true,
        };
        const free = G.CrowdZones.segmentClear;
        if (!free(C.world, m.x, m.z, p.x, p.z, 0.25)) continue;
        const on = { x: p.x + Math.sin(ahead) * 1.2, z: p.z + Math.cos(ahead) * 1.2, round: true };
        if (!free(C.world, p.x, p.z, on.x, on.z, 0.25)) continue;
        m.path.splice(m.wp, 0, p, on);
        return;
      }
    }
  }

  /**
   * Something parked on the way (a bicycle on the footway): do not walk into it. Wait where we were, and
   * once nobody can see it happen, leave and let someone else take the walk.
   */
  function holdIfBlocked(C, m, from, dt) {
    if (G.CrowdZones.clear(C.world, m.x, m.z, 0.25, solidNear(C, m, dt))) {
      m.stuck = 0;
      m.rising = false;
      return;
    }
    if (m.rising) return; // up from the bench, whose box he sat in: until the first free spot
    m.x = from.x;
    m.z = from.z;
    m.stuck = (m.stuck || 0) + dt;
    if (Math.floor(m.stuck / ROUND_AFTER) > Math.floor((m.stuck - dt) / ROUND_AFTER)) goRound(C, m);
    // unseen, they just go; but someone held up for good (the bus waits for them while they wait for the bus) gives way too
    if (m.stuck > 1 && (!C.visibleNear(m.x, m.z) || m.stuck > STUCK_GIVE_UP)) m.leaving = true;
  }

  /**
   * Can this point of the way not be reached because the hero or a neighbour stands on it? They are stepped round
   * (sidestep), so whoever keeps aiming for it would walk round them in circles for good.
   */
  function taken(C, m, goal, dt) {
    const d = U.dist(m.x, m.z, goal.x, goal.z);
    if (m.aim !== goal || d < m.best - 0.05) Object.assign(m, { aim: goal, best: d, idle: 0 });
    else m.idle += dt;
    if (d > NEARLY) return false;
    if (m.idle > NO_NEARER) return true;
    const last = m.wp === m.path.length - 1; // where they want to be: somebody who only walks by is waited for
    if (last || !C.others.some((o) => U.dist(o.x, o.z, goal.x, goal.z) < AT_GOAL)) return false;
    const next = m.path[m.wp + 1]; // a corner is cut only where nothing solid stands in it
    return G.CrowdZones.segmentClear(C.world, m.x, m.z, next.x, next.z, 0.25);
  }

  /** Leave out a point somebody stands on: on to the next one, or, at the end of the way, this is near enough. */
  function passBy(C, m) {
    const last = m.wp === m.path.length - 1;
    if (last && m.place) return void G.CrowdMosque.elsewhere(C, m);
    m.wp += 1;
  }

  /** Step a stroller along its path by dt; make way for the hero as it passes. */
  function update(C, m, dt) {
    if (m.linger > 0) lingering(C, m, dt);
    else if (m.path.length) {
      const goal = m.path[m.wp];
      const from = { x: m.x, z: m.z };
      if (G.CrowdMembers.stepToward(m, goal.x, goal.z, m.speed, dt)) m.wp += 1;
      else if (taken(C, m, goal, dt)) passBy(C, m);
      holdIfBlocked(C, m, from, dt);
      if (m.wp >= m.path.length) {
        m.path = [];
        arrived(C, m);
      }
    }
    m.phase = (m.phase + dt * m.rate) % 1;
    m.show = U.damp(m.show, m.leaving ? 0 : 1, 6, dt);
    m.y = C.world.heightAt(m.x, m.z);
    if (!m.onArrive || m.toMosque) G.CrowdSpace.apart(C, m, dt); // on the way to a door or a car: straight there
    sidestep(C, m);
  }

  /** Nudge a walker clear of the hero (and cast) when they would overlap; past one straight ahead on the left. */
  function sidestep(C, m) {
    C.others.forEach(function (o) {
      const d = U.dist(m.x, m.z, o.x, o.z);
      if (d > 0.7 || d < 1e-3) return;
      const k = (0.7 - d) * 0.5;
      const [ux, uz] = [(m.x - o.x) / d, (m.z - o.z) / d];
      const [fx, fz] = [Math.sin(m.heading), Math.cos(m.heading)];
      const side = ux * fx + uz * fz < -0.5 ? 0.8 : 0;
      const nx = m.x + (ux + side * fz) * k;
      const nz = m.z + (uz - side * fx) * k;
      if (G.CrowdZones.clear(C.world, nx, nz, 0.2)) {
        m.x = nx;
        m.z = nz;
      }
    });
  }

  /**
   * Hand a person who just got off a vehicle (or the bus) to the crowd: a stroller of their own outfit starting at
   * (x, z), at once fully shown, heading for a place. Returns the new member, or null when there is no room or
   * no route.
   */
  function adopt(C, outfit, x, z) {
    if (!C.kit || C.members.length >= C.kit.people - 12) return null;
    if (C.members.length >= KQ.Sim.Crowd.capFor(C.tier)) return null; // the headcount cap holds for people stepping out of cars too
    const id = "walker:" + C.serial++;
    const type = outfit.kid ? "kid" : outfit.age === "elder" ? "elder" : "commuter";
    const m = makeWalker(C, type, id, C.rng() < 0.5 ? LANE : -LANE, 0);
    Object.assign(m, { outfit, kid: outfit.kid, scale: outfit.scale, prop: null });
    if (!setOff(C, m, { x, z })) return null;
    m.x = x;
    m.z = z;
    m.show = 1;
    C.members.push(m);
    C.byId.set(m.id, m);
    return m;
  }

  /**
   * Turn a person already in the crowd (a waiting passenger, a walker) into one who walks the given points and then
   * calls onArrive(m). Their old spot is held empty for a minute (C.cool) so the same face does not pop back.
   */
  function redirect(C, m, pts, onArrive) {
    const T = SC().WALKERS.commuter;
    Object.assign(m, {
      walker: true,
      wtype: "commuter",
      mode: "walk",
      path: pts,
      wp: 0,
      linger: 0,
      speed: 1.5,
      rate: 1.5 * T.cycles,
      pose: T.pose,
      lane: 0,
      prop: null,
      onArrive,
      leaving: false,
      rising: true,
    });
    C.cool = C.cool || {};
    if (m.slot && m.slot.id) C.cool[m.slot.id] = C.clock + 75;
  }

  G.CrowdWalkers = { spawn, spawnTo, goOn, update, adopt, redirect, SPAWN_MIN, SPAWN_MAX };
})((window.KQ = window.KQ || {}));
