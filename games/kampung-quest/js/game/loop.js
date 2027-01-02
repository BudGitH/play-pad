/* ============================================================================
 * FILE: loop.js
 * PURPOSE: The main loop: one frame = sim step (clock, needs, prayer events, hero, NPCs, camera,
 *          markers, HUD), render, plus resize, quality tiers with auto-downgrade, autosave and
 *          the pause / hidden-tab lifecycle.
 * BUSINESS CONTEXT: AC-6 (48-minute day; the sun follows Syuruk / Maghrib), AC-13 (autosave every
 *   10 s and when the tab hides), AC-14 (quality tiers, auto-downgrade under 40 fps), AC-16 (a
 *   hidden tab or the pause dialog stops the sim and all sound).
 * LEARNING (docs/LEARNINGS.md 2026-11-21): the pause / hidden gate sits where time and sound are
 *   produced (frame() and Audio.voice()), not in the callers.
 * DEPENDENCIES: everything else in js/game. State lives in KQ.Game.S.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const S = () => G.S;
  const FLOW_RATE = 0.25;
  const TIERS = ["low", "med", "high"];
  /** One sim step is at most this long (collision / pathing stay stable); longer frames are sub-stepped. */
  const MAX_STEP = 0.1;
  /** A frame that took longer than this is caught up by at most this much game time (AC-6 on slow devices). */
  const MAX_CATCHUP = 3;
  /** Real seconds under 40 fps before the quality drops a tier; a frame longer than STALL is ignored
   * unless STALLS of them come in a row: that is no hiccup, that is how slow the device is. */
  const SLOW_SECONDS = 3;
  const STALL = 2.5;
  const STALLS = 3;
  /** Low tier: only the hero and this many nearest neighbours cast a shadow (PERF-02). */
  const NEAR_SHADOWS = 3;
  /** Medium tier: the closest neighbours that cast a shadow, and the farthest (m) one still does. */
  const MED_SHADOWS = { count: 6, range: 26 };

  /** Advance the game timer and run the callbacks (S.after) that have come due. */
  function scheduleTimers(dt) {
    const s = S();
    s.t += dt;
    const due = s.timers.filter((x) => s.t >= x.at);
    s.timers = s.timers.filter((x) => s.t < x.at);
    due.forEach((x) => x.fn());
  }

  /** One sim step: tick the clock (slowed during a prayer flow), the needs and the prayer tracker, and fire its events. */
  function stepSim(dt) {
    const s = S();
    const sim = s.sim;
    const slow = G.PrayerFlow.screenOpen() || sim.prayer.state().flow ? FLOW_RATE : 1;
    sim.clock.tick(dt * slow);
    sim.needs.tick((dt * slow) / sim.clock.realSecPerGameMin);
    const events = sim.prayer.update(sim.clock.minute, sim.clock.day);
    if (events.length) {
      G.PrayerFlow.onEvents(events);
      G.Npcs.invalidate(s.npcs);
      s.hudDirty = true;
    }
    scheduleTimers(dt);
  }

  /** What the crowd needs to know about the moment: the clock minute, quality tier and how dark it is. */
  function crowdContext(s) {
    return { minute: s.sim.clock.minute, tier: s.quality, night: s.world.night() };
  }

  /**
   * A scripted scene (the lift, the MRT, the bus, a slide), a visit to a shop or the seat of a vehicle places the hero itself:
   * no push-out. (At the wheel the vehicle has its own; pushing its driver out of the seat ended the ride.)
   */
  const scripted = () =>
    G.HomeSeq.busy() ||
    G.Vehicles.seated() ||
    (G.Mrt && G.Mrt.busy()) ||
    (G.BusRide && G.BusRide.busy()) ||
    G.PlayRide.busy() ||
    G.Bowling.busy() ||
    G.Arcade.busy() ||
    G.VisitStage.holding();

  /** Move the hero from input (blocked while a menu is open), then the NPCs, Mimi the cat and the camera by dt. */
  function stepActors(dt) {
    const s = S();
    const P = s.player;
    G.RitualFlow.update(dt); // auto-walk and the walked-round counter move the hero before the usual step
    const free = !G.UI.modalOpen() && !s.paused;
    const move = free ? G.Input.move() : { x: 0, y: 0, mag: 0, run: false };
    const driving = G.Vehicles.update(dt, move, free);
    const riding = G.Mounts.update(dt, move, free && !driving); // camels, horses, ponies (AC-P5..P7)
    if (!driving && !riding) {
      G.Player.update(P, dt, move, {
        yaw: G.Camera.state.yaw,
        speedFactor: s.sim.needs.speedFactor(),
        colliders: s.world.colliders,
        heightAt: s.world.heightAt,
        audio: G.Audio,
      });
    }
    G.Expr.update(P, dt, s.sim.needs.hunger < 25); // Dani's face (a no-op for the toy hero)
    G.Home.update(dt); // the lift trips and the sleep scene (their steps move the hero)
    G.BusRide.update(dt); // the bus ride (hero walks in, sits, rides, gets off)
    const out = !G.Home.state.inside;
    if (out) G.Npcs.update(s.npcs, dt, P.pos);
    if (!G.Sit.holding() && !scripted())
      G.Collide.settle(s.world.colliders, P.pos, G.Player.RADIUS); // a seat is inside the table's push-out circle
    G.Player.sync(P);
    if (out) G.Collectibles.updateCat(s.collect, dt, P, s.t);
    G.Camera.update(dt, {
      pos: P.pos,
      heading: P.heading,
      move,
      groundY: P.pos.y,
      // the dollhouse view looks over the walls; a scripted shot (prayer, wudu, a rite) indoors still pulls the
      // camera in against the flat's walls, so a corridor or corner never leaves the camera behind one.
      // The train's inside view ignores colliders (it is scripted inside the carriage).
      colliders:
        (out || G.Camera.state.frame) && !(G.Mrt && G.Mrt.aboard()) ? s.world.colliders : [],
      occluders: occluderRoot(s, out),
    });
    if (out) streetLife(s, dt, P);
    G.FlockStart.update(dt); // also at home: they wait downstairs at the lift
    G.Voice.update(dt);
    return move;
  }

  /**
   * The static scenery the camera can be hidden behind (camera-occlude.js): the street outside, the flat
   * during a scripted indoor shot. The dollhouse view has none (its cut-away hides the walls).
   */
  function occluderRoot(s, out) {
    if (out) return s.world.group;
    const home = s.world.home;
    return G.Camera.state.frame && home && home.group ? home.group : null;
  }

  /** The street's own life (crowd, greetings, Say hi, events, mission steps); paused while the hero is at home. */
  function streetLife(s, dt, P) {
    G.OrderFlow.update(dt);
    G.ShopVisit.update(dt);
    G.PlayRide.update(dt); // the swings and the rest move first: the crowd's children sit on them
    G.Crowd.update(s.crowd, dt, { x: P.pos.x, z: P.pos.z }, crowdContext(s));
    G.Greetings.update(s, dt, P);
    G.Hi.update(dt, P.pos);
    G.Bowling.update(dt);
    G.Arcade.update(dt);
    G.WorldEvents.update(dt);
    G.MissionSteps.update(dt);
    G.Moves.update(dt);
  }

  /** Refresh the interaction target, HUD and prayer guide on a slower cadence than the frame. */
  function stepUi(dt) {
    const s = S();
    s.uiT += dt;
    const targets = G.Interact.find();
    s.targets = targets;
    s.target = targets[0] || null;
    G.ActionBar.render(targets);
    G.ActionBar.point(s.target || G.Interact.far(), s.camera, s.size.w, s.size.h);
    G.PrayerFlow.update(dt);
    G.Nudge.update(dt);
    if (s.uiT >= 0.12 || s.hudDirty) {
      s.uiT = 0;
      s.hudDirty = false;
      G.HudView.update(s.sim, G.Audio.isMuted());
      G.MapTarget.check(s);
      G.NavGuide.update(s);
      refreshMarkers();
      G.Collectibles.sync(s.collect, s.sim.missions.progress(), s.sim.missions.isPausedNow());
      G.MissionFlow.syncStars();
      G.MissionFlow.checkGoto();
      drawMinimap();
      G.BigMap.refresh();
    }
  }

  /** Place the world beacons (mission step, mosque guide) from the current targets. */
  function refreshMarkers() {
    const s = S();
    const pf = G.PrayerFlow.state;
    const there = G.PrayerPlaces.atPorch(s.player.pos); // no beacon right before the camera
    const mosque = pf.guide && pf.guideDest && !there ? s.world.pois[pf.guideDest].pos : null;
    s.markerView = {
      mission: G.MissionFlow.targetPos(),
      mosque: mosque && { x: mosque.x, z: mosque.z },
      food: G.Nudge.markerPos(),
      goto: G.MapTarget.pos(s),
      hero: { x: s.player.pos.x, z: s.player.pos.z },
      reduced: G.Settings.reduced(),
    };
    if (s.markerView.goto)
      s.markerView.gotoY = s.world.heightAt(s.markerView.goto.x, s.markerView.goto.z);
    G.Markers.showWay(s.markers, pf.guide ? null : G.NavGuide.trail(), s.world.heightAt); // the way to the mosque goes first
  }

  /** What the radar / map draws for a span in metres: centred on the hero, with heading and blips (map-markers.js). `opts`: { rotate, labels }. */
  function mapView(span, opts) {
    const s = S();
    const P = s.player;
    return Object.assign(
      {
        cx: P.pos.x,
        cz: P.pos.z,
        span,
        hero: { x: P.pos.x, z: P.pos.z },
        heading: P.heading,
        markers: G.MapMarkers.build(s),
      },
      opts || {},
    );
  }

  /** Draw the radar onto the HUD canvas: round, turning with the hero. */
  function drawMinimap() {
    const R = G.Hud.refs;
    const view = mapView(G.Minimap.radarSpan(), { rotate: true });
    G.Minimap.draw(R.canvas.getContext("2d"), R.canvas.width, view, true);
  }

  /** Give every figure the small studio reflection from the showcase (glossy toy plastic). */
  function studioShine(s) {
    const env = KQ.Figures.makeEnv(s.renderer);
    s.figureMats = [s.player.rig.material].concat(s.npcs.agents.map((a) => a.rig.material));
    s.figureMats.forEach(function (m) {
      m.envMap = env;
      m.needsUpdate = true;
    });
    KQ.Figures.humanEnv = env; // Dani's satin material takes the same reflection
    KQ.Figures.eachHumanMaterial((m) => (m.envMap = env));
  }

  /** A neighbour who joins a running scene gets the same reflection and shadow bookkeeping as the others. */
  function addFigure(s, A) {
    const { material } = A.rig;
    material.envMap = KQ.Figures.humanEnv;
    material.needsUpdate = true;
    s.figureMats.push(material);
    if (s.shadowRigs) s.shadowRigs.npcs.push(shadowRig(A.group));
  }

  /** Scale the figures' studio reflection down at night (to 40 %) so the toy plastic does not glow in the dark. */
  function shineFor(s) {
    const k = 0.9 * (1 - 0.6 * s.world.night());
    s.figureMats.forEach((m) => (m.envMapIntensity = k));
    KQ.Figures.eachHumanMaterial((m) => (m.envMapIntensity = k * 0.9));
    const kit = s.player.rig.kitBody; // the boy or girl: made at boot or at the tailor's
    if (!kit) return;
    kit.material.envMapIntensity = k;
    if (kit.material.envMap) return;
    kit.material.envMap = KQ.Figures.humanEnv;
    kit.material.needsUpdate = true;
  }

  /** The meshes of one figure, all casting at first. */
  function shadowRig(group) {
    const meshes = [];
    group.traverse((o) => o.isMesh && meshes.push(o));
    return { meshes, cast: true };
  }

  /** Every mesh under a figure, remembered with its current castShadow state. */
  function shadowRigs(s) {
    if (!s.shadowRigs) {
      s.shadowRigs = {
        hero: shadowRig(s.player.group),
        npcs: s.npcs.agents.map((a) => shadowRig(a.group)),
      };
    }
    return s.shadowRigs;
  }

  /** Turn shadow casting on or off for a whole figure, only touching meshes when it changes. */
  function setCast(rig, on) {
    if (rig.cast === on) return;
    rig.cast = on;
    rig.meshes.forEach((m) => (m.castShadow = on));
  }

  /**
   * The sun's shadow pass redraws every casting mesh, and a figure is 6 to 14 meshes (about 6k
   * triangles each), so the low tier lets only the hero and the NEAR_SHADOWS closest visible
   * neighbours cast one, and the medium tier the MED_SHADOWS.count closest within its range: the
   * shadow frustum holds neighbours far outside the view, whose shadow nobody sees. High: all do.
   */
  function figureShadows(s) {
    const rigs = shadowRigs(s);
    const P = s.player.pos;
    const near = new Set();
    if (s.quality !== "high") {
      const med = s.quality === "med";
      const reach = med ? MED_SHADOWS.range ** 2 : Infinity;
      s.npcs.agents
        .map((a, i) => ({ i, d: a.hidden ? Infinity : (a.x - P.x) ** 2 + (a.z - P.z) ** 2 }))
        .filter((e) => e.d <= reach)
        .sort((a, b) => a.d - b.d)
        .slice(0, med ? MED_SHADOWS.count : NEAR_SHADOWS)
        .forEach((e) => near.add(e.i));
    }
    setCast(rigs.hero, true);
    rigs.npcs.forEach((r, i) => setCast(r, s.quality === "high" || near.has(i)));
  }

  /**
   * three resets `info` after the shadow pass, so by default `info.render.calls` misses it (PERF-02).
   * Resetting by hand just before render() makes `stats().calls` / `tris` the whole frame:
   * shadow pass + main pass.
   */
  function countDrawCalls(renderer) {
    renderer.info.autoReset = false;
    renderer.info.reset();
  }

  /** Things that are not drawn (a parked car far away, a car waiting for its turn) need no joints worked out. */
  function restHidden(scene) {
    scene.children.forEach(function (o) {
      if (o.visible !== Boolean(o.userData.resting)) return;
      o.userData.resting = !o.visible;
      o.matrixWorldAutoUpdate = o.visible;
    });
  }

  /** Draw one frame: refresh the shadow casters (every 10th frame), the sun's shadow target, world time and markers, then render. */
  function renderFrame(dt) {
    const s = S();
    const P = s.player;
    if (s.frames % 10 === 0) figureShadows(s);
    shineFor(s);
    s.world.setShadowTarget(P.pos);
    s.world.update(dt, { minute: s.sim.clock.minute });
    G.Markers.update(s.markers, dt, s.markerView || { reduced: false });
    countDrawCalls(s.renderer);
    restHidden(s.scene);
    G.DrawList.trim(s);
    try {
      G.Effects.render();
    } finally {
      G.DrawList.restore();
    }
    s.frames += 1;
  }

  /** One full frame of the running game. `dt` in seconds. */
  function frame(dt, skipRender) {
    const s = S();
    if (!s.started) return;
    G.MouseLook.update(); // also while paused: the menu needs the pointer
    if (s.paused || s.hidden) {
      if (!skipRender) renderFrame(0);
      return;
    }
    stepSim(dt);
    stepActors(dt);
    stepUi(dt);
    autosaveTick(dt);
    G.Ambience.update(dt); // atmosphere (ambience.js); gated here with the rest of the frame
    if (!skipRender) renderFrame(dt);
  }

  /**
   * Advance by `real` seconds of wall time (one rAF). The simulation runs in steps of at most
   * MAX_STEP and the last step draws, so a slow device keeps real-time pace: a game day stays 48
   * real minutes (AC-6) instead of stretching when frames take longer than 0.1 s.
   */
  function advance(real) {
    const s = S();
    let left = Math.min(real, MAX_CATCHUP);
    while (left > MAX_STEP && s.started && !s.paused && !s.hidden) {
      stepSim(MAX_STEP);
      stepActors(MAX_STEP);
      s.saveT += MAX_STEP;
      left -= MAX_STEP;
    }
    frame(Math.min(left, MAX_STEP), false);
  }

  /* ------------------------------ time travel (rest, tests) ------------------------------ */

  /**
   * Skip forward up to n game minutes, one at a time so needs and prayer events still run (stops
   * early when a prayer falls due); returns the minutes advanced.
   */
  function advanceMinutes(n, resting) {
    const sim = S().sim;
    let done = 0;
    for (let i = 0; i < n; i += 1) {
      sim.clock.tick(sim.clock.realSecPerGameMin);
      sim.needs.tick(1);
      if (resting) sim.needs.rest(1);
      done += 1;
      const events = sim.prayer.update(sim.clock.minute, sim.clock.day);
      if (events.length) G.PrayerFlow.onEvents(events);
      if (events.some((e) => e.type === "due")) break;
    }
    G.Npcs.snapAll(S().npcs);
    S().hudDirty = true;
    return done;
  }

  /** Jump the clock to a minute (test hook): the prayer tracker follows and NPCs snap to their new places. */
  function setMinute(minute) {
    const sim = S().sim;
    sim.clock.set(minute);
    const events = sim.prayer.update(sim.clock.minute, sim.clock.day);
    if (events.length) G.PrayerFlow.onEvents(events);
    G.Npcs.snapAll(S().npcs);
    S().hudDirty = true;
  }

  /* ------------------------------ resize / quality ------------------------------ */

  /**
   * The title screen's orbiting backdrop renders at this share of the play resolution: it sits
   * behind a modal card, and a full-size software-GL frame there delays the player's press of
   * Start (notes-ipad.md). `launch` resizes back to 1 as soon as the game starts.
   */
  const TITLE_SCALE = 0.5;

  /**
   * The pixel-ratio cap for the device: 1.5 on phones; on tablets (iPads) 1 / 1.25 / 1.5 by tier,
   * since an iPad screen has two to three times a phone's CSS pixels at the same ratio (AC-P21).
   * No cap beyond the tier's own on desktop.
   */
  function touchCap(tier) {
    if (G.Env.tablet) return { low: 1, med: 1.25, high: 1.5 }[tier] || 1;
    return G.Env.coarse ? 1.5 : Infinity;
  }

  /**
   * Fit the renderer, camera and pixel ratio to the stage size (the ratio is capped by the quality
   * tier and on touch).
   */
  function resize() {
    const s = S();
    if (!s.renderer) return;
    const box = s.stage.parentElement;
    const w = Math.max(2, box.clientWidth);
    const h = Math.max(2, box.clientHeight);
    const hints = s.world ? s.world.qualityHints(s.quality) : { pixelRatio: 1 };
    const sharp = Math.min(hints.pixelRatio, touchCap(s.quality), G.Effects.sharpness());
    const cap = sharp * (s.started ? 1 : TITLE_SCALE);
    s.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    s.renderer.setSize(w, h, false);
    s.size = { w, h };
    G.Pace.now(); // a new size empties the canvas
    G.Camera.resize(w, h, w / h);
  }

  /**
   * Switch tier. `auto` (the frame-rate monitor) does not overwrite the saved choice, so one
   * transient stall never pins the game to a lower tier for good; a manual pick is saved.
   */
  function setQuality(tier, auto) {
    const s = S();
    s.quality = TIERS.indexOf(tier) === -1 ? "med" : tier;
    if (s.world) s.world.setQuality(s.quality);
    if (!auto) s.sim.settings.quality = s.quality;
    s.graceT = 2;
    if (s.shadowRigs) figureShadows(s);
    G.Effects.fit();
    resize();
  }

  /** Smoothed real frame time (always on: the `stats().fps` hook reads it). */
  function trackFps(real) {
    const s = S();
    if (!s.started || s.paused || s.hidden || !G.Pace.telling()) return;
    s.avgDt = U.lerp(s.avgDt, Math.min(real, 2), 0.05);
  }

  /**
   * Drop the extra effects, then one tier at a time, when the real frame rate stays under 40 fps (25 where a
   * phone draws 30, sim/pace.js) for SLOW_SECONDS of wall time.
   * A lone stall (tab switch, a shader compile; not STALLS of them in a row) and the 2 s after a tier change are ignored.
   */
  function monitor(real) {
    const s = S();
    if (!s.started || s.paused || s.hidden || s.frozen || !G.Settings.prefs.autoQuality || !s.autoQ)
      return;
    if (G.BootStream.making()) s.graceT = 2; // the town is still being built: not the device's own pace
    s.stalls = real > STALL && s.graceT <= 0 ? s.stalls + 1 : 0;
    if (s.graceT > 0 || (s.stalls > 0 && s.stalls < STALLS)) {
      s.graceT = Math.max(0, s.graceT - real);
      s.slowT = 0;
      return;
    }
    s.slowT = G.Pace.telling() && G.Pace.slow(s.avgDt) ? s.slowT + real : 0;
    if (s.slowT < SLOW_SECONDS) return;
    s.slowT = 0;
    if (G.Effects.stepBack()) return; // the extra effects go first, a quality tier only after that
    const i = TIERS.indexOf(s.quality);
    if (i > 0) {
      setQuality(TIERS[i - 1], true);
      s.downgrades += 1;
    }
  }

  /* ------------------------------ save ------------------------------ */

  /**
   * Write the game to storage (position included) when running; warns once if the browser blocks
   * storage; returns success.
   */
  function save() {
    const s = S();
    if (!s.started || !s.storage) return false;
    const at = G.CableRide.savePos(G.Home.savePos(s.player.pos));
    const state = G.Sim.capture(s.sim, { x: at.x, z: at.z });
    const res = KQ.Sim.Save.save(s.storage, state);
    if (!res.ok && res.reason === "unavailable" && !s.saveWarned) {
      s.saveWarned = true;
      G.UI.toast("Playing without saving. This browser blocks storage.", "hint", 6000);
    }
    return res.ok;
  }

  /** Save every 10 s of game-loop time so a closed tab loses almost nothing. */
  function autosaveTick(dt) {
    const s = S();
    s.saveT += dt;
    if (s.saveT < 10) return;
    s.saveT = 0;
    save();
  }

  /* ------------------------------ lifecycle ------------------------------ */

  /** Pause or resume: silences audio, and on pause also stops speech and saves. */
  function setPaused(value) {
    const s = S();
    s.paused = Boolean(value);
    G.Audio.setPaused(s.paused);
    G.Wake.sync();
    if (s.paused) {
      G.Speech.cancel();
      save();
    }
  }

  /** Mirror tab visibility into the game: a hidden tab stops sound and time and saves once. */
  function onVisibility() {
    const s = S();
    s.hidden = document.hidden;
    G.Audio.setHidden(s.hidden);
    if (s.hidden) {
      G.Speech.cancel();
      save();
    }
    s.last = performance.now();
  }

  /** The requestAnimationFrame callback: when a picture is due, measure real time and run one frame (sub-stepped when slow). */
  function raf(ts) {
    const s = S();
    requestAnimationFrame(raf);
    if (s.frozen) return void (s.last = ts);
    if (!G.Pace.due(ts)) return; // the phone rests until the next picture (frame-pace.js)
    const real = Math.max(0, (ts - s.last) / 1000);
    s.last = ts;
    trackFps(real);
    monitor(real);
    advance(real);
  }

  /** Resize / rotation: re-measure, re-frame an open prayer screen, keep the camera sane. */
  function onResize() {
    resize();
    if (S().started) G.PrayerFlow.refit();
  }

  /** Hook up resize, orientation, visibility and pagehide, then start the rAF loop. */
  function start() {
    const s = S();
    s.last = performance.now();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", () => setTimeout(onResize, 200));
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", save);
    G.Wake.init();
    requestAnimationFrame(raf);
  }

  /**
   * Deterministic advance for tests / probes: `ms` of game-loop time in 1/30 s steps; the last step
   * draws a frame so `stats()` and screenshots see the result. With `quiet` no frame is drawn at all:
   * a sim-only driver that moves the hero in a loop must pass it, because every drawn frame is queued
   * to the GPU process (software GL: ~0.4 s each on 2 CPUs) and the NEXT page task waits for the whole
   * backlog, which on a CI runner outlasts a test's timeout (notes-sim-slowdown.md).
   */
  function step(ms, quiet) {
    const n = Math.max(1, Math.round(ms / 33.3));
    for (let i = 0; i < n; i += 1) frame(1 / 30, quiet || i < n - 1);
    return n;
  }

  G.Loop = {
    scripted,
    studioShine,
    addFigure,
    start,
    frame,
    step,
    advanceMinutes,
    setMinute,
    resize,
    setQuality,
    figureShadows,
    save,
    setPaused,
    onVisibility,
    mapView,
  };
})((window.KQ = window.KQ || {}));
