/* ============================================================================
 * FILE: crowd.js
 * PURPOSE: The neighbourhood crowd: keeps a capped population of extras alive around the hero
 *          (the fixed spots that are busy right now, plus strollers on the pavements), steps them,
 *          and draws them all through one instanced kit (KQ.Figures.CrowdKit).
 * BUSINESS CONTEXT: "bustling" world. People appear and vanish only where the hero cannot see
 *   it (behind the camera or far away); the headcount follows the time of day and the quality
 *   tier, and nobody beyond range is simulated or drawn, so the cost stays flat as the town grows.
 * DEPENDENCIES: crowd-zones.js, crowd-zones-more.js, crowd-members.js, crowd-walkers.js, npc-manager.js (seats, cast
 *   positions), KQ.Sim.Crowd, KQ.Figures.CrowdKit.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const SC = () => KQ.Sim.Crowd;
  /** Spots within this range of the hero may be occupied; people leave beyond DESPAWN_R. */
  const SPAWN_R = 60;
  const DESPAWN_R = 68;
  /** Nobody pops in or out of existence closer than this when the hero could see it. */
  const POP_NEAR = 30;
  const RENDER_R = { low: 46, med: 60, high: 74 };
  /**
   * The most people drawn in one frame per tier (the nearest ones win). The headcount can be much higher
   * than this (people behind the camera or far away are simulated, not drawn); this is the vertex budget:
   * about 2.3k triangles a person, so the low tier stays near 220k triangles of crowd on a phone.
   */
  const DRAW_CAP = { low: 96, med: 170, high: 320 };
  /** Half the width (m) of the lane between the camera and the hero that is kept clear of people. */
  const WAY_HALF = 0.55;
  /** From farther off than this (m) nobody fills the picture. */
  const WAY_LONG = 12;
  /** A shopkeeper takes a place in the crowd before a passer-by who is this much nearer (m): no stall without a cook. */
  const STAFF_FIRST = 26;
  const RECONCILE_S = 0.4;
  /** The crowd that comes into a game that has started may appear in sight (faded in) for this long. */
  const OPENING_S = 2;
  const MAX_PEOPLE = KQ.region === "haramain" ? 480 : 320;
  const CROWD_SEAT = "crowd";

  /**
   * Build the crowd: the instanced kit, every fixed spot and the bookkeeping.
   * @param scene the THREE scene; world the neighbourhood; npcs the NPC manager (seats, walk graph);
   *   renderer the WebGL renderer (for the reflection); camera the game camera;
   *   empty true = only the bookkeeping: nobody comes until `fill` (the game starts before the crowd is there).
   */
  function create(scene, world, npcs, renderer, camera, empty) {
    const C = bare(scene, world, npcs, renderer, camera);
    C.visibleNear = (x, z) => visibleNear(C, x, z);
    if (!empty) for (const step of fill(C)) void step;
    return C;
  }

  /** Make the people and find their places, in steps (a generator). In a running game they then fade in. */
  function* fill(C) {
    const { CrowdKit, CrowdBody, CrowdCast, crowdGeometries, makeEnv } = KQ.Figures;
    for (const id of Object.keys(CrowdCast.BODIES)) {
      CrowdBody.person(id);
      yield;
    }
    crowdGeometries();
    yield;
    const kit = CrowdKit.create(C.scene, MAX_PEOPLE, makeEnv(C.renderer));
    yield;
    G.CrowdStores.init(C.world);
    const all = yield* G.CrowdZones.build(C.world, C.npcs.seats, C.pathP);
    const slots = all.concat(G.CrowdMosque.slots(C.world, C.npcs.slots));
    G.CrowdZonesMore.addRugs(C.scene, C.world, slots); // a picnic circle sits on a rug, not on bare grass
    const running = G.BootStream.busy(); // then look for blocked spots now, not in the first picture with people
    if (running) yield* usableSlots(C, slots);
    C.opening = Boolean(G.S && G.S.started);
    Object.assign(C, { kit, slots: running ? C.slots : slots });
  }

  /** Keep only the spots of `slots` where somebody can stand, in steps (a generator). */
  function* usableSlots(C, slots) {
    C.slots = G.CrowdSpace.thin(yield* G.CrowdZones.prune(C.world, slots));
    C.pruned = true;
  }

  /** The bookkeeping of a crowd without any people. */
  function bare(scene, world, npcs, renderer, camera) {
    return {
      scene,
      renderer,
      world,
      npcs,
      pathP: npcs.pathP,
      camera,
      kit: null,
      slots: [],
      opening: false,
      members: [],
      byId: new Map(),
      others: [],
      vis: [],
      clock: 0,
      accT: RECONCILE_S,
      spawnT: 0,
      serial: 0,
      rng: U.rng(20261127),
      tier: "med",
      lastHero: null,
      lastMinute: -1,
      instant: true,
      view: { x: 0, z: 0, fx: 0, fz: 1 },
      dir: new THREE.Vector3(),
      canSee: null,
      visibleNear: null,
    };
  }

  /** Refresh the camera's position and heading on the ground plane. */
  function readView(C) {
    const cam = C.camera;
    cam.getWorldDirection(C.dir);
    const len = Math.hypot(C.dir.x, C.dir.z) || 1;
    C.view.x = cam.position.x;
    C.view.z = cam.position.z;
    C.view.fx = C.dir.x / len;
    C.view.fz = C.dir.z / len;
  }

  /** Cosine of the angle between the camera heading and the direction to (x, z), and the distance. */
  function aim(C, x, z) {
    const dx = x - C.view.x;
    const dz = z - C.view.z;
    const d = Math.hypot(dx, dz) || 1e-6;
    return { d, dot: (dx * C.view.fx + dz * C.view.fz) / d };
  }

  /** Is (x, z) inside what the camera could be showing and close enough to be drawn? */
  function canSee(C, x, z) {
    const a = aim(C, x, z);
    return a.d < 4.5 || (a.d < RENDER_R[C.tier] && a.dot > 0.12);
  }

  const frustum = new THREE.Frustum();
  const reach = new THREE.Sphere(new THREE.Vector3(), 2.2); // a person, and room for a quick turn of the camera
  /** Aim the picture test at what the camera shows. */
  function aimFrustum() {
    const cam = G.S.camera;
    frustum.setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    );
  }

  /** Is a person at (x, y, z) in the picture? (canSee is wider: it also keeps people from popping in.) */
  function inPicture(m) {
    reach.center.set(m.x, (m.y || 0) + 0.9, m.z);
    return frustum.intersectsSphere(reach);
  }

  /** Would a person popping in at (x, z) be noticed? (Within range and in front of the camera.) */
  function visibleNear(C, x, z) {
    const a = aim(C, x, z);
    return a.d < POP_NEAR && (a.d < 4.5 || a.dot > 0.0);
  }

  /** Everything people must make way for: the hero and the cast neighbours who are out and about. */
  function gatherOthers(C, hero) {
    const list = C.others;
    list.length = 0;
    list.push(hero);
    C.npcs.agents.forEach((A) => !A.hidden && list.push(A));
  }

  /** Did the hero teleport or the clock jump? Then fill the town at once instead of fading it in. */
  function detectJump(C, hero, minute) {
    const moved = C.lastHero ? U.dist(hero.x, hero.z, C.lastHero.x, C.lastHero.z) : 999;
    const gap = Math.abs(minute - C.lastMinute);
    C.lastHero = { x: hero.x, z: hero.z };
    C.lastMinute = minute;
    return moved > 12 || (gap > 4 && gap < 1400);
  }

  /** May a person appear or vanish at (x, z) right now? */
  function mayPop(C, x, z) {
    return C.instant || C.opening || !visibleNear(C, x, z);
  }

  /** The seat object of the cast manager that goes with a crowd slot, or null for standing spots. */
  function seatOf(C, slot) {
    return slot.sit ? C.npcs.seats[slot.seat] : null;
  }

  /**
   * Is there still room to stand at a standing slot? (Things parked after the crowd was laid out, a car
   * or a bicycle, may have taken the spot. Seats, rides, counters and the moving pilgrim slots are exempt.)
   */
  function roomAt(C, slot) {
    return (
      slot.sit ||
      slot.ride ||
      slot.serve ||
      slot.holy ||
      slot.mosque ||
      G.CrowdZones.clear(C.world, slot.x, slot.z, 0.25)
    );
  }

  /** Put a new person at a slot (claiming its seat). */
  function admit(C, slot, minute) {
    const m = G.CrowdMembers.create(slot, SC().blockOf(minute), C.instant);
    C.members.push(m);
    C.byId.set(m.id, m);
    const seat = seatOf(C, slot);
    if (seat) seat.taken = CROWD_SEAT;
  }

  /** Drop a person (freeing their seat). */
  function release(C, m) {
    C.byId.delete(m.id);
    C.members.splice(C.members.indexOf(m), 1);
    const seat = m.slot && seatOf(C, m.slot);
    if (seat && seat.taken === CROWD_SEAT) seat.taken = null;
  }

  /** Is there somebody at this spot at this minute? Shops and counters know their own hours. */
  function isBusy(C, s, occ, minute) {
    if (s.serve) return G.CrowdService.active(C, s, minute);
    if (s.store) return G.CrowdStores.active(s, minute);
    if (s.mosque) return G.CrowdMosque.active(C, s, minute);
    return SC().slotActive(
      s.id,
      s.outing ? Math.max(occ[s.kind], occ.outing) : occ[s.kind],
      minute,
    );
  }

  /** Is this the place of somebody who works behind a counter or in a shop? */
  const worksHere = (s) =>
    s.serve ? s.serve !== "guest" : Boolean(s.store && s.store.who === "staff");

  /** Which fixed spots should be occupied now: the busy, free ones nearest the hero, within budget. */
  function wantedSlots(C, hero, minute, budget) {
    const occ = { outing: SC().outing(minute) };
    SC().KINDS.forEach((k) => (occ[k] = SC().occupancy(k, minute)));
    const list = [];
    C.slots.forEach(function (s) {
      const d = U.dist(s.x, s.z, hero.x, hero.z);
      if (d > SPAWN_R) return;
      if (!isBusy(C, s, occ, minute)) return;
      const seat = seatOf(C, s);
      if (seat && seat.taken && seat.taken !== CROWD_SEAT) return;
      if (C.cool && C.cool[s.id] > C.clock) return; // someone just left this spot for a bus or a car
      list.push({ s, d: worksHere(s) ? d - STAFF_FIRST : d });
    });
    list.sort((a, b) => a.d - b.d);
    return list.slice(0, budget);
  }

  /**
   * How many people count against the cap. Normally everyone still on screen, including people fading out, so
   * the headcount never exceeds the cap; after a jump (teleport, clock leap) the old crowd is on its way out
   * at once, so only the people staying count and the new town fills in straight away.
   */
  function liveCount(C) {
    return C.instant ? C.members.filter((m) => !m.leaving).length : C.members.length;
  }

  /** Is the prayer over for this person in the rows, and do they get up and walk home? */
  const goesHome = (C, m, hero, minute) =>
    !G.CrowdMosque.active(C, m.slot, minute) &&
    KQ.Sim.MosqueDay.state(minute).phase === "leave" &&
    G.CrowdMosque.getUp(C, m, hero);

  /** Bring the fixed-spot population in line with what is wanted (only popping where nobody looks). */
  function reconcileSpots(C, hero, minute, budget) {
    const want = wantedSlots(C, hero, minute, budget);
    const ids = new Set(want.map((w) => w.s.id));
    C.members.slice().forEach(function (m) {
      if (m.walker || ids.has(m.id)) return;
      if (m.slot.mosque && !C.instant && !m.leaving && goesHome(C, m, hero, minute)) return;
      const far = U.dist(m.x, m.z, hero.x, hero.z) > DESPAWN_R;
      m.leaving = far || mayPop(C, m.x, m.z) || m.leaving;
    });
    const n = { live: liveCount(C), alive: C.members.filter((m) => !m.leaving).length };
    want.forEach(function (w) {
      const have = C.byId.get(w.s.id);
      if (have) reviveMember(C, have, n);
      else if (n.live < SC().capFor(C.tier) && mayPop(C, w.s.x, w.s.z) && roomAt(C, w.s)) {
        admit(C, w.s, minute);
        n.live += 1;
        n.alive += 1;
      }
    });
  }

  /**
   * Take a person who is fading out back, but only while the headcount has room (after a jump the leavers are
   * not counted in `n.live`, so taking one back must count; `n.alive` is everyone not leaving).
   */
  function reviveMember(C, have, n) {
    if (!have.leaving) return;
    if (n.alive >= SC().capFor(C.tier)) return;
    n.alive += 1;
    if (C.instant) n.live += 1;
    have.leaving = false;
  }

  /** If more people stand here than the cap allows (things that only leave once out of sight), the farthest fade. */
  function trimOver(C, hero) {
    const live = C.members.filter((m) => !m.leaving);
    const over = live.length - SC().capFor(C.tier);
    if (over <= 0) return;
    const far = (m) => U.dist(m.x, m.z, hero.x, hero.z);
    live.sort((a, b) => far(b) - far(a));
    for (let i = 0; i < over; i += 1) live[i].leaving = true;
  }

  /** Add one stroller (or a pair) on a pavement out of sight. */
  function addStroller(C, hero, minute) {
    const room = SC().capFor(C.tier) - liveCount(C);
    // a pair spawned into the last free place would overshoot the cap by one, so only room-many join
    G.CrowdWalkers.spawn(C, hero, minute, room)
      .slice(0, Math.max(0, room))
      .forEach((m) => join(C, m));
  }

  /** A new walker joins the crowd. */
  function join(C, m) {
    if (C.instant) m.show = 1;
    C.members.push(m);
    C.byId.set(m.id, m);
  }

  /** Spawn and retire strollers to follow the time-of-day target. */
  function reconcileWalkers(C, hero, minute, target) {
    const all = C.members.filter((m) => m.walker);
    all.forEach(function (m) {
      if (U.dist(m.x, m.z, hero.x, hero.z) > DESPAWN_R) m.leaving = true;
    });
    const walkers = all.filter((m) => !m.toMosque && !m.fromMosque);
    const live = walkers.filter((m) => !m.leaving).length;
    if (live > target + 2) {
      const far = walkers
        .filter((m) => !m.leaving)
        .sort((a, b) => U.dist(b.x, b.z, hero.x, hero.z) - U.dist(a.x, a.z, hero.x, hero.z))[0];
      if (far && mayPop(C, far.x, far.z)) far.leaving = true;
    }
    const room = Math.min(target - live, SC().capFor(C.tier) - liveCount(C));
    // a group counts as several strollers, so a busy hour fills up at up to three spawns per half second
    for (let i = 0; i < (C.instant ? room : Math.min(3, room)); i += 1)
      addStroller(C, hero, minute);
  }

  /** The twice-a-second job: decide who is here. */
  function reconcile(C, hero, minute) {
    prune(C);
    G.CrowdService.tick(C);
    const cap = SC().capFor(C.tier);
    const target = SC().walkerTarget(minute, C.tier);
    reconcileSpots(C, hero, minute, Math.max(0, cap - target));
    reconcileWalkers(C, hero, minute, target);
    const room = cap - liveCount(C);
    G.CrowdMosque.stream(C, hero, minute, room).forEach((m) => join(C, m));
    G.CrowdMosque.tidy(C);
    if (!C.instant) trimOver(C, hero);
    C.members.slice().forEach(function (m) {
      if (m.leaving && m.show < 0.06) release(C, m);
    });
  }

  /** Add one person to the kit. */
  function drawMember(kit, m) {
    const grow = m.show * m.show * (3 - 2 * m.show);
    KQ.Figures.CrowdKit.add(kit, {
      x: m.x,
      y: m.y,
      z: m.z,
      heading: m.heading,
      scale: m.scale * Math.max(0.01, grow),
      pose: m.pose,
      phase: m.phase,
      kid: m.kid,
      girth: m.outfit.girth,
      outfit: m.outfit,
      prop: m.prop,
      tilt: m.tilt,
      held: m.held,
      floor: m.floor,
      unshod: G.Shoes.inHall(m),
    });
  }

  /**
   * Somebody who walks on the line from the camera to the hero: a back that hides him. They walk on,
   * they are just not drawn for that moment (whoever stands beside the hero, or waves at him, always is).
   */
  function inTheWay(m, hero) {
    const c = G.Camera.state.cam.position;
    const [ux, uz] = [hero.x - c.x, hero.z - c.z];
    const len = Math.hypot(ux, uz) || 1;
    if (len > WAY_LONG) return false;
    const along = ((m.x - c.x) * ux + (m.z - c.z) * uz) / len;
    if (along < -0.5 || along > len - (m.waveT > 0 ? 1.6 : 0.7)) return false;
    return Math.abs((m.x - c.x) * uz - (m.z - c.z) * ux) / len < WAY_HALF;
  }

  /** Step every person and draw the nearest of the ones in view (up to the tier's draw cap). */
  function stepAndDraw(C, dt, hero) {
    const vis = C.vis;
    vis.length = 0;
    aimFrustum();
    G.CrowdSpace.sort(C);
    C.members.forEach(function (m) {
      if (m.waveT > 0)
        G.Hi.hold(C, m, dt); // greeted: stands still and waves (say-hi.js)
      else if (m.walker) G.CrowdWalkers.update(C, m, dt);
      else G.CrowdMembers.update(m, dt, C);
      if (
        m.show < 0.03 ||
        !canSee(C, m.x, m.z) ||
        !inPicture(m) ||
        G.VisitStage.veils(m) ||
        inTheWay(m, hero)
      )
        return;
      m.d2 = U.dist2(m.x, m.z, C.view.x, C.view.z);
      vis.push(m);
    });
    const cap = DRAW_CAP[C.tier] || DRAW_CAP.med;
    if (vis.length > cap) vis.sort((a, b) => a.d2 - b.d2);
    KQ.Figures.CrowdKit.begin(C.kit);
    for (let i = 0; i < vis.length && i < cap; i += 1) drawMember(C.kit, vis[i]);
    if (G.Occupants) G.Occupants.draw(C.kit, C, dt); // people in cars and the bus (vehicle-occupants.js)
    G.TrainPeople.draw(C.kit, C, dt); // and in the train (train-people.js)
    KQ.Figures.CrowdKit.end(C.kit);
    return hero;
  }

  /**
   * Per-frame step.
   * @param {object} C the crowd from create()
   * @param {number} dt seconds
   * @param {{x:number,z:number}} hero the hero's ground position
   * @param {{minute:number, tier:string, night:number}} ctx game minute, quality tier, 0..1 night
   */
  function update(C, dt, hero, ctx) {
    if (!C.kit) return;
    C.tier = ctx.tier;
    C.clock += dt;
    C.canSee = (x, z) => canSee(C, x, z);
    readView(C);
    G.CrowdStores.tick(ctx.minute);
    gatherOthers(C, hero);
    if (detectJump(C, hero, ctx.minute) && !C.opening) C.instant = true;
    if (KQ.region === "haramain") G.CrowdHoly.tick(C.slots, C.clock);
    C.accT += dt;
    if (C.accT >= RECONCILE_S || C.instant) {
      C.accT = 0;
      reconcile(C, hero, ctx.minute);
      if (C.instant) reconcile(C, hero, ctx.minute);
      C.instant = false;
      C.opening = C.opening && C.clock < OPENING_S;
    }
    C.kit.material.envMapIntensity = 0.7 * (1 - 0.6 * ctx.night);
    stepAndDraw(C, dt, hero);
  }

  /** Counts for tests and the dev overlay. */
  function debug(C) {
    const byKind = {};
    C.members.forEach((m) => (byKind[m.kind] = (byKind[m.kind] || 0) + 1));
    return {
      active: C.members.length,
      drawn: C.kit ? C.kit.drawn : 0,
      walkers: C.members.filter((m) => m.walker).length,
      byKind,
      slots: C.slots.length,
      cap: SC().capFor(C.tier),
    };
  }

  /** Everyone's ground position and what they are doing (for tests that check nobody is in a wall). */
  function positions(C) {
    return C.members.map((m) => ({
      id: m.id,
      kind: m.kind,
      x: m.x,
      z: m.z,
      y: m.y,
      pose: m.pose,
      seated: Boolean(m.slot.sit || m.sitting),
      wtype: m.wtype || null,
      prop: m.prop || null,
      walker: m.walker,
    }));
  }

  /** Show every crowd mesh for a shader compile (true) or hide the unused ones again (false). */
  function showAll(C, on) {
    if (C.kit) KQ.Figures.CrowdKit.showAll(C.kit, on);
  }

  /**
   * Drop the spots that something placed after the crowd (vehicles, decor) now covers. Runs once.
   * Boot queues it on KQ.Game.Defer right after the vehicle jobs, so it is done behind the loading
   * bar; otherwise the first reconcile does it.
   */
  function prune(C) {
    if (C.pruned || !C.kit) return;
    for (const step of usableSlots(C, C.slots)) void step;
  }

  G.Crowd = {
    usableSlots,
    inPicture,
    create,
    fill,
    update,
    prune,
    debug,
    positions,
    showAll,
    SPAWN_R,
    DESPAWN_R,
  };
})((window.KQ = window.KQ || {}));
