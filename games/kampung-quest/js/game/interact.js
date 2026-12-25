/* ============================================================================
 * FILE: interact.js
 * PURPOSE: Works out what the hero can do right now (every neighbour, counter, animal, vehicle,
 *          person to say hi to, event prompt or pick-up within reach), arranges those actions for
 *          the chooser (KQ.Sim.Actions: nearest first, up to three) and runs the one the child
 *          picks. The Action control and the world pointer are drawn by action-bar.js.
 * BUSINESS CONTEXT: AC-12 (a context prompt within 2 m of an interactable), AC-15 (the same
 *   action by key E; numbers 1-3 pick another), AC-P24 (one fixed Action button; with two or more
 *   actions in reach the child sees them all instead of a silent winner), AC-P25 (Rest in one tap,
 *   Pray is one path).
 * DEPENDENCIES: npc-manager.js, mission-flow.js, services.js, prayer-flow.js, collectibles.js,
 *   action-words.js, KQ.Sim.Actions.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const OBJ_RANGE = 2.4;
  const NPC_RANGE = 2.3;
  const FAR_RANGE = 4.5;
  const RANK = () => KQ.Sim.Actions.RANK;
  const LABELS = {
    counter_: ["Eat", "Order food"],
    wudu_tap_: ["Wudu", "Take wudu"],
    home_wudu: ["Wudu", "Take wudu"],
    prayer_spot: ["Pray", "Pray"],
    minimart_till: ["Buy", "Pay at the till"],
    barber_chair: ["Haircut", "Sit for a haircut"],
    wardrobe_stall: ["Clothes", "Change clothes"],
    clinic_desk: ["Check-up", "Clinic check-up"],
    library_desk: ["Story", "Borrow a story"],
    home_door: ["Lift", "Take the lift home"],
    home_lift_down: ["Lift", "Take the lift down"],
    home_leave: ["Leave", "Leave the flat"],
    home_bed: ["Sleep", "Go to sleep"],
    home_wardrobe: ["Wardrobe", "Open the wardrobe"],
    home_eat: ["Eat", "Sit down and eat"],
    home_tv: ["Watch TV", "Sit down and watch TV with your family"],
    home_majlis: ["Sit together", "Sit down with your family"],
    home_cook: ["Cook", "Ask your mother to cook"],
    recycling_bins: ["Recycle", "Recycle"],
    bus_stop_bench: ["Sit", "Sit and wait"],
    shuttle_: ["Shuttle", "Take the pilgrims' shuttle"],
  };

  /**
   * The [button label, spoken label] pair for an interactable, found by its id prefix ('Use' by
   * default).
   */
  function labelFor(id) {
    const own = G.CentreActions && G.CentreActions.label(id);
    if (own) return own;
    const key = Object.keys(LABELS).find((k) => id.indexOf(k) === 0);
    return key ? LABELS[key] : ["Use", "Use"];
  }

  /** The prayer hall plus its verandah (the whole inside of the mosque), from the town plan; null if unknown. */
  function mosqueZone() {
    const L = KQ.WorldParts && KQ.WorldParts.LAYOUT && KQ.WorldParts.LAYOUT.mosque;
    return L ? { x0: L.hall.x0, x1: L.verandah.x1, z0: L.hall.z0, z1: L.hall.z1 } : null;
  }

  /**
   * A "Pray" prompt for a hero anywhere inside the mosque hall, so praying is always one press
   * away there (a due or owed prayer, else the voluntary extra prayer). It is a `fallback`: it only
   * shows when no real object is in reach.
   */
  function mosqueTarget(hero) {
    const zone = mosqueZone();
    if (!zone || hero.x < zone.x0 || hero.x > zone.x1 || hero.z < zone.z0 || hero.z > zone.z1)
      return null;
    const spot = S().world.pois.mosque_hall.pos;
    return {
      kind: "obj",
      id: "prayer_spot",
      label: "Pray",
      aria: "Pray",
      x: hero.x,
      z: hero.z,
      dist: U.dist(hero.x, hero.z, spot.x, spot.z),
      enabled: true,
      h: 2.1,
      fallback: true,
    };
  }

  /** Can the hero rest now: energy is not full and no fard prayer is due, in progress or being called? */
  function restOk() {
    return S().sim.needs.canRest() && !G.PrayerFlow.restBlocked();
  }

  /** The "Rest" prompt for a hero who is Tired, wherever they stand (it comes last in the chooser). */
  function tiredTarget(hero) {
    if (!S().sim.needs.isTired() || !restOk()) return null;
    return {
      kind: "rest",
      id: "rest_here",
      label: "Rest",
      aria: "Rest and get your energy back",
      x: hero.x,
      z: hero.z,
      dist: 0,
      enabled: true,
      h: 2,
      rank: RANK().tired,
    };
  }

  /** "Pray here": while the footprints lead to the mosque, a child far from it may pray where they stand. */
  function prayHereTarget(hero) {
    const pf = G.PrayerFlow;
    const homeWudu = G.Home.state.inside && !pf.wuduNeeded() && !pf.isVoluntary(); // at home, wudu done, a prayer owed
    if (!(pf.state.guide || homeWudu) || pf.inCompound() || pf.screenOpen()) return null;
    if (pf.wuduNeeded()) return null; // wudu needs water first; "Pray here" is for a clean wudu
    return {
      kind: "obj",
      id: "pray_here",
      label: "Pray here",
      aria: "Pray right here",
      x: hero.x,
      z: hero.z,
      dist: 1,
      enabled: true,
      h: 2,
      rank: RANK().prayer,
    };
  }

  /** One interactable as an action target; the home door and benches only offer Rest when it makes sense. */
  function objectOf(it, d) {
    const l = labelFor(it.id);
    const rest = it.id === "bus_stop_bench" && restOk();
    return {
      kind: "obj",
      id: it.id,
      label: rest ? "Rest" : l[0],
      aria: rest ? "Sit and rest" : l[1],
      x: it.pos.x,
      z: it.pos.z,
      dist: d,
      enabled: true,
      h: 1.3,
      rank: it.id.indexOf("home_") === 0 ? RANK().home : undefined,
    };
  }

  /**
   * Is this water point no use to the hero now: the other side's taps (men's and women's are apart),
   * or a wudu that is already clean (nothing to wash)?
   */
  function idleWater(it) {
    if (!it.water || !KQ.Sim.Water.isWaterId(it.id)) return false;
    return !KQ.Sim.Water.usable(it.water, G.Water.side()) || !G.PrayerFlow.wuduNeeded();
  }

  /** The family's "sit down together" asks (the HDB's TV, the Makkah majlis): offered beside the home's other actions, never instead of Eat. */
  const SIT_IDS = ["home_tv", "home_majlis"];

  /** The nearest interactable within reach (ignoring the other hero's prayer spot) as a target, or null. */
  function nearestObject(hero) {
    let best = null;
    const other = G.Hero.isGirl() ? "prayer_spot" : "prayer_spot_women"; // each hero has one row
    S().world.interactables.forEach(function (it) {
      if (it.id === other || it.beside || idleWater(it) || SIT_IDS.indexOf(it.id) >= 0) return;
      const d = U.dist(hero.x, hero.z, it.pos.x, it.pos.z);
      const t = d <= (it.range || OBJ_RANGE) && (!best || d < best.dist) ? objectOf(it, d) : null;
      if (t) best = t;
    });
    return best;
  }

  /** "Watch TV" / "Sit together" when the hero is in its reach: the second tile after the home's Eat, Lift and the like. */
  function sitTarget(hero) {
    let t = null;
    S().world.interactables.forEach(function (it) {
      const d = U.dist(hero.x, hero.z, it.pos.x, it.pos.z);
      if (SIT_IDS.indexOf(it.id) >= 0 && d <= (it.range || OBJ_RANGE)) {
        t = Object.assign(objectOf(it, d), { rank: RANK().home + 0.1 });
      }
    });
    return t;
  }

  /** The second choice at the object the hero stands at (the other train at an MRT gate), as the next tile, or null. */
  function besideTarget(hero, obj) {
    const it = obj && S().world.interactables.find((i) => i.beside === obj.id);
    return it ? objectOf(it, U.dist(hero.x, hero.z, it.pos.x, it.pos.z)) : null;
  }

  /** The nearest pick-up (can, litter) within reach as a target, or null. */
  function nearestItem(hero) {
    let best = null;
    G.Collectibles.available(S().collect).forEach(function (c) {
      const d = U.dist(hero.x, hero.z, c.x, c.z);
      if (d > OBJ_RANGE || (best && d >= best.dist)) return;
      best = {
        kind: "item",
        id: c.id,
        label: "Pick up",
        aria: "Pick up",
        x: c.x,
        z: c.z,
        dist: d,
        enabled: true,
        h: 0.7,
        item: c,
      };
    });
    return best;
  }

  /** The button word for a quick mission step with this neighbour ("Push"), or null. */
  function quickVerb(A) {
    const p = S().sim.missions.progress();
    return p && p.quick && !p.paused && p.target === A.id && p.verb ? p.verb : null;
  }

  /** The neighbour the mission's step is about, when they are in reach and still wanted, with how far; or null. */
  function askedFor(hero) {
    const p = S().sim.missions.progress();
    const A = p && !p.paused && S().npcs.byId[p.target];
    if (!A || A.hidden || A.culled || !wantsNpc(A)) return null;
    const d = U.dist(hero.x, hero.z, A.x, A.z);
    return d <= NPC_RANGE ? { A, d } : null;
  }

  /**
   * The nearest visible neighbour (not busy, not praying) within FAR_RANGE with how far, or null. The one a mission
   * is about comes before somebody who happens to stroll past closer.
   */
  function nearestNpc(hero) {
    const hit = askedFor(hero) || G.Npcs.nearest(S().npcs, hero.x, hero.z, FAR_RANGE);
    if (!hit || hit.A.talking || (hit.A.goal && hit.A.goal.kind === "pray")) return null;
    return hit;
  }

  /** A neighbour as a target: "Talk" when close; one further off is only pointed at (no button). */
  function npcOf(hit) {
    const near = hit.d <= NPC_RANGE;
    return {
      kind: "npc",
      id: hit.A.id,
      label: (near && quickVerb(hit.A)) || "Talk",
      aria: "Talk to " + hit.A.name,
      x: hit.A.x,
      z: hit.A.z,
      dist: hit.d,
      enabled: near,
      h: 1.8, // above a grown-up's head (1.7 m), the pointer adds 0.35
      agent: hit.A,
    };
  }

  /** Talks the hero has already had (npc id -> mission key), so the counter can win afterwards. */
  const talked = {};
  /** The neighbour a few steps away that the world arrow points at (no button), or null. */
  let farOne = null;

  /** A key for "what this NPC could talk about right now" (offer, or the current step). */
  function businessKey() {
    const prog = S().sim.missions.progress();
    return prog ? prog.id + ":" + prog.stepIndex : "offer";
  }

  /**
   * Does this neighbour have mission business the hero has not just heard? A hawker stands
   * ~0.15 m behind the counter, so without this the counter would always win. Once the hero has
   * talked (declined an offer, say) the counter wins again until they walk away.
   */
  function wantsNpc(npc) {
    return Boolean(npc) && S().sim.missions.wantsTalk(npc.id) && talked[npc.id] !== businessKey();
  }

  /** Forget talks with neighbours the hero has walked away from. */
  function forgetFar(hero) {
    Object.keys(talked).forEach(function (id) {
      const A = S().npcs.byId[id];
      if (!A || U.dist(hero.x, hero.z, A.x, A.z) > FAR_RANGE) delete talked[id];
    });
  }

  /**
   * The rank of a neighbour: mission business first; one the hero has just talked to ranks just
   * behind the counters, so the counter wins again whatever the distance (a hawker can stand nearer
   * to the hero than his counter once the stall is dressed).
   */
  function neighbourRank(npc) {
    if (wantsNpc(npc)) return RANK().business;
    return talked[npc.id] ? RANK().near + 0.5 : RANK().near;
  }

  /** The neighbour candidate (ranked as mission business when it is); a far one is only remembered for the arrow. */
  function neighbour(hero) {
    farOne = null;
    const hit = nearestNpc(hero);
    if (!hit) return null;
    const t = npcOf(hit);
    if (!t.enabled) return void (farOne = t);
    t.rank = neighbourRank(t);
    return t;
  }

  /** Make an owed prayer's prompt rank above ordinary things (nothing owed: the extra prayer is ordinary). */
  function rankPrayer(t) {
    const pray =
      t &&
      (t.id.indexOf("prayer_spot") === 0 ||
        t.id.indexOf("wudu_tap_") === 0 ||
        t.id === "home_wudu");
    if (pray && !G.PrayerFlow.isVoluntary()) t.rank = RANK().prayer;
    return t;
  }

  /** Every place-bound candidate: object (else the mosque fallback), pick-up, vehicle, animal and its hello. */
  function placeTargets(hero) {
    const obj = nearestObject(hero) || mosqueTarget(hero);
    return [
      rankPrayer(obj),
      besideTarget(hero, obj),
      sitTarget(hero),
      nearestItem(hero),
      G.Vehicles.target(hero),
      G.Mounts.target(hero),
      G.Mounts.hiTarget(hero),
    ];
  }

  /** Every candidate in reach, before they are ordered. */
  function candidates(hero) {
    const near = neighbour(hero);
    return placeTargets(hero).concat(G.Moves.targets(hero), [
      near,
      G.Hi.castTarget(near), // "Say hi" beside that neighbour's Talk
      G.MissionSteps.stepTarget(hero), // a mission's "Photo"
      G.WorldEvents.target(hero), // an event's prompt (the ice-cream cart)
      G.Hi.target(hero), // a person to say hi to
      G.HomeFamily.target(hero), // a person of the family at home
      G.HomeCook.hungryTarget(), // a hungry child at home may ask for a free meal from anywhere in the flat
      tiredTarget(hero),
      prayHereTarget(hero),
    ]);
  }

  /**
   * The actions in reach, arranged for the chooser: the first is the big Action button (E), the next
   * ones are tiles 2 and 3. Empty when a sheet is open, the game is paused or the hero is held.
   */
  function find() {
    const P = S().player;
    farOne = null;
    if (G.PlayRide.riding() && !G.UI.modalOpen() && !S().paused) return G.PlayRide.targets(); // push, or get off
    if (P.locked || G.UI.modalOpen() || S().paused) return [];
    const hero = P.pos;
    if (G.Vehicles.mounted()) return [G.Vehicles.target(hero)].filter(Boolean); // in a vehicle the only prompt is Get off
    if (G.Mounts.riding()) return [G.Mounts.target(hero)].filter(Boolean); // on an animal, likewise
    forgetFar(hero);
    const list = candidates(hero).filter(Boolean);
    list.forEach((t) => (t.key = G.ActionWords.keyOf(t) || undefined));
    return KQ.Sim.Actions.arrange(list);
  }

  /** The neighbour a few steps away that the world arrow points at (there is no button for it), or null. */
  const far = () => farOne;

  /**
   * Run the action for a target (talk, pick up, a service ...) if it is enabled; returns whether
   * anything ran.
   */
  function activate(t) {
    if (!t || !t.enabled) return false;
    if (t.kind === "npc") talkTo(t);
    else if (t.kind === "hi") G.Hi.press(t);
    else if (t.kind === "event") G.WorldEvents.press(t);
    else if (t.kind === "step") G.MissionFlow.pressStep(t);
    else if (t.kind === "item") G.MissionFlow.pickup(t.item);
    else if (t.kind === "rest") G.Services.restHere();
    else if (t.kind === "move") G.Moves.press(t);
    else dispatchObject(t.id);
    return true;
  }

  /**
   * Talk to an NPC target and remember which mission business was already handled, so the counter
   * wins afterwards. A quick step (Push!) is pressed again and again on the same neighbour, so it
   * is not remembered: it stays mission business until its count is done (AC-P19).
   */
  function talkTo(t) {
    if (wantsNpc(t) && !quickVerb(t.agent)) talked[t.id] = businessKey();
    G.MissionFlow.talk(t.agent);
  }

  /**
   * Open what an interactable id stands for (stall, taps, prayer hall, mini-mart, barber, clinic,
   * library, home, ...). Every prayer door (taps, hall) runs the same next step.
   */
  function dispatchObject(id) {
    const V = G.Services;
    if (G.CentreActions && G.CentreActions.run(id)) return undefined;
    if (id.indexOf("vehicle:") === 0) return G.Vehicles.press(id);
    if (id.indexOf("mount:") === 0) return G.Mounts.press(id);
    if (id.indexOf("shuttle_") === 0) return G.Shuttle.press(id);
    if (id.indexOf("counter_") === 0) return V.stall(id);
    if (id.indexOf("wudu_tap_") === 0 || id === "home_wudu") return G.PrayerFlow.wudu();
    if (id.indexOf("prayer_spot") === 0) return G.PrayerFlow.next();
    const table = {
      pray_here: G.PrayerFlow.startHere,
      minimart_till: V.minimart,
      barber_chair: V.barber,
      wardrobe_stall: G.Wardrobe.open,
      clinic_desk: () => G.ShopVisit.start("clinic"),
      library_desk: V.library,
      home_door: () => G.HomeTrip.upFrom(id),
      home_door_118: () => G.HomeTrip.upFrom(id),
      home_lift_down: G.HomeTrip.down,
      home_leave: G.HomeTrip.leaveFlat,
      home_bed: G.HomeSleep.sleep,
      home_wardrobe: G.HomeSleep.wardrobe,
      home_eat: G.HomeMeal.eat,
      home_tv: G.HomeTv.press,
      home_majlis: G.HomeTv.press,
      home_cook: G.HomeCook.press,
      recycling_bins: V.recycle,
      playground: V.play,
      bus_stop_bench: V.bench,
    };
    if (table[id]) table[id]();
  }

  G.Interact = { find, far, activate, open: dispatchObject };
})((window.KQ = window.KQ || {}));
