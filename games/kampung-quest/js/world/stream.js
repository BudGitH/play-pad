/* ============================================================================
 * FILE: stream.js
 * PURPOSE: Lets the game start in a finished corner of the town while the rest is still being built (KQ.WorldParts.Stream).
 *          The whole town is laid out at once (places, colliders, paths, signs), but only the merged meshes near the hero
 *          are made before Start; the others wait here as tasks and are made nearest first, a few milliseconds a frame.
 * BUSINESS CONTEXT: PLAY-039 (playable within 5 seconds). The finished town is exactly the one a full build makes.
 * HOW: batch-build.js hands every mesh it would make to `sort`. A mesh that is only partly near is made twice: first its
 *      near part, later the whole, which then takes its place. Off (`begin({ on: false })`, `?still`, tests), everything
 *      is made on the spot.
 * DEPENDENCIES: KQ.Files (js/data/files.js), shadow-cast.js. The game layer drives `step` (js/game/boot-stream.js).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** What stands within this many metres of the hero is there before Start. */
  const NEAR = 60;
  /** A mesh this light is made whole at once when its corner is near: cheaper than making a part of it first. */
  const LIGHT = 9000;
  /** Small parts and shop interiors are shown only from close by: they come after everything else at the same distance. */
  const DETAIL_LATER = 40;
  const S = { on: false, focus: { x: 0, z: 0 }, tasks: [], added: null };

  /** Is a prim's model there? (Plain boxes and planes need none.) */
  const setOf = (pr) => (pr.part ? pr.part.set : null);
  const has = (set) => !set || KQ.Files.has(KQ.Files.envFile(set));
  const settled = (set) => !set || KQ.Files.settled(KQ.Files.envFile(set));
  const setsOf = (prims) => [...new Set(prims.map(setOf))].filter(Boolean);
  const load = (names) => KQ.Files.loadAll(names.map(KQ.Files.envFile));

  /** Start a build: `on` = stream it; `at` = where the hero will stand ({ x, z }). */
  function begin(o) {
    Object.assign(S, { on: Boolean(o.on), focus: o.at || S.focus });
  }

  /** The model sets a build must have before it may go on: all of them when nothing is streamed. */
  function sets(list) {
    return load(S.on ? list : Object.keys(KQ.EnvData));
  }

  /** How far (m) a primitive's footprint is from the hero. */
  const reach = (pr) => Math.hypot(pr.cx - S.focus.x, pr.cz - S.focus.z) - (pr.ext || 0) / 2;

  /** Is it within reach of the start? */
  const close = (pr) => reach(pr) < NEAR;

  /** Models whose nearest piece is farther away than this (m) are not waited for: they join in the first seconds. */
  const WAIT_FOR = 40;

  /** Fetch the sets that the near part of a batch needs. */
  function nearSets(batch) {
    const need = new Set();
    batch.buckets.forEach((b, key) => {
      if (!key.includes("~")) b.prims.forEach((pr) => reach(pr) < WAIT_FOR && need.add(setOf(pr)));
    });
    return load([...need].filter(Boolean));
  }

  /** The ground box round some prims. */
  function boxOf(prims) {
    const b = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
    prims.forEach(function (p) {
      const r = (p.ext || 0) / 2;
      b.x0 = Math.min(b.x0, p.cx - r);
      b.x1 = Math.max(b.x1, p.cx + r);
      b.z0 = Math.min(b.z0, p.cz - r);
      b.z1 = Math.max(b.z1, p.cz + r);
    });
    return b;
  }

  /** How far (m) a task is from the hero now; small details count as farther. */
  function distance(t) {
    const { box } = t;
    const { focus } = S;
    if (!box) return 0;
    const dx = Math.max(box.x0 - focus.x, focus.x - box.x1, 0);
    const dz = Math.max(box.z0 - focus.z, focus.z - box.z1, 0);
    return Math.hypot(dx, dz) + (t.detail ? DETAIL_LATER : 0);
  }

  /** The prims of a mesh to draw before Start. */
  function nowPart(job) {
    if (job.near) return [];
    const list = job.prims.filter((pr) => close(pr) && has(setOf(pr)));
    if (!list.length || !job.prims.every((pr) => has(setOf(pr)))) return list;
    const corners = job.prims.reduce((n, pr) => n + (pr.part ? pr.part.ni : pr.count), 0);
    return corners < LIGHT ? job.prims : list;
  }

  /** How near (m) the closest prim is that has not been drawn yet. */
  function gapOf(prims, drawn) {
    const done = new Set(drawn);
    return prims.reduce((d, pr) => (done.has(pr) ? d : Math.min(d, reach(pr))), Infinity);
  }

  /** Put a whole mesh where only its near part stood. */
  function finish(job, make, group, part) {
    const there = job.prims.filter((pr) => has(setOf(pr)));
    if (!there.length) return; // its models could not be loaded
    const mesh = make(job, there);
    group.add(mesh);
    mesh.updateMatrixWorld(true);
    if (part) {
      group.remove(part);
      P.ShadowCast.drop(part);
      part.geometry.dispose();
    }
    if (S.added) S.added(mesh, part);
  }

  /**
   * Make the meshes of a batch now, or a near part now and the rest later.
   * @param jobs [{ near, prims, ... }]; make(job, prims) builds one mesh; group they go into;
   * @param town true for the big batch in world coordinates (a train's is in its own: it is made when its models are there).
   * @returns the meshes made now.
   */
  function sort(jobs, make, group, town) {
    const out = [];
    jobs.forEach(function (job) {
      const there = job.prims.filter((pr) => has(setOf(pr)));
      const whole = there.length === job.prims.length;
      const now = !S.on || (!town && whole) ? there : town ? nowPart(job) : [];
      const part = now.length ? make(job, now) : null;
      if (part) out.push(part);
      if (!S.on || now.length === job.prims.length) return;
      S.tasks.push({
        name: job.name,
        box: town ? boxOf(job.prims) : null,
        detail: Boolean(job.near),
        gap: town && !job.near && (() => gapOf(job.prims, now)),
        sets: setsOf(job.prims),
        run: () => finish(job, make, group, part),
      });
    });
    if (group) out.forEach((m) => group.add(m));
    return out;
  }

  /** Run `fn` when a model set is there: at once, or as a task of the stream. What it adds to `group` is made to stand. */
  function whenSet(set, group, fn) {
    if (has(set)) return fn();
    if (!S.on) return; // it was asked for before the build began, and cannot be had
    S.tasks.push({
      box: null,
      sets: [set],
      run() {
        const from = group.children.length;
        if (has(set)) fn();
        group.children.slice(from).forEach(function (o) {
          o.updateMatrixWorld(true);
          o.matrixAutoUpdate = false;
          if (S.added) S.added(o, null);
        });
      },
    });
  }

  /** For tests: the meshes within `reach` metres that are not (wholly) there yet and have a piece that near. */
  const missing = (reach) => S.tasks.filter((t) => t.gap && t.gap() < reach).map((t) => t.name);

  /** The missing model sets, those of the nearest tasks first. */
  function wanted() {
    const near = S.tasks.map((t) => ({ t, d: distance(t) })).sort((a, b) => a.d - b.d);
    return [...new Set(near.flatMap((e) => e.t.sets))].filter((set) => !settled(set));
  }

  /** Do the nearest task whose models are there. Returns "done", "more", or "wait" (models are still on their way). */
  function step() {
    if (!S.tasks.length) return "done";
    let best = null;
    let bestD = Infinity;
    S.tasks.forEach(function (t) {
      const d = t.sets.every(settled) ? distance(t) : Infinity;
      if (d < bestD) [best, bestD] = [t, d];
    });
    if (!best) return "wait";
    S.tasks.splice(S.tasks.indexOf(best), 1);
    best.run();
    return S.tasks.length ? "more" : "done";
  }

  /** A build on the loading screen gives the page a frame once it has worked this long (ms). */
  const SLICE = 40;
  /**
   * Run a build written as a generator to its end; resolves with what it returns. It yields nothing where the page
   * may have a frame (`breathe`), or a promise to wait for.
   */
  async function run(gen, breathe) {
    if (!S.on) await sets([]); // nothing comes later: all the models first
    let last = performance.now();
    for (let r = gen.next(); ; r = gen.next()) {
      if (r.done) return r.value;
      if (r.value) await r.value;
      else if (breathe && performance.now() - last > SLICE) await breathe();
      else continue;
      last = performance.now();
    }
  }

  P.Stream = {
    begin,
    sets,
    nearSets,
    sort,
    whenSet,
    wanted,
    step,
    missing,
    run,
    pending: () => S.tasks.length,
    /** The hero has moved: what is near is near him now. */
    look: (x, z) => (S.focus = { x, z }),
    /** `fn(mesh, part)` is called for every mesh that joins the town after the build (part = what it replaced). */
    onAdded: (fn) => (S.added = fn),
  };
})((window.KQ = window.KQ || {}));
