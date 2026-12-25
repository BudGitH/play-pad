/* ============================================================================
 * FILE: home.js
 * PURPOSE: The hero's home (G.Home): the state (inside or not, which part), going in and coming out
 *          of the interior set (hide the street, switch the lights, add the colliders and the
 *          interior's actions, a close indoor camera), and the questions other modules ask (where is the
 *          hero for a save, which spot is the street door). The trips are in home-trip.js, sleeping and
 *          the wardrobe in home-sleep.js.
 * BUSINESS CONTEXT: PLAY-016 H1-H7. The interior is ONE set at an off-map origin (WorldParts.Home).
 *   While the hero is inside, every street mesh is hidden (the interior owns the draw-call budget) and
 *   the street's crowd, neighbours and vehicles are not stepped.
 * DEPENDENCIES: world.home (js/world/home.js), camera.js, player.js, loop.js, interact.js, home-family.js,
 *   home-tv.js and home-cook.js (the family games, installed into the flat's actions on entry).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  /** The indoor "dollhouse" camera: raised, looking down, far enough to frame most of a room. */
  const DOLL_DIST = 4.7;
  const DOLL_PITCH = 0.88;
  /** A lower look along the corridor, so the neighbours' doors and the view out show. */
  const CORR_PITCH = 0.5;
  /** This near to a lift (m) the inside of the home is fetched ahead. */
  const NEAR = 45;
  const H = {
    inside: false,
    part: "street",
    hidden: [],
    keptDist: null,
    keptPitch: null,
    bg: null,
    sleeping: false,
    t: 0,
  };

  /** The home of this world, or null (Madinah has none). */
  const home = () => (S() && S().world && S().world.home) || null;

  /** Can this world offer a home at all? */
  const available = () => Boolean(home());

  /** Hide every street mesh (remembering what was visible); the hero, the sky, lights and the home stay. */
  function hideStreet(root, keep) {
    root.children.forEach(function (o) {
      if (keep.indexOf(o) !== -1 || o.isLight) return;
      if (o.isMesh || o.isPoints || o.isSprite || o.isLine) {
        if (o.visible) H.hidden.push(o);
        o.visible = false;
        return;
      }
      hideStreet(o, keep);
    });
  }

  /** Show the street again exactly as it was. */
  function showStreet() {
    H.hidden.forEach((o) => (o.visible = true));
    H.hidden = [];
  }

  /** Add or take away the home's colliders and actions on the live world. */
  function wire(on) {
    const w = S().world;
    const h = home();
    const list = h.colliders;
    const keep = w.colliders.filter((c) => list.indexOf(c) === -1);
    w.colliders.length = 0;
    keep.forEach((c) => w.colliders.push(c));
    if (on) list.forEach((c) => w.colliders.push(c));
    const acts = w.interactables.filter((i) => h.inside.indexOf(i) === -1);
    w.interactables.length = 0;
    acts.forEach((i) => w.interactables.push(i));
    if (on) h.inside.forEach((i) => w.interactables.push(i));
  }

  /** Go inside: build the set on first use, hide the street, light the rooms, take the hero to `spot`. */
  function enter(spot) {
    const s = S();
    const h = home().build();
    G.HomeFamily.enter(h); // the people who live here (built once), before the actions are wired
    G.HomeTv.install(h); // "Watch TV" / "Sit together" and "Ask for a meal" join the flat's actions
    G.HomeCook.install(h);
    G.HomePlay.install(h);
    hideStreet(s.scene, [h.group, s.player.group]);
    H.bg = s.scene.background;
    s.scene.background = new THREE.Color(0xdde3e6); // a calm backdrop beyond the dollhouse
    h.setVisible(true);
    wire(true);
    s.world.setIndoor(true);
    const C = G.Camera.state;
    H.keptDist = C.dist;
    H.keptPitch = C.pitch;
    C.dist = DOLL_DIST;
    C.pitch = DOLL_PITCH;
    s.root.classList.add("kq-home");
    H.inside = true;
    H.part = "lift";
    place(spot);
  }

  /** After a scripted shot: back to the raised dollhouse view (only while inside). */
  function dollCam() {
    if (!H.inside) return;
    const C = G.Camera.state;
    C.pitch = DOLL_PITCH;
    C.dist = DOLL_DIST;
  }

  /** Put the hero down at a spot and swing the camera behind. */
  function place(spot) {
    const s = S();
    G.Player.place(s.player, spot.x, spot.z, spot.heading, s.world.heightAt);
    G.Camera.snapBehind(spot.heading);
  }

  /** Come out to the street: show it, turn the lights back, drop the colliders and actions. */
  function leave() {
    const s = S();
    G.HomeTv.leave(); // a sitting or a cooking ends at the door
    G.HomeCook.leave();
    G.HomeFamily.leave();
    home().setVisible(false);
    wire(false);
    showStreet();
    s.scene.background = H.bg || null;
    s.world.setIndoor(false);
    const C = G.Camera.state;
    C.dist = H.keptDist === null ? C.dist : H.keptDist;
    if (H.keptPitch !== null) C.pitch = H.keptPitch;
    H.keptPitch = null;
    s.root.classList.remove("kq-home");
    H.keptDist = null;
    H.inside = false;
    G.HomeMeal.update(); // put the Makkah sufra away
    H.part = "street";
    G.Camera.clearShot();
    G.Npcs.snapAll(s.npcs);
  }

  /** Which part of the home the hero is in now: "lift", "corridor", "bedroom" or "flat" (from the position). */
  function partAt(x, z) {
    const o = home().origin;
    const lx = x - o.x;
    const lz = z - o.z;
    if (lz > 0) return "corridor";
    if (lx < 1.4 && lz > -2.8) return "lift";
    if (lx < 7.5 && lz > -3.6) return "bedroom";
    return "flat";
  }

  /** Per-frame: run the scene, bob the beacon. Called from the loop. */
  function update(dt) {
    // Before the home check: the train and the shuttle use the scene runner in Madinah too, where the hero has no home.
    G.HomeSeq.update(dt);
    if (G.Shuttle) G.Shuttle.update(dt);
    if (!H.inside) fetchNear();
    if (!H.inside || !available()) return;
    H.t += dt;
    G.HomeFamily.update(dt);
    G.HomeTv.update(dt);
    G.HomeCook.update(dt);
    G.HomePlay.update(dt);
    G.HomeMeal.update();
    const h = home();
    h.update(H.t, G.Settings.reduced());
    h.setCut(!G.LiftRide.debug());
    h.aimCut(S().player.pos, G.Camera.state.yaw);
    const part = partAt(S().player.pos.x, S().player.pos.z);
    if (part !== H.part && !G.Camera.state.frame)
      G.Camera.state.pitch = part === "corridor" ? CORR_PITCH : DOLL_PITCH;
    H.part = part;
  }

  /** Near one of the lifts the inside is fetched ahead, so that nobody waits in the lift for it. */
  function fetchNear() {
    const h = available() && home();
    if (!h || h.fetched) return;
    const { x, z } = S().player.pos;
    h.fetched = Object.values(h.streets).some((s) => Math.hypot(s.call.x - x, s.call.z - z) < NEAR);
    if (h.fetched) h.fetch();
  }

  /** The street spot a save should keep while the hero is inside (so a reload never lands off the map). */
  function savePos(pos) {
    if (!H.inside || !available()) return pos;
    const st = home().street.out;
    return { x: st.x, z: st.z };
  }

  /** Can a home action start now (not held, nothing else going on)? Says why not when it cannot. */
  function canStart() {
    const s = S();
    if (G.HomeSeq.busy() || s.player.locked) return false;
    if (G.Vehicles.mounted() || G.Mounts.riding()) {
      G.UI.toast("Get off first, then go home.", "hint", 3200);
      return false;
    }
    return true;
  }

  /** What a test can see. */
  function debug() {
    const h = home();
    const P = S().player;
    return {
      available: available(),
      inside: H.inside,
      part: H.inside ? H.part : "street",
      floor: h && h.built ? h.floor : null,
      doors: h && h.built ? Number(h.doors.open.toFixed(2)) : null,
      streetDoors: h ? Number(h.street.doors.open.toFixed(2)) : null,
      scene: G.HomeSeq.name(),
      sleeping: H.sleeping,
      pose: P.forcedPose,
      blanket: h && h.built ? h.blanket.visible : null,
      pos: {
        x: Number(P.pos.x.toFixed(2)),
        y: Number(P.pos.y.toFixed(2)),
        z: Number(P.pos.z.toFixed(2)),
      },
      spots: h && h.built ? h.spots : null,
      hidden: H.hidden.length,
      colliders: h && h.built ? h.colliders.length : 0,
    };
  }

  G.Home = {
    dollCam,
    available,
    home,
    enter,
    leave,
    place,
    update,
    savePos,
    canStart,
    debug,
    state: H,
  };
})((window.KQ = window.KQ || {}));
