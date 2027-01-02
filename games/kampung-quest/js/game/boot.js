/* ============================================================================
 * FILE: boot.js
 * PURPOSE: Boots Kampung Quest: checks WebGL and storage, builds the renderer, world, hero,
 *          NPCs, azan audio and posture pictures behind a progress screen, then starts (or
 *          continues) the game from the Start button.
 * BUSINESS CONTEXT: AC-1 (no console errors over http and file://; KQ.CAN_FETCH gates every
 *   fetched asset and each has a procedural stand-in), AC-13 (corrupt / missing save = new game,
 *   never a throw), AC-14 (quality tier from the save / device).
 * DEPENDENCIES: all of js/game, KQ.World, KQ.Figures, KQ.Sim.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const BU = () => G.BootUI;
  const nextFrame = () => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));
  const params = new URLSearchParams(location.search);
  const TIERS = ["low", "med", "high"];
  /** The title backdrop draws on one rAF in this many: a software-GL frame there is a long task,
   *  and the player is waiting to press Start (notes-ipad.md). The orbit speed compensates. */
  const ORBIT_EVERY = 6;
  /** A new game starts before block 483 in Pasir Ris, the hero's home, a few steps from its lift and its playground. */
  const KAMPUNG_START = { x: 817.4, z: -64.4 };
  /** Where a new game starts: the void deck (kampung) or the hotel forecourt (Haramain). */
  const startSpot = () => (KQ.region === "haramain" ? KQ.HOLY.spawn : KAMPUNG_START);
  /** The longest (ms) Start waits for the photos when the rest of the town is built later; one that is late fills in. */
  const PHOTO_WAIT = 1200;
  /** May the game start before the whole town is built (boot-stream.js)? Tests that hold the clock want it complete. */
  const mayStream = (s) => !s.frozen && params.get("stream") !== "0";

  /** True when WebGL works; also notes a software renderer (SwiftShader / llvmpipe) in G.Env. */
  function webglOk() {
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      if (!gl) return false;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
      G.Env.softwareGL = /swiftshader|llvmpipe|software/i.test(name);
      return true;
    } catch (err) {
      return false;
    }
  }

  /** Create the single game-state object (KQ.Game.S) with its flags, timers and the after() helper. */
  function makeState(root) {
    return {
      root,
      stage: root.querySelector("#kqStage"),
      hudHost: root.querySelector("#kqHud"),
      started: false,
      paused: false,
      hidden: false,
      frozen: params.has("still"),
      t: 0,
      uiT: 0,
      saveT: 0,
      frames: 0,
      hudDirty: true,
      timers: [],
      size: { w: 1, h: 1 },
      avgDt: 1 / 60,
      slowT: 0,
      stalls: 0,
      graceT: 0,
      downgrades: 0,
      autoQ: params.get("autoq") !== "0",
      target: null,
      after(sec, fn) {
        this.timers.push({ at: this.t + sec, fn });
      },
    };
  }

  /** Create the WebGL renderer, scene and camera with the contract's colour and shadow settings. */
  function createRenderer(s, tier) {
    const renderer = new THREE.WebGLRenderer({
      canvas: s.stage,
      antialias: tier !== "low",
      powerPreference: G.Env.coarse ? "default" : "high-performance", // a phone must stay cool (PLAY-050)
    });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0; // AC-P20: a touch brighter (no clipped white, measured)
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    KQ.WorldParts.ShadowCast.attach(renderer);
    s.renderer = renderer;
    s.scene = new THREE.Scene();
    // The root never moves. three.js recomputes it every frame otherwise, and then every joint of every figure under
    // it as well, also of those whose own updates are switched off (`matrixWorldAutoUpdate`, npc-manager.js).
    s.scene.matrixAutoUpdate = false;
    s.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 600);
    G.Camera.init(s.camera);
    return renderer;
  }

  /**
   * Choose the quality tier: the ?q= flag, else the save, else low on touch (phones and tablets,
   * iPads included even with a keyboard: an iPad gen 7 has a weaker GPU than the phones that
   * already start low; AC-P21) and on software GL, and high elsewhere.
   */
  function pickTier(saved) {
    const q = params.get("q");
    if (q === "low" || q === "med" || q === "high") return q;
    if (saved.status === "loaded") return saved.state.settings.quality;
    return G.Env.coarse || G.Env.softwareGL ? "low" : "high";
  }

  /** Build the neighbourhood behind the loading screen (step 1). */
  async function buildWorld(s, tier, saved) {
    BU().setStep(0, "now");
    BU().setProgress(0.04);
    await nextFrame();
    G.BootPerf.worldBudget(tier);
    s.bootSpot = saved.state.pos || startSpot();
    KQ.WorldParts.Tex.reliefLater = s.stream;
    // the town waits for its models, but only the last step for the photos: they do not share the line
    if (s.stream) KQ.WorldParts.Tex.turn = KQ.Files.models();
    KQ.WorldParts.Stream.begin({ on: s.stream, at: s.bootSpot });
    s.world = await KQ.World.build(s.scene, {
      quality: tier,
      renderer: s.renderer,
      assetBase: KQ.ASSET_BASE,
      breathe: nextFrame,
    });
    s.quality = tier;
    G.Loop.resize();
    BU().setStep(0, "done");
    BU().setProgress(0.4);
    G.CamOcclude.indexFor(s.world.group); // the camera's occluder index (~50 ms), behind the loading bar
    G.BootPerf.mark("world");
  }

  /** Create the hero, NPCs, markers and collectibles (step 2). */
  async function buildActors(s, saved) {
    BU().setStep(1, "now");
    await nextFrame();
    if (!(await KQ.Files.people())) throw new Error("the people could not be loaded");
    s.player = G.Player.create(s.scene);
    s.player.group.visible = false;
    if (s.stream) linkTown(s, saved);
    await nextFrame();
    s.npcs = G.Npcs.create(s.scene, s.world, null, s.stream);
    if (!s.stream) await KQ.Files.loadAll(KQ.Files.vehicles().concat(KQ.Files.crowd));
    s.crowd = G.Crowd.create(s.scene, s.world, s.npcs, s.renderer, s.camera, s.stream);
    s.markers = G.Markers.create(s.scene);
    s.collect = G.Collectibles.create(s.scene, s.world);
    if (s.stream) G.Vehicles.hold();
    else {
      G.Vehicles.prepare(G.Defer); // queued, drained behind the loading bar (before the crowd's first prune)
      G.Defer.add(() => G.Crowd.prune(s.crowd), "crowd prune"); // after every vehicle job above
    }
    G.Loop.studioShine(s);
    if (s.stream) linkPeople(s);
    BU().setStep(1, "done");
    BU().setProgress(0.5, "Waking up the neighbours...");
    G.BootPerf.mark("actors");
  }

  /**
   * Build one quality tier's shader variants: the world's look and light count, the figures that
   * cast shadows on that tier, a compile of everything, and one tiny render that also builds the
   * shadow-depth programs (renderer.compile does not). Leaves the scene on that tier.
   */
  function compileTier(s, tier) {
    s.quality = tier;
    s.world.setQuality(tier);
    G.Loop.figureShadows(s);
    s.world.setShadowTarget(startSpot());
    G.Crowd.showAll(s.crowd, true);
    s.renderer.compile(s.scene, s.camera);
    G.BootPerf.mark("compile-" + tier);
    G.BootPerf.drawEverything(s.scene, () => s.renderer.render(s.scene, s.camera));
    G.BootPerf.mark("render-" + tier);
    G.Crowd.showAll(s.crowd, false);
  }

  /**
   * Put on the scene what only Start would bring: the picked hero in his or her clothes (Dani is a body of his own) and
   * a mission star. Their shaders are half a second of work, which else falls into the first frame of play (AC-P23).
   */
  function rehearse(s) {
    const own = { ihram: false, cut: "none" };
    const gender = G.Hero.choice();
    const wardrobe = KQ.Sim.Hero.wardrobeFor(gender).DEFAULT; // each hero has a default of their own
    G.Player.applyOutfit(s.player, KQ.Sim.Save.defaultState().outfit, own, wardrobe, { gender });
    G.Markers.starFor(s.markers, s.npcs.agents[0]);
  }

  /**
   * The way the hero faces when a game begins at `saved` (a saved place), or at the start spot when there is none. A save
   * holds no heading: with a wall behind the hero the camera would hang over their head, so they face where it has room.
   */
  function headingAt(s, saved) {
    if (!saved) return startHeading();
    const { colliders, group, heightAt } = s.world;
    const groundY = heightAt(saved.x, saved.z);
    return G.Camera.openHeading(0, saved, { colliders, occluders: group, groundY });
  }

  /** Put the camera where the game will begin: behind the hero, who stands at the start spot. */
  function startView(s, clock, saved) {
    const at = s.bootSpot;
    s.bootHeading = headingAt(s, saved.state.pos);
    G.Player.place(s.player, at.x, at.z, s.bootHeading, s.world.heightAt);
    G.Camera.snapBehind(s.bootHeading);
    const still = { x: 0, y: 0, mag: 0, run: false };
    const { colliders, group } = s.world;
    const hero = {
      pos: s.player.pos,
      heading: s.bootHeading,
      move: still,
      groundY: s.player.pos.y,
    };
    G.Camera.update(0, Object.assign(hero, { colliders, occluders: group }), true);
    s.camera.updateMatrixWorld(true);
    s.world.setShadowTarget(at);
    s.world.update(0, { minute: clock.minute });
  }

  /**
   * The town is there: find out what of it makes up the first picture and hand those shaders to the graphics driver,
   * which works on them while the rest is still being made (warm.js). What is hidden behind something else, or tiny,
   * gets its shader a moment after Start is enabled.
   */
  function linkTown(s, saved) {
    const { Warm } = G;
    s.world.setQuality(s.quality);
    startView(s, saved.state.clock, saved);
    const view = Warm.inView(s.scene, s.camera);
    const main = Warm.seen(s.renderer, s.camera, view);
    s.firstView = view.filter((o) => main.has(o.material));
    Warm.hold(view.filter((o) => !main.has(o.material)));
    Warm.link(s.renderer, s.scene, s.camera, s.firstView);
    G.BootPerf.mark("link-town");
  }

  /** The hero and the first neighbour are there: their shaders too. */
  function linkPeople(s) {
    rehearse(s);
    const people = [];
    s.player.group.visible = s.npcs.agents[0].group.visible = true;
    [s.player.group, s.npcs.agents[0].group].forEach((g) =>
      g.traverseVisible((o) => o.material && people.push(o)),
    );
    s.firstView.push(...people);
    G.Warm.link(
      s.renderer,
      s.scene,
      s.camera,
      people.filter((o) => o.layers.test(s.camera.layers)),
    );
    s.player.group.visible = false;
    G.BootPerf.mark("link-people");
  }

  /**
   * The same when the town streams (PLAY-039): only what the first view shows, drawn small. The rest is drawn once
   * bit by bit while the player reads the title card (boot-stream.js).
   */
  async function warmStartView(s) {
    BU().setProgress(0.86, "Making everything shiny...");
    await nextFrame();
    await G.Warm.linked(s.renderer, nextFrame);
    G.BootPerf.mark("linked");
    s.player.group.visible = true;
    G.Loop.figureShadows(s);
    s.renderer.setSize(2, 2, false);
    s.renderer.render(s.scene, s.camera);
    G.BootPerf.mark("first-view");
    s.player.group.visible = false;
    G.Loop.resize();
    await nextFrame();
    G.BootPerf.mark("shaders");
  }

  /**
   * Compile the shader programs the auto-downgrade can reach behind the loading screen: the start
   * tier and every tier BELOW it (Loop.monitor only ever drops tiers), so Start, the first walk to
   * a new area and a downgrade never freeze on a compile (PERF-08, R2-PERF-01, R2-PERF-04). Higher
   * tiers are only reached by a manual settings change and are built later by compileRest, which
   * keeps the loader short (R3-PERF-01: compiling all three tiers tripled the load time). The
   * canvas is shrunk while doing it (programs do not depend on size) and the hero, hidden until
   * Start, is shown so its meshes are drawn too. One frame is yielded between tiers so the loading
   * screen keeps painting; the start tier goes last so it is the state the game begins in.
   */
  async function precompile(s) {
    BU().setProgress(0.86, "Making everything shiny...");
    await nextFrame();
    const start = s.quality;
    const heroShown = s.player.group.visible;
    s.player.group.visible = true;
    rehearse(s);
    s.renderer.setSize(2, 2, false);
    const order = s.stream ? [start] : TIERS.slice(0, TIERS.indexOf(start)).concat(start);
    for (const tier of order) {
      compileTier(s, tier);
      await nextFrame();
    }
    s.player.group.visible = heroShown;
    G.Loop.resize();
    G.BootPerf.mark("shaders");
  }

  /**
   * Compile one tier that the loader skipped, then put the scene back on the tier in play. Runs
   * between frames, so no half-set state is ever drawn: the tier, the figures' shadows and the
   * renderer size are restored before the next rAF.
   */
  function compileOther(s, tier) {
    const keep = s.quality;
    s.renderer.setSize(2, 2, false);
    compileTier(s, tier);
    s.quality = keep;
    s.world.setQuality(keep);
    G.Loop.figureShadows(s);
    G.Loop.resize();
  }

  /**
   * Build the tiers the loader skipped (those above the start tier, and all others when the town streams) after
   * Start, one per tick, only while the Pause menu is open (the game is stopped, so the one-off compile is hidden behind the menu) or never at all if
   * the player stays in the game. A manual upgrade made before that just compiles on the spot.
   * Stops by itself once every tier is built.
   */
  function compileRest(s, start) {
    const todo = TIERS.filter((t, i) => i > TIERS.indexOf(start) || (s.stream && t !== start));
    const timer = setInterval(function () {
      if (!todo.length) clearInterval(timer);
      else if (s.started && s.paused && !s.hidden && !G.BootStream.busy())
        compileOther(s, todo.shift());
    }, 500);
  }

  /** Poll a condition every 80 ms until it holds or the time runs out; resolves with the final answer. */
  function waitUntil(test, ms) {
    return new Promise(function (resolve) {
      const t0 = performance.now();
      (function poll() {
        if (test() || performance.now() - t0 > ms) resolve(test());
        else setTimeout(poll, 80);
      })();
    });
  }

  /**
   * Wait for the photo textures (over http) or note that they are drawn in code (file://), then
   * upload every texture a few per frame so the shader step does not do it in one long task.
   */
  async function loadTextures(s) {
    await fetchTextures(s);
    await G.BootPerf.uploadTextures(s.renderer, s.stream ? s.firstView : s.scene, (f) =>
      BU().setProgress(0.66 + 0.2 * f, "Painting the town..."),
    );
  }

  /** The photo downloads (bar 50 -> 66 %), or the file:// note. */
  async function fetchTextures(s) {
    if (!G.Env.canFetch) {
      BU().setStep(2, "skip", "drawn in code");
      BU().note(
        "On file:// the photo textures are skipped and drawn in code instead; nothing is wrong. Everything else works.",
      );
      return;
    }
    BU().setStep(2, "now");
    const mgr = THREE.DefaultLoadingManager;
    mgr.onProgress = (url, loaded, total) =>
      BU().setProgress(0.5 + 0.16 * (loaded / Math.max(1, total)), "Painting the town...");
    await waitUntil(() => !mgr.isLoading, s.stream ? PHOTO_WAIT : 20000);
    mgr.onProgress = undefined; // photos that come later do not move the bar back
    KQ.WorldParts.Tex.standInLate();
    G.BootPerf.mark("textures-loaded");
    BU().setStep(2, "done");
  }

  /** Check the azan recording loads; if not, the chime and captions stand in. */
  async function loadAzan(s) {
    BU().setStep(3, "now");
    const ok = await G.Audio.probeAzan();
    if (ok) BU().setStep(3, "done");
    else BU().setStep(3, "skip", "chime and captions instead");
    if (!s.stream) BU().setProgress(0.9); // else Start may be enabled already
  }

  /**
   * Queue the posture pictures for the prayer screens on the time-sliced queue, one per frame,
   * after Start is enabled (the title screen is idle; a prayer screen opened first renders the rest
   * at once). Labels only if that fails.
   */
  function renderPictures(s) {
    BU().setStep(4, "now");
    try {
      G.Pictures.queuePostures(s.renderer, G.Defer);
      G.Defer.add(() => BU().setStep(4, "done"), "pictures done");
    } catch (err) {
      console.warn("[KQ] posture pictures skipped:", err && err.message);
      BU().setStep(4, "skip", "labels only");
    }
  }

  /* ------------------------------ title backdrop ------------------------------ */

  /**
   * Slowly orbit the camera around the town behind the title card until the game starts (frozen in
   * tests, throttled).
   */
  function titleOrbit(s) {
    let a = 0;
    // The backdrop is a wide view of the town behind a modal card, and the player is about to press
    // Start: it renders at half resolution (Loop.resize, while the game has not started) and its
    // shadow map, whose target never moves here, is drawn once (notes-ipad.md, the Start-tap round).
    G.Loop.resize();
    (function loop() {
      if (s.started) return;
      requestAnimationFrame(loop);
      if (s.frozen) return;
      s.orbitSkip = (s.orbitSkip || 0) + 1;
      if (s.orbitSkip % ORBIT_EVERY) return;
      // while the town is still being built the backdrop is the place where the game begins: that is there already
      if (G.BootStream.busy()) return void s.renderer.render(s.scene, s.camera);
      a += 0.01 * ORBIT_EVERY * 0.33;
      const cam = G.Region.titleCamera(a);
      if (cam) {
        s.camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
        s.camera.lookAt(cam.look[0], cam.look[1], cam.look[2]);
      } else {
        s.camera.position.set(14 + Math.sin(a) * 34, 7.5, -16 + Math.cos(a) * 34);
        s.camera.lookAt(20, 2.2, -20);
      }
      s.world.update(0, { minute: 640 });
      s.world.setShadowTarget(cam ? cam.target : { x: 20, z: -20 });
      s.renderer.render(s.scene, s.camera);
      s.renderer.shadowMap.autoUpdate = false; // the target is fixed here; launch() turns it back on
    })();
  }

  /* ------------------------------ launch ------------------------------ */

  /**
   * Start a game from a state: build the sim, place hero and NPCs, hide the title, show the HUD and
   * start the loop.
   */
  function launch(s, state) {
    // Anything queued without a `when` gate (vehicles, the bus, traffic, the crowd's slot prune)
    // belongs to the world and must exist before the first frame: a test that drives game time
    // with __kq.step never waits for the queue's own animation frames (notes-ipad.md).
    G.Defer.flushUngated();
    s.sim = G.Sim.create(state);
    G.Audio.setMuted(state.settings.muted);
    G.Player.applyOutfit(s.player, s.sim.outfit);
    G.Npcs.attachSim(s.npcs, s.sim);
    const pos = s.sim.pos || startSpot();
    G.Player.place(s.player, pos.x, pos.z, headingAt(s, s.sim.pos), s.world.heightAt);
    s.player.group.visible = true;
    G.Camera.snapBehind(s.player.heading);
    s.sim.prayer.update(s.sim.clock.minute, s.sim.clock.day);
    G.Npcs.snapAll(s.npcs);
    G.Loop.setQuality(s.quality);
    s.started = true;
    s.renderer.shadowMap.autoUpdate = true; // the title backdrop drew its shadow map once
    G.Loop.resize(); // back to full resolution: the backdrop rendered at half (titleOrbit)
    document.body.classList.add("kq-playing");
    s.hudHost.hidden = false;
    BU().hideTitle();
    G.Loop.frame(0);
    G.PrayerFlow.restoreDue();
    G.PrayerFlow.resume();
    const welcome = G.Region.welcome(KQ.region === "haramain" ? KQ.Holy.cityOf(pos.x) : null);
    if (welcome) G.UI.toast(welcome, "good", 7000, "holy-welcome");
    else if (!s.sim.pos)
      G.UI.toast("Welcome home to Block 483! Say hi to Kak Lina.", "good", 7000, "first-friend");
    if (!s.loopStarted) {
      s.loopStarted = true;
      G.Loop.start();
    }
  }

  /** The way a new hero faces: west to Kak Lina and the covered way, south toward the Haram's gate. */
  const startHeading = () => (KQ.region === "haramain" ? 0 : -Math.PI / 2);

  /**
   * Start or continue the game from a title button; New game also clears the save. A new game
   * wears the hero picked on the title card (boy or girl, in that hero's own default clothes).
   */
  function begin(s, saved, fresh) {
    G.Audio.unlock();
    G.Voice.unlock(); // iOS: speech may only start inside a gesture
    G.Audio.loadAzan();
    if (fresh && s.storage) KQ.Sim.Save.clear(s.storage);
    const isNew = fresh || saved.status !== "loaded";
    const state = isNew ? KQ.Sim.Save.defaultState() : saved.state;
    if (fresh) state.settings.quality = s.quality;
    state.settings.muted = BU().refs.muted; // as the sound button of the start screen shows it, a new game too
    if (isNew) Object.assign(state, KQ.Sim.Hero.start(G.Hero.choice(), saved.state.hero));
    if (fresh && s.stream) G.BootStream.hurry(startSpot());
    launch(s, state);
    G.HudLayout.armTurnHint();
  }

  /** The day and time of the saved game for the Play button ("Day 3, 09:40"), empty for a new game. */
  function savedLabel(saved) {
    if (saved.status !== "loaded") return "";
    const c = saved.state.clock;
    return KQ.Sim.Clock.dayTimeLabel(c.day, c.minute).replace("day", "Day");
  }

  /** The saved game (untrusted, cleaned by KQ.Sim.Save), or a fresh one when storage is blocked. */
  function loadSave(storage) {
    if (!storage) return { state: KQ.Sim.Save.defaultState(), status: "unavailable" };
    return KQ.Sim.Save.load(storage);
  }

  /** Put up "Who are you?": Dani is chosen for a new player, the saved hero for a returning one. */
  function offerHero(saved) {
    const old = saved.status === "loaded" && saved.state.hero;
    G.Hero.initPicker(!old, old && old.gender);
  }

  /** The controls: HUD, touch, keyboard, and a first touch that lets the browser play sound. */
  function attachControls(s) {
    G.Hud.build(s.hudHost, G.Actions.handle);
    G.LifeChip.init(); // an empty status region from the start, so the first event hint is announced
    G.Input.attach({ stage: s.stage, joystick: G.Hud.refs.joy, knob: G.Hud.refs.knob });
    G.MouseLook.attach();
    G.Input.setHandler((name) => G.Actions.handle(name));
    window.addEventListener("keydown", G.UI.trap);
    document.body.classList.toggle("kq-less-motion", G.Settings.reduced());
    document.addEventListener("contextmenu", (e) => e.preventDefault());
    ["pointerdown", "touchend", "keydown"].forEach((ev) =>
      window.addEventListener(ev, () => s.started && G.Audio.unlock(), { passive: true }),
    );
  }

  /**
   * Build what must be there before Start: everything, or (streaming) the first view only; then the rest follows
   * while the player is on the title card or plays already (boot-stream.js).
   */
  async function buildAll(s, saved) {
    s.stream = mayStream(s);
    await buildWorld(s, pickTier(saved), saved);
    await buildActors(s, saved);
    await loadTextures(s);
    if (s.stream) {
      await warmStartView(s);
      loadAzan(s);
    } else {
      await precompile(s);
      await loadAzan(s);
    }
    renderPictures(s);
  }

  /** The boot sequence: bind the title, read prefs and save, build everything, then wait for Start. */
  async function run(root) {
    BU().bind();
    const storage = G.Settings.getStorage();
    G.Settings.load(storage);
    const saved = loadSave(storage);
    const s = (G.S = makeState(root));
    s.storage = storage;
    offerHero(saved);
    G.BootPerf.applyDeviceClass(root);
    G.UI.init(root);
    G.Speech.init();
    createRenderer(s, pickTier(saved));
    G.BootPerf.watchContext(s);
    attachControls(s);
    await buildAll(s, saved);
    if (!storage)
      BU().note("Saving is off in this browser, so your progress lasts until you close the tab.");
    BU().ready(savedLabel(saved), saved.state.settings.muted);
    titleOrbit(s);
    const refs = BU().refs;
    refs.start.addEventListener("click", () => begin(s, saved, false));
    // New game with a save: the first press puts up "Who are you?", the next one starts
    refs.newGame.addEventListener("click", () => G.Hero.reveal() || begin(s, saved, true));
    compileRest(s, s.quality);
    G.BootPerf.mark("ready");
    G.Boot.ready = true;
    if (s.stream) G.BootStream.start(s);
  }

  /** Clear the save and reload for a brand-new game (pause menu). */
  function startOver() {
    const s = G.S;
    if (s.storage) KQ.Sim.Save.clear(s.storage);
    s.paused = false;
    location.reload();
  }

  /** Entry point: show the friendly card when WebGL is missing, else run the boot sequence. */
  function init() {
    const root = document.getElementById("kq");
    if (!webglOk()) {
      BU().bind();
      BU().showError(() => location.reload());
      return;
    }
    run(root).catch(function (err) {
      console.error("[KQ] boot failed:", err);
      BU().showError(() => location.reload());
    });
  }

  G.Boot = { init, startOver, ready: false };
})((window.KQ = window.KQ || {}));
