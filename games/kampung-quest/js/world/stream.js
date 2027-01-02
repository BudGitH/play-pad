/* ============================================================================
 * FILE: stream.js
 * PURPOSE: Lets the game start in a finished corner of the town while the rest is still being built (KQ.WorldParts.Stream).
 *          The whole town is laid out at once (places, colliders, paths, signs), but only the merged meshes near the hero
 *          are made before Start; the others wait here as tasks and are made nearest first, a few milliseconds a frame.
 * BUSINESS CONTEXT: PLAY-039 (playable within 5 seconds). The finished town is exactly the one a full build makes.
 * HOW: batch-build.js hands every mesh it would make to `sort`. A mesh that is only partly near is made twice: first its
 *      near part, later the whole, which then takes its place. Off (`begin({ on: false })`, `?still`, tests), everything
 *      is made on the spot. Costly shapes of far places (PLAY-042: the floors of a tower block, the finish of a shop's
 *      room) are not even worked out before Start: `Batch.later` keeps them, `sortEarly` has them done first of all.
 * DEPENDENCIES: KQ.Files (js/data/files.js), shadow-cast.js. The game layer drives `step` (js/game/boot-stream.js).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  /** What stands within this many metres of the hero is there before Start. */
  const NEAR = 50;
  /** A mesh this light is made whole at once when its corner is near: cheaper than making a part of it first. */
  const LIGHT = 9000;
  /** Small parts and shop interiors are shown only from close by: they come after everything else at the same distance. */
  const DETAIL_LATER = 40;
  const S = { on: false, focus: { x: 0, z: 0 }, tasks: [], going: null, added: null, rest: 0 };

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

  /** May the shapes within `box` be worked out after Start? Nothing in it can count as close then. null = always. */
  function waits(box) {
    if (!S.on || !box) return S.on;
    const [cx, cz] = [(box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2];
    return reach({ cx, cz, ext: box.x1 - box.x0 + box.z1 - box.z0 }) >= NEAR;
  }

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

  /** Put a mesh into the town, in the place of `part` if there is one. */
  function join(group, mesh, part) {
    group.add(mesh);
    mesh.updateMatrixWorld(true);
    if (part) {
      group.remove(part);
      P.ShadowCast.drop(part);
      if (part.isInstancedMesh)
        part.dispose(); // its shape is shared with the whole one
      else part.geometry.dispose();
    }
    if (S.added) S.added(mesh, part);
  }

  /** Put a whole mesh where only its near part stood. */
  function finish(job, make, group, part) {
    const there = job.prims.filter((pr) => has(setOf(pr)));
    if (there.length) join(group, make(job, there), part); // else its models could not be loaded
  }

  /** The task that makes a mesh of the town whole; `now` = its prims that stand already, as the mesh `part`. */
  function promise(job, make, group, now, part, town) {
    S.tasks.push({
      name: job.name,
      box: town ? boxOf(job.prims) : null,
      detail: Boolean(job.near),
      gap: town && !job.near && (() => gapOf(job.prims, now)),
      sets: setsOf(job.prims),
      run: () => finish(job, make, group, part),
    });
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
      if (S.on && now.length < job.prims.length) promise(job, make, group, now, part, town);
    });
    if (group) out.forEach((m) => group.add(m));
    return out;
  }

  /** The model sets of some meshes, those of the nearest first. */
  function setsByDistance(jobs) {
    const near = new Map();
    jobs.forEach((job) =>
      job.prims.forEach(function (pr) {
        const set = setOf(pr);
        if (set) near.set(set, Math.min(reach(pr), near.has(set) ? near.get(set) : Infinity));
      }),
    );
    return [...near.keys()].sort((a, b) => near.get(a) - near.get(b));
  }

  /**
   * Like `sort`, for a town of which some shapes are not worked out yet: only the near parts are made now. The first
   * tasks work out the rest, then all meshes are planned anew.
   * @param late { rest: [functions that put the missing shapes in], plan() all meshes again, clear() the batch }.
   */
  function sortEarly(jobs, make, group, late) {
    const drawn = new Map(); // name -> { mesh, prims }
    jobs.forEach(function (job) {
      const prims = nowPart(job);
      if (prims.length) drawn.set(job.name, { mesh: make(job, prims), prims: prims.slice() });
    });
    const task = (run, ask) => S.tasks.push({ box: null, sets: [], ask, run });
    S.rest += 1;
    late.rest.forEach((fn) => task(fn, []));
    task(function () {
      S.rest -= 1;
      planAgain(late.plan(), make, group, drawn);
      late.clear();
    }, setsByDistance(jobs));
    const out = [...drawn.values()].map((d) => d.mesh);
    group.add(...out);
    return out;
  }

  /** All shapes are there: a task for each mesh that is not whole. */
  function planAgain(jobs, make, group, drawn) {
    jobs.forEach(function (job) {
      let d = drawn.get(job.name);
      drawn.delete(job.name);
      if (!d) d = regroup(job, make, group, drawn);
      if (d.prims.length < job.prims.length) promise(job, make, group, d.prims, d.mesh, true);
    });
    drawn.forEach((d) => group.remove(d.mesh)); // (never: each cell of a mesh cut anew was its heir)
  }

  /**
   * A mesh that was light enough for one piece has become so heavy that it is cut into cells ("batch:metal" is now
   * "batch:metal@0,1", ...): the near part of this cell, the first of them in the place of the old mesh.
   */
  function regroup(job, make, group, drawn) {
    const whole = job.name.split("@")[0];
    const old = drawn.get(whole);
    if (!old) return { mesh: null, prims: [] };
    const had = new Set(old.prims);
    const prims = job.prims.filter((pr) => had.has(pr));
    if (!prims.length) return { mesh: null, prims };
    const mesh = make(job, prims);
    old.left = (old.left || old.prims.length) - prims.length;
    join(group, mesh, old.left ? null : old.mesh);
    if (!old.left) drawn.delete(whole);
    return { mesh, prims };
  }

  /**
   * A piece of work that nothing near the start needs (a texture of far places): at once, or first thing after Start.
   * @param steps a generator function: it yields where the game may draw a picture in between.
   */
  function after(steps) {
    if (S.on) S.tasks.push({ box: null, sets: [], run: steps });
    else for (const step of steps()) void step;
  }

  /** Go on with the task that is done in steps. Returns: is there one? */
  function goOn() {
    if (S.going && S.going.next().done) S.going = null;
    return Boolean(S.going);
  }

  /**
   * Instanced things that stand at `spots` ([{ x, z }]): those near the start now, all of them after it, in their place.
   * @param make(spots) builds them, adds them to the group and returns the meshes, always as many and in the same order.
   */
  function place(spots, group, make) {
    const near = S.on ? spots.filter((p) => reach({ cx: p.x, cz: p.z }) < NEAR) : spots;
    const parts = make(near);
    if (near.length === spots.length) return;
    const next = (run) => S.tasks.push({ box: null, sets: [], run });
    const swap = () =>
      make(spots).forEach(function (mesh, i) {
        mesh.updateMatrixWorld(true);
        mesh.matrixAutoUpdate = false;
        group.remove(mesh); // until its turn, or it would be drawn together with its near part
        next(() => join(group, mesh, parts[i])); // one after the other: each is a piece of work of its own
      });
    next(swap);
  }

  /** Run `fn`; what it adds to `group` is made to stand and joins the town. */
  function settle(group, fn) {
    const from = group.children.length;
    fn();
    group.children.slice(from).forEach(function (o) {
      o.updateMatrixWorld(true);
      o.matrixAutoUpdate = false;
      if (S.added) S.added(o, null);
    });
  }

  /** Run `fn` when a model set is there: at once, or as a task of the stream. What it adds to `group` is made to stand. */
  function whenSet(set, group, fn) {
    if (has(set)) return fn();
    if (!S.on) return; // it was asked for before the build began, and cannot be had
    S.tasks.push({
      box: null,
      sets: [set],
      run: () => has(set) && settle(group, fn),
    });
  }

  /** For tests: the meshes within `reach` metres that are not (wholly) there yet and have a piece that near. */
  const missing = (reach) => S.tasks.filter((t) => t.gap && t.gap() < reach).map((t) => t.name);

  /** The missing model sets, those of the nearest tasks first. */
  function wanted() {
    const near = S.tasks.map((t) => ({ t, d: distance(t) })).sort((a, b) => a.d - b.d);
    return [...new Set(near.flatMap((e) => e.t.ask || e.t.sets))].filter((set) => !settled(set));
  }

  /** Do the nearest task whose models are there. Returns "done", "more", or "wait" (models are still on their way). */
  function step() {
    if (S.going) return goOn() || S.tasks.length ? "more" : "done";
    if (!S.tasks.length) return "done";
    let best = null;
    let bestD = Infinity;
    S.tasks.forEach(function (t) {
      const d = t.sets.every(settled) ? distance(t) : Infinity;
      if (d < bestD) [best, bestD] = [t, d];
    });
    if (!best) return "wait";
    S.tasks.splice(S.tasks.indexOf(best), 1);
    const steps = best.run();
    S.going = steps && steps.next ? steps : null;
    return goOn() || S.tasks.length ? "more" : "done";
  }

  /** A build on the loading screen gives the page a frame once it has worked this long (ms); each costs up to 16 ms. */
  const SLICE = 90;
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
    sortEarly,
    waits,
    after,
    place,
    whenSet,
    wanted,
    step,
    missing,
    run,
    pending: () => S.tasks.length + (S.going ? 1 : 0),
    /** Are there shapes still to be worked out? (Then `missing` and `wanted` do not know all yet.) */
    unlaid: () => S.rest > 0,
    /** The hero has moved: what is near is near him now. */
    look: (x, z) => (S.focus = { x, z }),
    /** `fn(mesh, part)` is called for every mesh that joins the town after the build (part = what it replaced). */
    onAdded: (fn) => (S.added = fn),
  };
})((window.KQ = window.KQ || {}));
