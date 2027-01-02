/* ============================================================================
 * FILE: boot-stream.js
 * PURPOSE: Finishes the town while the player is already on the title screen or walking about (KQ.Game.BootStream):
 *          the far scenery, the rest of the cast, the crowd, then the vehicles, a few milliseconds per frame.
 * BUSINESS CONTEXT: PLAY-039 (the start may not take more than 5 seconds). boot.js builds only what stands round the
 *   hero before it enables Start; this file does the rest, nearest first, so that nobody waits for a street they
 *   cannot see. With `?still` or `?stream=0` boot.js builds everything first and this file does nothing.
 * HOW: `work` is one long generator; `pump` runs it for a share of each frame. "wait" = a file is still on its way.
 * DEPENDENCIES: KQ.WorldParts.Stream (js/world/stream.js), KQ.Files, npc-manager.js, crowd.js, vehicles.js, loop.js.
 * HOW TO TEST: tests/kampung-quest-startup.spec.mjs; hook `__kq.stream()`.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const P = () => KQ.WorldParts;
  /** Work per frame (ms): at least this much in play, and on the title screen, where nothing else moves. */
  const BUDGET = { play: 8, title: 24 };
  /** On a slow device a frame is long already: the work may take this share of it. */
  const SHARE = 0.3;
  const MOST = 400;
  /** Where a picture takes longer than this (ms) anyway, nothing looks smooth: photos and building go into the same one. */
  const CRAWL = 400;
  /** How long (ms) to leave it when a file is still on its way. */
  const WAIT = 60;
  /** Files fetched at the same time: the nearest first, without crowding out the photos. */
  const LANES = 3;
  /** The model sets fetched at once when a new game begins far from the place of the save. */
  const SOON = 5;
  /** Meshes warmed in one go once every material has been drawn (their shaders are there: only buffers to send). */
  const TOGETHER = 6;
  /** So many of the things that Start left out come into one picture. */
  const AT_ONCE = 2;
  /** What must stand when a game begins somewhere else than the town was begun (m). */
  const AT_HAND = 45;
  /** A frame longer than this (ms) takes more of them. */
  const SLOW = 100;
  /** So many of the last frames tell how fast the device is. */
  const PACES = 5;
  const St = {
    state: "off",
    stage: "",
    work: null,
    last: 0,
    worked: 0,
    paces: [],
    photos: [],
    fresh: [],
    cold: [],
    longest: 0,
    slow: "",
  };

  /** Fetch the missing models, those of the nearest scenery first, then the crowd and the vehicles. */
  async function fetchRest() {
    const { Files } = KQ;
    const { Stream } = P();
    for (let left = Stream.wanted(); left.length || Stream.unlaid(); left = Stream.wanted()) {
      if (left.length) await Files.loadAll(left.map(Files.envFile), LANES);
      else await new Promise((next) => setTimeout(next, WAIT)); // the far places name theirs when they are laid out
    }
    await Files.loadAll([Files.crowd].concat(Files.vehicles()), LANES);
  }

  /** One thing that fails costs itself, not the rest of the town. */
  function attempt(fn, instead) {
    try {
      return fn();
    } catch (err) {
      console.error("[KQ] building the town:", St.stage, err);
      return instead;
    }
  }

  /**
   * A new game over an old save: it begins at the start spot, but the town grew round the place of the save. Make what
   * is near now, and fetch the models that stand near it before all others; they follow within moments.
   */
  function hurry(spot) {
    const { Stream } = P();
    Stream.look(spot.x, spot.z);
    KQ.Files.loadAll(Stream.wanted().slice(0, SOON).map(KQ.Files.envFile), SOON);
    while ((Stream.unlaid() || Stream.missing(AT_HAND).length) && Stream.step() === "more");
  }

  /** The scenery and the cast in turns: one mesh, one neighbour. */
  function* town(s) {
    for (let left = true, scenery = ""; left || scenery !== "done"; ) {
      const at = s.started ? s.player.pos : s.bootSpot;
      P().Stream.look(at.x, at.z);
      St.stage = "town";
      scenery = attempt(P().Stream.step, "more");
      yield;
      St.stage = "cast";
      left = attempt(() => G.Npcs.grow(s.npcs), s.npcs.todo.length > 0);
      yield !left && scenery === "wait" ? "wait" : "";
    }
    P().Env.release();
  }

  /** The animals to ride, the cars, the bus and the traffic, one job at a time. */
  function* vehicles(s) {
    const jobs = [];
    G.Mounts.prepare((fn) => jobs.push(fn));
    G.Vehicles.prepare({ add: (fn) => jobs.push(fn) });
    for (const job of jobs) {
      while (job() === true) yield;
      yield;
    }
    yield* G.Crowd.usableSlots(s.crowd, s.crowd.slots); // again: nobody stands where a car is parked now
  }

  /**
   * The shaders that no picture has needed yet: those of the tier in play, and those of the low tier (it has fewer
   * lights), so that an automatic step down on a slow device builds none (AC-14). The driver works on them beside
   * the game.
   */
  function* shaders(s) {
    const lower = s.quality !== "low" && s.world.withLightsOf; // (the holy cities keep their lights)
    const kinds = new Map(); // one object for each material and way of drawing it
    const things = new THREE.Group(); // those of the street events come by chance, in the middle of play
    G.WorldEvents.THINGS.forEach((make) => things.add(make()));
    const collect = function (o) {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      const key = [].concat(o.material).map((m) => m.uuid);
      kinds.set([key, o.isInstancedMesh, Boolean(o.instanceColor), o.isSkinnedMesh].join(), o);
    };
    [s.scene, things].forEach((from) => from.traverse(collect));
    const todo = [...kinds.values()];
    while (todo.length) {
      const some = todo.splice(0, TOGETHER);
      G.Warm.link(s.renderer, s.scene, s.camera, some);
      yield;
      if (lower) lower("low", () => G.Warm.linkOther(s.renderer, s.scene, s.camera, some));
      yield;
    }
    const stands = [s.scene, things].flatMap(G.Warm.casters);
    G.Warm.linkShadows(s.renderer, s.scene, s.camera, stands);
    yield;
    if (!lower) return;
    lower("low", () => G.Warm.linkShadows(s.renderer, s.scene, s.camera, stands));
    yield;
  }

  /** Everything that is left to do after Start is enabled, in order. */
  function* work(s) {
    const { Files } = KQ;
    St.stage = "seats";
    yield* G.Npcs.recheckSeats(s.npcs); // against the plants near the start; the others once they stand
    yield;
    yield* town(s);
    G.BootPerf.mark("town-streamed");
    St.stage = "seats";
    yield* G.Npcs.recheckSeats(s.npcs);
    yield;
    St.stage = "crowd";
    while (!Files.settled(Files.crowd)) yield "wait";
    if (Files.has(Files.crowd)) yield* G.Crowd.fill(s.crowd);
    St.stage = "vehicles";
    while (!Files.vehicles().every(Files.settled)) yield "wait";
    if (Files.vehicles().every(Files.has)) yield* vehicles(s);
    St.stage = "shaders";
    yield* shaders(s);
    St.stage = "drawing";
    while (St.cold.length || G.Warm.waiting().length) yield "frame";
  }

  /** What has just been made is drawn once wherever it is, so its buffers do not wait for a turn of the camera. */
  function drawOnce(mesh) {
    if (!mesh.frustumCulled) return;
    mesh.frustumCulled = false;
    St.fresh.push({ mesh, frame: G.S.renderer.info.render.frame });
  }

  /**
   * What was built before Start but not seen in the first view, to be drawn once: first one mesh of every material
   * (a shader each), then the others.
   */
  function coldMeshes(s) {
    const seen = new Set();
    const [first, rest] = [[], []];
    s.scene.traverseVisible(function (o) {
      if (!o.frustumCulled || !(o.isMesh || o.isPoints || o.isLine)) return;
      const key = [].concat(o.material)[0];
      const known = seen.has(key) || Boolean(s.renderer.properties.get(key).currentProgram);
      seen.add(key);
      (known ? rest : first).push(o);
    });
    return first
      .map((o) => [o])
      .concat(
        Array.from({ length: Math.ceil(rest.length / TOGETHER) }, (_, i) => rest.slice(i * TOGETHER, (i + 1) * TOGETHER)), // prettier-ignore
      );
  }

  /** Is this picture still to be sent to the graphics card (and there to be sent)? */
  const unsent = (t) =>
    Boolean(t.image && t.version) && G.S.renderer.properties.get(t).__version !== t.version;

  /**
   * Bring what Start left out of the picture (warm.js) into it, before all other work: the largest first, each as soon
   * as its pictures are sent. Returns: was there any?
   */
  function reveal(ms, frameMs) {
    const t0 = performance.now();
    let many = Math.max(AT_ONCE, Math.min(6, Math.ceil(frameMs / SLOW)));
    const [any] = G.Warm.waiting();
    while (G.Warm.waiting().length && many > 0 && performance.now() - t0 < ms) {
      const photo = G.BootPerf.sceneTextures([G.Warm.waiting()[0]]).find(unsent);
      if (photo) G.S.renderer.initTexture(photo);
      else many -= G.Warm.show() ? 1 : 0;
    }
    return Boolean(any);
  }

  /**
   * Draw the next cold ones, when the last have been drawn. Where a frame takes long anyway, more go into one: they add
   * the same share to it, and it is over as soon.
   */
  function warm(frameMs) {
    if (St.fresh.length || !St.cold.length) return;
    const many = Math.min(6, Math.ceil(frameMs / SLOW));
    St.cold.splice(0, many).flat().forEach(drawOnce);
    const [soon] = St.cold; // the driver builds the next shader while this one is drawn
    const { S } = G;
    if (soon && !S.renderer.properties.get([].concat(soon[0].material)[0]).currentProgram)
      G.Warm.link(S.renderer, S.scene, S.camera, soon);
  }

  /** Hand the drawn ones back to the frustum test. */
  function settleFresh() {
    const now = G.S.renderer.info.render.frame;
    St.fresh = St.fresh.filter(function (f) {
      if (now <= f.frame) return true;
      f.mesh.frustumCulled = true;
      return false;
    });
  }

  /** The pictures of the scene, those of what stands nearest to the start first: that is what Start will show. */
  function photosOf(s) {
    const ball = new THREE.Sphere();
    const far = new Map();
    s.scene.traverse(function (o) {
      if (!o.material || !o.geometry) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
      far.set(o, Math.max(0, ball.center.distanceTo(s.bootSpot) - ball.radius));
    });
    return G.BootPerf.sceneTextures([...far.keys()].sort((a, b) => far.get(a) - far.get(b)));
  }

  /**
   * Send the next pictures that wait in the scene to the graphics card: one in play, and as many as fit into `ms` on
   * the title screen or where pictures are slow anyway. A new material would take all of its four along in the frame
   * that first shows it. Returns: was there one?
   */
  function sendPhotos(ms) {
    const { renderer } = G.S;
    const t0 = performance.now();
    let sent = 0;
    while (St.photos.length && (!sent || (ms > BUDGET.play && performance.now() - t0 < ms))) {
      const t = St.photos.shift();
      if (!unsent(t)) continue;
      renderer.initTexture(t);
      sent += 1;
    }
    return sent > 0;
  }

  /** How long (ms) a frame of this device takes: the shortest of the last few, for one hiccup says nothing. */
  function usual(ms) {
    St.paces = St.paces.concat(ms).slice(-PACES);
    return Math.min(...St.paces);
  }

  /** The time (ms) this frame may give to the work. */
  function budget(s, frameMs) {
    const least = s.started && !s.paused ? BUDGET.play : BUDGET.title;
    return Math.min(MOST, Math.max(least, frameMs * SHARE));
  }

  /** Work until the time is up; returns "done", "more", "wait" (for a file) or "frame" (for the next picture). */
  function spend(ms) {
    const t0 = performance.now();
    for (let from = t0; from - t0 < ms; ) {
      const r = St.work.next();
      const now = performance.now();
      if (now - from > St.longest) [St.longest, St.slow] = [now - from, St.stage];
      from = now;
      if (r.done) return "done";
      if (r.value) return r.value;
    }
    return "more";
  }

  /** One turn after a frame has been drawn. */
  function pump() {
    const s = G.S;
    const now = performance.now();
    // without the time of the last turn itself, or one long piece of work would earn the next turn even more
    const frameMs = usual(Math.max(0, now - St.last - St.worked));
    const ms = budget(s, frameMs);
    St.last = now;
    settleFresh();
    let r = "more";
    const sent = !s.contextLost && (reveal(ms, frameMs) || sendPhotos(ms));
    if (!s.contextLost && (!sent || frameMs > CRAWL)) {
      warm(frameMs);
      r = spend(ms);
    }
    St.worked = performance.now() - now;
    if (r === "done") return finish(s);
    if (r === "wait") setTimeout(next, WAIT);
    else next();
  }

  /** The next turn: after the next frame (a hidden tab draws none and waits). */
  function next() {
    requestAnimationFrame(() => setTimeout(guarded, 0));
  }

  /** A turn that fails must not stop the game: say so and go on with the rest. */
  function guarded() {
    try {
      pump();
    } catch (err) {
      console.error("[KQ] building the town:", err);
      finish(G.S);
    }
  }

  /** Everything is there. */
  function finish(s) {
    St.state = "done";
    s.renderer.shadowMap.needsUpdate = true; // the title backdrop draws its shadows only once
    requestAnimationFrame(() => setTimeout(settleFresh, 0));
    G.BootPerf.mark("streamed");
  }

  /** The hooks between the layers: a mesh or a neighbour that joins later is treated like the ones that were there. */
  function connect(s) {
    KQ.World.onGrow = function (group, mesh, old) {
      G.CamOcclude.grow(group, mesh, old);
      drawOnce(mesh);
    };
    s.npcs.onArrive = (A) => G.Loop.addFigure(s, A);
  }

  /** Start enabled: build the rest from now on. */
  function start(s) {
    connect(s);
    G.Warm.link(s.renderer, s.scene, s.camera, G.Warm.waiting());
    Object.assign(St, {
      state: "busy",
      work: work(s),
      last: performance.now(),
      cold: coldMeshes(s),
      photos: photosOf(s),
    });
    P().Tex.fetchRelief();
    fetchRest();
    next();
  }

  /** For tests: how far it is, what is left, and the longest single piece of work (ms). */
  function debug() {
    const { npcs } = G.S || {};
    return {
      state: St.state,
      stage: St.stage,
      meshes: P().Stream.pending(),
      cast: npcs ? npcs.todo.length : 0,
      longest: Math.round(St.longest),
      slow: St.slow,
    };
  }

  const busy = () => St.state === "busy";
  /** Still making things: the frame rate is not the device's own yet. Drawing them once afterwards costs little. */
  const making = () => busy() && St.stage !== "drawing";

  G.BootStream = { start, hurry, debug, busy, making };
})((window.KQ = window.KQ || {}));
