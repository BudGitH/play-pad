/* Kampung Quest — KQ.World.build(scene, { quality, renderer, assetBase }) and the runtime
   (time-of-day update, quality tiers, shadow target, animated fans / barber pole, lamp pools
   and the few real point lights). Loaded last. */
(function (KQ) {
  "use strict";
  const P = KQ.WorldParts;
  const W = KQ.World;

  /** Soft additive light pools under the street lamps (one instanced draw call). */
  function lampPools(spots, heightAt) {
    const c = P.Canvas.canvas(128, 128);
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,214,150,1)");
    g.addColorStop(0.5, "rgba(255,190,120,0.35)");
    g.addColorStop(1, "rgba(255,180,110,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const mat = new THREE.MeshBasicMaterial({
      map: P.Canvas.tex(c, true),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    P.Lighting.paintedLight(mat);
    const geo = new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2);
    const list = spots.map((p) => ({
      x: p.x,
      y: heightAt(p.x, p.z) + 0.03,
      z: p.z,
      sx: p.s,
      sy: 1,
      sz: p.s,
    }));
    const im = P.instanced(geo, mat, list, { cast: false, receive: false });
    im.name = "lampPools";
    im.renderOrder = 2;
    return im;
  }

  /** The handful of real lights besides sun + hemi (no shadows). */
  function pointLights(group, mosque, L) {
    const hall = new THREE.PointLight(0xffe2b8, 1.0, 24, 1.6);
    hall.position.copy(mosque.lightPos);
    const hawker = new THREE.PointLight(0xf4f6ff, 0, 30, 1.4);
    hawker.position.set(
      (L.hawker.x0 + L.hawker.x1) / 2,
      L.hawker.h - 0.6,
      (L.hawker.z0 + L.hawker.z1) / 2,
    );
    const w = L.mosque.wudu;
    const wudu = new THREE.PointLight(0xf2f6ff, 0, 11, 1.6);
    wudu.position.set((w.x0 + w.x1) / 2, 2.7, (w.z0 + w.z1) / 2 + 0.6);
    group.add(hall, hawker, wudu);
    return { hall, hawker, wudu };
  }

  /** Additive glow halos around every lamp head (one Points draw call, faded in at night). */
  function lampHalos(ctx) {
    if (!P.Patterns3) return null;
    const pts = ctx.lamps.map((p) => [p.x, p.y - 0.05, p.z, 2.2]);
    ctx.pools.forEach((p) => pts.push([p.x, (p.y || 3) + 0.1, p.z, p.warm ? 1.3 : 1.0]));
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        pts.flatMap((p) => p.slice(0, 3)),
        3,
      ),
    );
    const mat = new THREE.PointsMaterial({
      map: P.Patterns3.halo(),
      size: 1.6,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    P.Lighting.paintedLight(mat);
    const halos = new THREE.Points(g, mat);
    halos.name = "lampHalos";
    halos.renderOrder = 3;
    return halos;
  }

  /** How far the low wall round the map (edge.js) stands inside the bounds, in metres. */
  const WALL_IN = 1;

  /** Invisible map-edge walls just outside the dressed edge (none inside: the town joins the kampung). */
  function boundary(L, colliders) {
    const b = L.bounds;
    const Z = L.pasir.zone;
    const w = L.road.walk;
    const add = (minX, maxX, minZ, maxZ) =>
      colliders.push({ minX, maxX, minZ, maxZ, kind: "edge" });
    // the kampung and the town: on the inner face of the low wall, so nobody stands in it
    add(b.x0 - 2, b.x1, b.z0 - 2, b.z0 + WALL_IN);
    add(b.x0 - 2, b.x1, b.z1 - WALL_IN, b.z1 + 2);
    add(b.x0 - 2, b.x0 + WALL_IN, b.z0, b.z1);
    // Pasir Ris: its quay north and south of the bridge (from the end of the bridge's rails), its hedges.
    add(b.x1 - 4.2, Z.x0, Z.z0, -w);
    add(b.x1 - 4.2, Z.x0, w, Z.z1);
    add(Z.x0 - 2, Z.x1 + 2, Z.z1 - 0.9, Z.z1 + 2);
    add(Z.x1 - 0.9, Z.x1 + 2, Z.z0, Z.z1);
  }

  /** Merge nav POIs with the contract ids, adding radii for the big areas (and the pony_ride POI, AC-P6). */
  function finishPois(pois, graph) {
    if (P.Stables) P.Stables.kampung.addPois(pois, graph);
    const r = {
      hawker: 9,
      mosque_hall: 8,
      park: 10,
      playground: 7,
      kampung_house: 6,
      lotus_pond: 6,
      block_a: 8,
      block_b: 8,
      block_c: 8,
      library: 5,
      mrt_kampung: 3,
      mrt_town: 3,
      mrt_bay: 3,
      mrt_pasir: 3,
      mall: 6,
      town_library: 5,
      bazaar: 8,
      town_plaza: 10,
      connector: 6,
    };
    Object.keys(r).forEach((id) => pois[id] && (pois[id].radius = r[id]));
    return pois;
  }

  /** Static meshes never move (steam / smoke are sprites, lights are not meshes): skip their per-frame matrix work. */
  function freezeStatics(group) {
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (o.isMesh && o !== group) o.matrixAutoUpdate = false;
    });
    group.matrixAutoUpdate = false; // else three works out every child's place again, each frame
  }

  /** Heavy static batches are split into ground cells so culling works (see Batch.build). */
  const CHUNK = {
    cell: 72,
    minTris: 7000,
    // the shop props (23k triangles in one street): smaller cells, so one view draws only its corner
    fine: { storePlastic: 14 },
  };

  /** Meshes made after Start join the town: the same surface, near-only lists and frozen places as the others. */
  function letGrow(s) {
    P.Stream.onAdded(function (mesh, part) {
      if (P.Surface && s.surface) P.Surface.patch(mesh.material);
      s.near.stale = true;
      if (s.tune) s.tune(mesh);
      if (W.onGrow) W.onGrow(s.group, mesh, part);
    });
  }

  /** The models that must be there before the instanced things (skyline, hens, swings) can be made. */
  const INSTANCED = ["town", "green", "play"];

  /**
   * Build the neighbourhood: batched geometry, lights, sky, nav graph and the runtime handle. With P.Stream on, the
   * meshes far from the hero are left to it. Resolves with the world; `opts.breathe` gives the page a frame in between.
   * @param scene the THREE scene to add the world to.
   * @param opts { quality, renderer } (quality defaults to 'high').
   * @returns the world object (update, heightAt, pois, colliders, walkGraph, ...).
   */
  function build(scene, opts) {
    const o = opts || {};
    const steps = KQ.region === "haramain" ? KQ.Holy.buildSteps : buildSteps;
    return P.Stream.run(steps(scene, o), o.breathe);
  }

  /** What the area builders share: the plan, the lists they add to, and the kit's materials and sign sheets. */
  function contextOf(L, kit) {
    const ctx = { L, colliders: [], lamps: [], pools: [], tables: [], atlas: kit.atlas };
    ctx.mats = kit.mats;
    ctx.atlas2 = kit.atlas2;
    ctx.win = kit.pat.windows;
    ctx.letterUV = kit.atlas.letterboxes();
    return ctx;
  }

  /** The materials that glow at night, with how much. */
  function glowing(mats) {
    const { GLOW } = P.Materials;
    return Object.keys(GLOW)
      .filter((k) => mats[k])
      .map((k) => ({ mat: mats[k], base: GLOW[k] }));
  }

  /** The build of the kampung in steps (see `build`). */
  function* buildSteps(scene, opts) {
    const tier = opts.quality || "high";
    const kit = W.parts.makeKit(opts);
    const L = P.LAYOUT;
    const group = new THREE.Group();
    group.name = "kampungWorld";
    const ctx = contextOf(L, kit);
    const B = new P.Batch(P.Materials.UV_SCALES, CHUNK);
    B.floors = [];
    B.rest = [];
    yield;
    const areas = yield* W.parts.buildAreas(B, group, kit, ctx);
    areas.home = W.parts.makeHome(scene, kit, areas);
    yield P.Stream.sets(INSTANCED);
    const inst = W.parts.buildInstanced(group, kit, ctx);
    kit.atlas.texture.needsUpdate = true;
    kit.atlas2.texture.needsUpdate = true;
    yield P.Stream.nearSets(B);
    B.build(kit.mats, group, true);
    yield;
    finishDetail(group, ctx, W.parts.makeHeightAt(B.floors));
    if (P.AOField && P.Surface) P.Surface.apply(group, () => P.AOField.build(L, ctx.colliders));
    yield;
    freezeStatics(group);
    group.add(areas.centre.train.group, areas.centre.fountain.group, areas.centre.bay.group);
    scene.add(group);
    P.Sky.fromPrayerTimes();
    const rig = P.Lighting.create(scene, opts.renderer, tier);
    rig.glow = glowing(kit.mats);
    const pl = pointLights(group, areas.mosque, L);
    const nav = P.Nav.build(L);
    const surface = Boolean(P.AOField && P.Surface);
    const st = { scene, group, kit, ctx, areas, inst, rig, nav, B, tier, pl, surface };
    letGrow(st);
    yield;
    return W.runtime(st);
  }
  /**
   * A test whether a spot is on (or within 10 cm of) a collider. The colliders are put into squares first: thousands of
   * grass tufts ask, and each needs only the few colliders of its own square.
   */
  function blockedBy(colliders) {
    const SIDE = 8;
    const cell = (v) => Math.floor(v / SIDE);
    const cells = new Map();
    colliders.forEach(function (c) {
      for (let i = cell(c.minX - 0.1); i <= cell(c.maxX + 0.1); i += 1)
        for (let j = cell(c.minZ - 0.1); j <= cell(c.maxZ + 0.1); j += 1) {
          const key = i + "," + j;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(c);
        }
    });
    return (x, z) =>
      (cells.get(cell(x) + "," + cell(z)) || []).some(
        (c) => x > c.minX - 0.1 && x < c.maxX + 0.1 && z > c.minZ - 0.1 && z < c.maxZ + 0.1,
      );
  }

  /** Light pools, contact shadows, the kitchens' fire and smoke, and the map edge (need the final floors/colliders). */
  function finishDetail(group, ctx, heightAt) {
    const spots = ctx.lamps.map((p) => ({ x: p.x, z: p.z, s: 1 })).concat(ctx.pools);
    group.add(lampPools(spots, heightAt));
    const halos = lampHalos(ctx);
    if (halos) group.add(halos);
    P.Detail.contactShadows(group, ctx.colliders, heightAt, []);
    ctx.cooking = P.Cook.finish(group, ctx.mats, ctx);
    if (P.Foliage) {
      const blocked = blockedBy(ctx.colliders);
      const spots = P.Foliage.tuftSpots(P.Town.treeList(), ctx.L);
      P.Foliage.tufts(group, ctx.mats.tuft, spots, heightAt, blocked);
    }
    boundary(ctx.L, ctx.colliders);
  }

  W.build = build;
  W.helpers = { finishPois, lampPools, letGrow };
})((window.KQ = window.KQ || {}));
