/* ============================================================================
 * FILE: hooks.js
 * PURPOSE: window.__kq - the test / probe hook (like __stride, __claw): ready, state(), step(ms),
 *          setMinute, teleport, interact, input, forcePrayer, freeze, stats, npc.
 * BUSINESS CONTEXT: Phase 2 tests and the smoke driver need a deterministic way to advance the
 *   game while headless rAF is throttled. Nothing here is used by the game itself.
 * DEPENDENCIES: everything in js/game.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  /** Minutes behind the clock that count as "going back" for forcePrayer (above the tracker's 1-min slack). */
  const REWIND_MARGIN = 1.1;

  /** Has the player pressed Start? Every hook that needs a live game checks this first. */
  function started() {
    return Boolean(S() && S().started);
  }

  /** A plain description of the current Talk / action target for tests. */
  function targetInfo(t) {
    return t
      ? {
          id: t.id,
          kind: t.kind,
          label: t.label,
          enabled: t.enabled,
          dist: Number(t.dist.toFixed(2)),
        }
      : null;
  }

  /** Which modal, wudu / prayer screen and azan card state is showing, for tests. */
  function uiInfo() {
    const h = G.UI.current();
    const pf = G.PrayerFlow.state;
    return {
      modal: h ? h.opts.label : null,
      ritual: G.RitualFlow.debug().open,
      eating: G.EatFlow.open(),
      wudu: Boolean(pf.wui),
      pray: Boolean(pf.pui),
      azanCard: Boolean(pf.card && !pf.card.el.hidden),
      azanExpanded: Boolean(
        pf.card && !pf.card.el.hidden && !pf.card.el.classList.contains("is-bar"),
      ),
      azanLive: pf.azanLive,
      guide: pf.guide,
      guideDest: pf.guideDest || null,
      view: pf.viewName || null,
    };
  }

  /** The hero's position, heading, speed, pose and camera, rounded for stable assertions. */
  function heroInfo(s) {
    return {
      pos: {
        x: Number(s.player.pos.x.toFixed(2)),
        y: Number(s.player.pos.y.toFixed(2)),
        z: Number(s.player.pos.z.toFixed(2)),
      },
      heading: Number(s.player.heading.toFixed(2)),
      speed: Number(s.player.speed.toFixed(2)),
      airborne: !s.player.jump.grounded,
      jumpHeight: Number(s.player.jump.h.toFixed(2)),
      running: G.Input.move().run,
      locked: s.player.locked,
      pose: s.player.anim.current(),
      cam: {
        yaw: Number(G.Camera.state.yaw.toFixed(2)),
        dist: Number(G.Camera.state.dist.toFixed(2)),
      },
    };
  }

  /** Snapshot of the whole game for tests (clock, coins, missions, prayer, UI, audio). */
  function state() {
    if (!started()) return { started: false };
    const s = S();
    const sim = s.sim;
    return Object.assign(heroInfo(s), {
      started: true,
      paused: s.paused,
      hidden: s.hidden,
      day: sim.clock.day,
      minute: Number(sim.clock.minute.toFixed(2)),
      hhmm: sim.clock.hhmm(),
      phase: sim.clock.phase(),
      coins: sim.economy.coins,
      hunger: Math.round(sim.needs.hunger),
      energy: Math.round(sim.needs.energy),
      mission: sim.missions.progress(),
      completed: sim.missions.completed(),
      stickers: sim.missions.stickers(),
      prayer: sim.prayer.state(),
      hints: Object.assign(sim.hints.snapshot(), { foodMarker: Boolean(G.Nudge.markerPos()) }),
      outfit: sim.outfit,
      wardrobe: sim.wardrobe,
      hero: sim.hero,
      muted: G.Audio.isMuted(),
      quality: s.quality,
      target: targetInfo(s.target),
      targets: (s.targets || []).map(targetInfo), // the chooser: first = the big button, then tiles 2 and 3
      ui: uiInfo(),
      audio: G.Audio.debug(),
      reduced: G.Settings.reduced(),
    });
  }

  /** Render counters for the performance probes: fps, frames, draw calls (shadow pass included), triangles, shader programs. */
  function stats() {
    const s = S();
    const info = s && s.renderer ? s.renderer.info : null;
    return {
      fps: s ? Math.round(1 / Math.max(0.001, s.avgDt)) : 0,
      frames: s ? s.frames : 0,
      calls: info ? info.render.calls : 0,
      programs: info ? info.programs.length : 0,
      tris: info ? info.render.triangles : 0,
      quality: s ? s.quality : null,
      downgrades: s ? s.downgrades : 0,
    };
  }

  /** A plain description of one NPC (position, pose, goal) for tests, or null for an unknown id. */
  function npc(id) {
    const A = S() && S().npcs && S().npcs.byId[id];
    if (!A) return null;
    return {
      id: A.id,
      name: A.name,
      x: Number(A.x.toFixed(2)),
      z: Number(A.z.toFixed(2)),
      hidden: A.hidden,
      pose: A.pose,
      routine: A.routineKey,
      goal: A.goal ? A.goal.kind : null,
      walking: A.path.length > 0,
      talking: A.talking,
    };
  }

  /** Put the hero 1.2 m in front of a place of interest, clear of walls, and let one step settle. */
  function teleport(poiId) {
    const poi = S().world.pois[poiId];
    if (!poi) return false;
    const back = (d) => ({
      x: poi.pos.x - Math.sin(poi.facing) * d,
      z: poi.pos.z - Math.cos(poi.facing) * d,
    });
    const { colliders } = S().world;
    const open = (p) => !G.Collide.blockedAt(colliders, p.x, p.z, G.Player.RADIUS);
    // a step back from the place, or as far as the nearest stool lets one
    const at = [1.2, 0.9, 0.6, 0.3, 0].map(back).find(open) || back(1.2);
    const free = G.Collide.freeSpot(colliders, at.x, at.z, G.Player.RADIUS);
    G.Player.place(S().player, free.x, free.z, poi.facing, S().world.heightAt);
    G.Camera.snapBehind(poi.facing);
    G.Loop.step(100);
    return true;
  }

  /**
   * Jump the clock to `minute` of the current day. Going far backwards makes the prayer tracker
   * rebuild as a fresh game at that minute (Prayer.update does it), so the HUD and the missions
   * never show a prayer from "the future"; the azan card state is reset to match. The reset
   * follows the tracker's own rebuild counter, not a clock comparison: the free-running loop may
   * already have moved the clock a few seconds past the target, and a jump within the tracker's
   * one-minute slack is not a rebuild, so the azan card must survive it (ACC2-01).
   * `quiet` skips the frame draw (see Loop.step).
   */
  function setMinute(minute, quiet) {
    const prayer = S().sim.prayer;
    const rebuilds = prayer.rebuilds();
    G.Loop.setMinute(minute);
    if (prayer.rebuilds() !== rebuilds) G.PrayerFlow.reset();
    G.Loop.step(100, quiet);
  }

  /**
   * Make the named prayer due now (azan card, captions, blocking). When the clock is already past
   * it, the tracker restarts as a new game and would count it as prayed at home, so go to just
   * before its start first and step across it (ACC2-02). Going back drops any prayer flow and
   * qada list, like any rewind.
   */
  function forcePrayer(name) {
    const mins = KQ.Sim.Clock.parseHHMM(KQ.PRAYER_TIMES[name]);
    if (Number.isNaN(mins)) return false;
    if (mins < S().sim.clock.minute - REWIND_MARGIN) setMinute(mins - 0.5);
    setMinute(mins + 0.05);
    return true;
  }

  /**
   * Where the hero's head, chest, hips and feet are on screen (CSS px), projected from the hero's
   * bounding box through the live camera (view offsets included). `ok` is false when a point is
   * behind the camera. Phone layout checks use it: no HUD card may cover the head or hips.
   */
  function heroScreen() {
    if (!started() || !S().player || !S().player.group) return null;
    const cam = G.Camera.state.cam;
    const box = new THREE.Box3().setFromObject(S().player.group);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const at = (fy) => {
      const v = new THREE.Vector3(
        (box.min.x + box.max.x) / 2,
        box.min.y + (box.max.y - box.min.y) * fy,
        (box.min.z + box.max.z) / 2,
      );
      v.project(cam);
      return {
        x: Math.round(((v.x + 1) / 2) * w),
        y: Math.round(((1 - v.y) / 2) * h),
        ok: v.z < 1,
      };
    };
    return { head: at(0.93), chest: at(0.72), hips: at(0.5), feet: at(0.03) };
  }

  /** Walk the hero to the lift lobby and take the lift home; `instant` plays the whole trip at once. */
  function goHome(opts) {
    if (!G.Home.available()) return false;
    const st = G.Home.home().street.stand;
    G.Player.place(S().player, st.x, st.z, st.heading || 0, S().world.heightAt);
    G.Loop.step(100, true);
    G.HomeTrip.up();
    if (opts && opts.instant) G.HomeSeq.skip();
    return true;
  }

  /** The ids on today's board and who gives each (test aid). */
  function missionOffers() {
    const m = S().sim.missions;
    return m.board().map((x) => ({ id: x.id, giver: x.giver, givers: KQ.Sim.Flex.giversOf(x) }));
  }

  window.__kq = {
    get ready() {
      return started();
    },
    get loaded() {
      // hooks.js loads before boot.js: a poll that lands between the two must read false, not throw.
      return Boolean(G.Boot && G.Boot.ready);
    },
    /** How far the town is that is built after Start was enabled (PLAY-039); state "off" in a full boot. */
    stream: () => G.BootStream.debug(),
    state,
    stats,
    villagers: () => (S() && S().npcs ? G.Villagers.debug(S().npcs) : []),
    npc,
    crowd: () => (S() && S().crowd ? G.Crowd.debug(S().crowd) : null),
    holy: () => (KQ.Holy && KQ.Holy.debug ? KQ.Holy.debug() : null),
    greetings: () => G.Greetings.debug(),
    map: () => G.BigMap.debug(),
    nav: () => (started() ? G.NavGuide.debug() : null), // the way to the go-here place and the mission
    pace: () => (started() ? G.Pace.debug() : null), // pictures a second asked for now, and the switch (PLAY-050)
    effects: () => (started() ? G.Effects.debug() : null), // the extra effects: on, their strengths, their size
    vehicles: () => G.Vehicles.debug(),
    mounts: () => G.Mounts.debug(),
    mountAct: (id) => G.Mounts.press(id),
    voice: () => G.Voice.debug(),
    voices: () => G.Voice.voices(), // the device voice and prosody chosen for each role
    greetChance: (p) => G.Greetings.setChance(p),
    hi: () => G.Hi.debug(),
    kidChance: (p) => G.Hi.setKidChance(p),
    events: () => G.WorldEvents.debug(),
    say: () => (started() ? G.Say.log() : []), // the action hints spoken so far (G.Say)
    forceEvent: (id) => (started() ? G.WorldEvents.force(id) : false),
    stopEvent: () => G.WorldEvents.stop(),
    lifeChip: () => G.LifeChip.debug(),
    steps: () => G.MissionSteps.debug(),
    /** PLAY-019: missions on offer today, with their givers (for tests). */
    offers: () => (started() ? missionOffers() : null),
    /** Offer every mission (QA), or back to the daily picks. */
    allMissions: (on) => (started() ? S().sim.missions.setAllDay(on !== false) : undefined),
    moves: () => G.Moves.debug(),
    /** The roosters and geese (PLAY-049); flockNow: their patience is over, `many` come at once. */
    flock: () => G.FlockStart.debug(),
    flockNow: (many) => G.FlockStart.hurry(many),
    missionOffers: () => G.MissionOffers.debug(),
    /** Say a mission event straight to the tracker (tests drive steps this way). */
    notify: (e) => (started() ? G.MissionFlow.notify(e, true) : null),
    callOut: (id) =>
      started() && S().npcs.byId[id] ? G.MissionOffers.callOut(S().npcs.byId[id]) : null,
    actors: () => ({ onStage: G.Actors.count(), built: G.Actors.built() }),
    crowdPeople: () => (S() && S().crowd ? G.Crowd.positions(S().crowd) : []),
    step: (ms, quiet) => (started() ? G.Loop.step(ms, quiet) : 0),
    setMinute: (m, quiet) => (started() ? setMinute(m, quiet) : undefined),
    teleport,
    /** The MRT: train, scene phase, whether the hero is in the carriage. */
    mrt: () => G.Mrt.debug(),
    busRide: () => G.BusRide.debug(),
    summonBus: (dir) => G.Bus.summon(dir),
    /** Put the hero down facing `heading` and settle for 3 steps; `quiet` skips the frame draw (see Loop.step). */
    place(x, z, heading, quiet) {
      G.Player.place(S().player, x, z, heading || 0, S().world.heightAt);
      G.Camera.snapBehind(heading || 0, true);
      G.Loop.step(100, quiet);
    },
    /** The hero's face now; with a name, show that face for 3 s first (Dani only). */
    expression(name) {
      if (name) G.Expr.flash(name, 3);
      if (name) G.Loop.step(50, true);
      return G.Expr.debug();
    },
    interact: () => G.Actions.handle("interact"),
    action: (name) => G.Actions.handle(name),
    input: (action, on) => G.Input.virtual(action, on),
    forcePrayer,
    ritual: () => G.RitualFlow.debug(),
    card: () => G.RitualUI.debug(),
    /** The visit to a shop that is on (PLAY-033): where the hero stands, the card, what is in the hands. */
    visit: () => G.ShopVisit.debug(),
    openRite: (rite) => G.RitualFlow.open(rite),
    home: () => G.Home.debug(),
    homePlay: () => G.HomePlay.debug(),
    goHome,
    lift: () => G.LiftRide.debug(),
    liftPress: (what, n) => G.LiftRide.press(what, n),
    homeAct: (id) => G.Interact.activate({ kind: "obj", id, enabled: true }),
    skipHome: () => G.HomeSeq.skip(),
    shuttle: () => G.Shuttle.debug(),
    wardrobe: () => G.Wardrobe.debug(),
    mat: () => Object.assign(G.PrayerMat.debug(), { sheet: G.PrayerMatSheet.debug() }),
    openWardrobe: () => G.Wardrobe.open(),
    freeze(on) {
      S().frozen = Boolean(on);
    },
    start(fresh) {
      const b = G.BootUI.refs;
      (fresh ? b.newGame : b.start).click();
      if (fresh && !started()) b.newGame.click(); // the first press only put up "Who are you?"
    },
    hero: () => G.Hero.debug(),
    heroScreen,
  };
})((window.KQ = window.KQ || {}));
