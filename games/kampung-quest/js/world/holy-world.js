/* ============================================================================
 * FILE: holy-world.js
 * PURPOSE: Builds the Haramain world (KQ.Holy.buildSteps): the same contract object as the
 *          kampung's KQ.World.build (pois, colliders, walkGraph, interactables, update,
 *          setQuality, setShadowTarget, heightAt, ...) for Makkah and Madinah together. The
 *          sky, sun, shadows and night glow are the kampung's own modules (sky.js, lighting.js),
 *          so the time of day behaves the same. KQ.World.build hands over to this when
 *          KQ.region === "haramain".
 * BUSINESS CONTEXT: AC-H1 (loads with no console errors; scenery), perf budget (merged batches,
 *   instancing, a handful of lights).
 * DEPENDENCIES: holy-*.js, world.js (makeKit, makeHeightAt), world-runtime.js (HINTS), lighting.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const Holy = (KQ.Holy = KQ.Holy || {});
  /** Heavy static batches are split into ground cells so culling works (see Batch.build). */
  const CHUNK = { cell: 72, minTris: 7000 };
  const HALL = { x0: 565, x1: 635, z0: -30, z1: 30 };

  /** Invisible edge walls just outside a city's play rectangle. */
  function edges(list, b) {
    list.push(
      { minX: b.x0 - 3, maxX: b.x1 + 3, minZ: b.z0 - 3, maxZ: b.z0, kind: "edge" },
      { minX: b.x0 - 3, maxX: b.x1 + 3, minZ: b.z1, maxZ: b.z1 + 3, kind: "edge" },
      { minX: b.x0 - 3, maxX: b.x0, minZ: b.z0, maxZ: b.z1, kind: "edge" },
      { minX: b.x1, maxX: b.x1 + 3, minZ: b.z0, maxZ: b.z1, kind: "edge" },
    );
  }

  /** Additive halos around every lamp head (one Points draw call, faded in at night). */
  function halos(ctx) {
    if (!P.Patterns3 || !ctx.lamps.length) return null;
    const pos = [];
    ctx.lamps.forEach((l) => pos.push(l.x, l.y + 0.15, l.z));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: P.Patterns3.halo(),
      size: 2.4,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    P.Lighting.paintedLight(mat);
    const pts = new THREE.Points(g, mat);
    pts.name = "holyHalos";
    pts.renderOrder = 3;
    return pts;
  }

  /** Make every static mesh matrix-frozen (they never move). */
  function freeze(group) {
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (o.isMesh && o !== group) o.matrixAutoUpdate = false;
    });
    group.matrixAutoUpdate = false; // else three works out every child's place again, each frame
  }

  /** Pigeons, lamp halos and the invisible edge walls (added after the static batch is built). */
  function extras(group, ctx, mats) {
    const pigeons = P.HolyPigeons.build(group, mats);
    P.HolyWater.build(group); // fountains, the oasis pond and the Zamzam streams: 3 draw calls
    ctx.cooking = P.Cook.finish(group, mats, ctx); // the kitchens' fire, smoke and turning spits
    ctx.plays.forEach((play) => P.Playground.movers(group, null, play)); // the swings, wheels and riders: 1 draw call each
    const hl = halos(ctx);
    if (hl) group.add(hl);
    edges(ctx.colliders, P.HolyMadinah.BOUNDS);
    edges(ctx.colliders, P.HolyTaif.BOUNDS);
    P.HolyHajj.edgeWalls().forEach((w) => ctx.colliders.push(w)); // Makkah's L, no wall at the old east edge
    return { pigeons, hl };
  }

  /** The scenery steps, in order, with a pause after each; each is named so the debug hook can list what exists. */
  function* steps(c, out) {
    const list = [
      ["haram", () => void P.HolyHaram.build(c)],
      ["makkah", () => P.HolyMakkah.build(c)],
      ["nabawi", () => void P.HolyNabawi.build(c)],
      ["nabawiInside", () => void P.HolyNabawiInside.build(c)],
      ["madinah", () => P.HolyMadinah.build(c)],
      ["taif", () => void (out.taif = P.HolyTaif.build(c))],
      ["cable", () => void P.HolyCable.build(c)],
    ];
    const done = [];
    for (const [name, build] of list) {
      const parts = build(); // the two cities pause between their quarters
      const made = parts && (yield* parts);
      if (name === "makkah") Object.assign(out, made);
      if (name === "madinah") out.mad = made;
      done.push(name);
      yield;
    }
    return done;
  }

  /** Is a dust patch clear of the paved Hijaz quarter? (Its streets are swept.) */
  function offTown(p) {
    const t = P.HIJAZ.areas[0];
    return p.z + p.rz < t.z0 + 8 || p.x + p.rx < t.x0 || p.x - p.rx > t.x1;
  }

  /** Palms, mountains, desert dressing and dust as instanced / merged meshes (both cities). */
  function instanced(group, mats, out, colliders) {
    const palms = out.palms.concat(out.mad.palms);
    P.HolyPalms.build(group, palms, colliders);
    // Madinah's west hill ring would sit on Makkah's east ground (x ~ 300): the hills between the cities are Makkah's.
    const madHills = out.mad.hills.filter((h) => h.x > 470);
    const areas = P.HolyHajj.AREAS.concat(P.HolyMadinah.BOUNDS, P.HolyTaif.BOUNDS);
    const hills = out.hills.concat(madHills, out.taif.hills);
    P.HolyRocks.mountains(group, mats, hills, { colliders, areas });
    P.Stream.whenSet("madinah", group, () => P.HolyMina.tentMesh(group, mats, out.tents));
    P.HolyArafah.pebbleMesh(group, mats, out.pebbles);
    const ctx = { colliders };
    const mk = P.HolyMakkah.BOUNDS;
    const md = P.HolyMadinah.BOUNDS;
    out.desert = [
      P.HolyDesert.dress(ctx, group, mats, out.free, mk, 501),
      P.HolyDesert.dress(ctx, group, mats, out.mad.free, md, 601),
    ];
    P.HolyGround.dust(
      group,
      mats.dust,
      P.HolyGround.patches(mk, 71, 200)
        .filter(offTown)
        .concat(P.HolyGround.patches(md, 72, 70)),
    );
    out.herd = P.CamelHerd.create(group, colliders);
  }

  /** Three warm point lights, moved to wherever the hero is (see LIT): the count never changes, so nothing recompiles. */
  function interiorLights(group) {
    const lights = [0, 1, 2].map((i) => {
      const l = new THREE.PointLight(0xffe2b8, 0, 24, 1.6);
      l.name = "holyHall" + i;
      group.add(l);
      return l;
    });
    return lights;
  }

  /**
   * Where the three lights stand. box = [x0, z0, x1, z1]; k = strength; `day` true = lit all day (a hall), else floodlights
   * that come on at night; at = three places, or offsets from the hero when `follow` is set.
   */
  const LIT = [
    {
      box: [HALL.x0, HALL.z0, HALL.x1, HALL.z1],
      day: true,
      follow: true,
      k: 1.3,
      range: 24,
      at: [[0, 6.4, 0], [9, 6.4, -7], [-9, 6.4, 7]], // prettier-ignore
    },
    { box: [-60, -57, 60, 57], k: 2.6, range: 95, at: [[4, 30, -34], [-34, 30, 22], [30, 30, 24]] }, // prettier-ignore
    { box: [-60, -118, 60, -57], k: 0.6, range: 70, at: [[-24, 16, -90], [24, 16, -90], [0, 18, -76]] }, // prettier-ignore
    { box: [23, 199, 58, 213], day: true, follow: true, k: 1.0, range: 20, at: [[0, 4.4, 0], [8, 4.4, 2], [-8, 4.4, -2]] }, // prettier-ignore
    { box: [-23, 181, 23, 232], k: 1.7, range: 46, at: [[-9, 9, 199], [9, 9, 213], [0, 12, 188]] }, // prettier-ignore
    { box: [-100, 184, -76, 200], day: true, k: 1.0, range: 20, at: [[-96, 3.1, 191], [-88, 3.1, 191], [-80, 3.1, 191]] }, // prettier-ignore
    { box: [44, 238, 116, 276], k: 1.5, range: 40, follow: true, at: [[0, 8, 0], [12, 8, 3], [-12, 8, -3]] }, // prettier-ignore
    { box: [646, -208, 694, -170], k: 1.5, range: 40, follow: true, at: [[0, 8, 0], [12, 8, 3], [-12, 8, -3]] }, // prettier-ignore
    { box: [545, -100, 655, -30], k: 1.7, range: 60, at: [[572, 8, -63], [600, 8, -56], [628, 8, -63]] }, // prettier-ignore
    { box: [1151, -69, 1177, -47], day: true, k: 1.0, range: 20, at: [[1155, 4, -58], [1173, 4, -58], [1164, 4, -64]] }, // prettier-ignore
    { box: [1064, -40, 1100, -10], day: true, k: 0.7, range: 18, at: [[1070, 3.4, -30], [1082, 3.4, -30], [1092, 3.4, -30]] }, // prettier-ignore
    { box: [1140, 8, 1186, 50], k: 1.6, range: 36, at: [[1170, 6, 20], [1170, 6, 36], [1150, 6, 27]] }, // prettier-ignore
    { box: [1060, 8, 1124, 46], k: 1.4, range: 30, follow: true, at: [[0, 5, 0], [9, 5, 2], [-9, 5, -2]] }, // prettier-ignore
    { box: [58, 184, 102, 236], k: 1.5, range: 34, at: [[67, 5, 199], [67, 5, 213], [84, 9, 193]] }, // prettier-ignore
    // the lamps of the Hijaz quarter's lanes, wherever no zone above covers them
    { box: [-122, 135, 125, 250], k: 0.9, range: 26, follow: true, at: [[0, 5, 0], [9, 5, 2], [-9, 5, -2]] }, // prettier-ignore
  ];

  /** The light zone at (x, z), if any. */
  function litAt(x, z) {
    return LIT.find((o) => x > o.box[0] && z > o.box[1] && x < o.box[2] && z < o.box[3]);
  }

  /** Move the three lights to the hero's zone (halls all day, courts after dark), fading in and out. */
  function followHall(s, v) {
    const o = litAt(v.x, v.z);
    const k = o ? o.k * (o.day ? 1 : s.rig.night) : 0;
    s.hall.forEach((l, i) => {
      if (o) {
        const p = o.at[i];
        l.position.set(p[0] + (o.follow ? v.x : 0), p[1], p[2] + (o.follow ? v.z : 0));
        l.distance = o.range;
        l.color.setHex(o.day ? 0xffe2b8 : 0xfff0dc); // lamps indoors, floodlights outside
      }
      l.intensity += (k - l.intensity) * 0.25;
    });
  }

  /** Switch the active city: POI table and interactables are swapped in place (identity kept). */
  function setCity(s, city) {
    if (s.city === city) return false;
    s.city = city;
    if (P.RAIL[city]) s.rail.park(city); // Ta'if has no station
    s.cable.park(city);
    Object.keys(s.pois).forEach((k) => delete s.pois[k]);
    Object.assign(s.pois, s.nav.pois[city]);
    s.interactables.length = 0;
    s.nav.interactables[city].forEach((it) => s.interactables.push(it));
    const G = KQ.Game;
    if (G && G.S && G.S.crowd) G.S.crowd.dests = null;
    return true;
  }

  /** Per-frame update: time of day, halos and glow. */
  function applyTime(s, minute) {
    P.Lighting.apply(s.rig, minute);
    P.Lighting.maybeBakeEnv(s.rig, minute, false);
    if (s.indoor) P.Lighting.indoor(s.rig);
    const n = s.rig.night;
    if (s.halos) s.halos.material.opacity = 0.85 * n;
  }

  /** Apply a quality tier (shadow map size / span); the light count never changes. */
  function setQuality(s, tier) {
    const hints = KQ.World.HINTS;
    s.tier = hints[tier] ? tier : "med";
    s.rig.tier = s.tier;
    P.Lighting.applyShadowTier(s.rig.sun, s.tier);
    P.Lighting.placeSun(s.rig);
    P.Lighting.maybeBakeEnv(s.rig, s.minute, false);
    P.CamelHerd.setTier(s.herd, s.tier);
    return hints[s.tier];
  }

  /** Sunrise and sunset overrides, as the kampung world offers; and, for tests, what burns in the kitchens. */
  function sunApi(s) {
    return {
      setSunTimes(rise, set) {
        const r = P.Sky.setSunTimes(rise, set);
        applyTime(s, s.minute);
        P.Lighting.maybeBakeEnv(s.rig, s.minute, true);
        return r;
      },
      sunTimes: () => ({ rise: P.Sky.sun.rise, set: P.Sky.sun.set }),
      cooking: () => s.cooking.debug(),
    };
  }

  /** The lights the game's tier code toggles (sun, sky, street lamps, the hall light). */
  function lightsOf(s) {
    const street = s.lamps.map((p) => ({ pos: p }));
    return { sun: s.rig.sun, hemi: s.rig.hemi, street, hall: s.hall[0], roaming: [] };
  }

  /** The home-related members: the floors, the hero's flat (Makkah only), the indoor light switch; and the playgrounds. */
  function homeApi(api, s) {
    api.floors = s.floors;
    api.plays = s.plays;
    Object.defineProperty(api, "home", {
      get: () => (s.city === "makkah" ? s.home : null),
      enumerable: true,
    });
    api.setIndoor = function (on) {
      s.indoor = Boolean(on);
      applyTime(s, s.minute);
    };
    api.setLamps = function (on) {
      s.rig.lampsOff = !on;
      applyTime(s, s.minute);
    };
    return api;
  }

  /** Everything that moves by itself: pigeons, fountains, camels, and the kitchens' fire and smoke. */
  function move(s, dt) {
    s.pigeons.update(dt, s.hero);
    P.HolyWater.update(dt, s.rig.night);
    P.CamelHerd.update(s.herd, dt, s.hero);
    s.cooking.update(dt, s);
  }

  /** The contract object the game uses (same shape as KQ.World.build's result). */
  function runtime(s) {
    const api = {
      region: "haramain",
      group: s.group,
      pois: s.pois,
      colliders: s.colliders,
      walkGraph: s.nav.graph,
      interactables: s.interactables,
      lights: lightsOf(s),
      heightAt: s.heightAt,
      qualityHints: (tier) => KQ.World.HINTS[tier || s.tier],
      update(dt, clock) {
        applyTime(
          s,
          (s.minute = clock && typeof clock.minute === "number" ? clock.minute : s.minute),
        );
        move(s, dt || 0);
      },
      setQuality: (tier) => setQuality(s, tier),
      setShadowTarget(v) {
        s.rig.target.set(v.x, 0, v.z);
        P.Lighting.placeSun(s.rig);
        s.hero = { x: v.x, z: v.z };
        P.Env.updateNear(s.near, v.x, v.z, s.tier);
        setCity(s, Holy.cityOf(v.x));
        followHall(s, v);
      },
      night: () => s.rig.night,
      city: () => s.city,
      setCity: (c) => setCity(s, c),
      sites: s.sites,
      rail: s.rail,
      pigeons: s.pigeons.count,
      camels: () => P.CamelHerd.describe(s.herd),
    };
    return Object.assign(homeApi(api, s), sunApi(s), extrasApi(s));
  }

  /** poisOf: any city's POI table (the full map shows them all); burstPigeons: the flock event; the cable car. */
  function extrasApi(s) {
    return {
      cable: s.cable,
      poisOf: (c) => s.nav.pois[c],
      burstPigeons: (x, z, r) => s.pigeons.burst(x, z, r),
    };
  }

  /** Hang the hero's home on the walk graph and the POI / action tables of Makkah (Go here, the lift prompt). */
  function wireHome(nav, street) {
    const st = street.stand;
    const g = nav.graph;
    let near = 0;
    let best = Infinity;
    g.nodes.forEach(function (n, i) {
      const d = (n.x - st.x) * (n.x - st.x) + (n.z - st.z) * (n.z - st.z);
      if (d < best) {
        best = d;
        near = i;
      }
    });
    const id = g.nodes.length;
    g.nodes.push({ id, x: st.x, z: st.z });
    g.edges.push([near, id]);
    const pos = new THREE.Vector3(st.x, 0, st.z);
    nav.pois.makkah.home = { pos, facing: st.heading, radius: 2.5, node: id };
    nav.interactables.makkah.push({
      id: "home_door",
      poi: "home",
      pos: pos.clone(),
      label: "Take the lift home",
    });
  }

  /** The stables' places (camel_yard, horse_stable, camel_oasis) and the souq places. */
  function addExtraPois(nav) {
    if (P.Stables) P.Stables.makkah.addPois(nav.pois.makkah, nav.graph);
    addSouqPois(nav);
    P.ShopRoom.tills("haramain", (id, x, z, label) => {
      const taif = Holy.cityOf(x) === "taif";
      nav.interactables[taif ? "taif" : "makkah"].push({
        id,
        poi: taif ? "taif_souq" : "souq_hijaz",
        pos: new THREE.Vector3(x, 0, z),
        label,
      });
    });
  }

  /** A place of interest at each city's dates kiosk (missions: "buy dates at the souq"), at its door. */
  function addSouqPois(nav) {
    ["makkah", "madinah"].forEach(function (city) {
      const st = KQ.Stores && KQ.Stores.get("souq_" + city + "_dates");
      if (!st) return;
      const cx = (st.rect.x0 + st.rect.x1) / 2;
      const cz = (st.rect.z0 + st.rect.z1) / 2;
      let near = 0;
      let best = Infinity;
      nav.graph.nodes.forEach(function (n, i) {
        const d = (n.x - st.door.x) * (n.x - st.door.x) + (n.z - st.door.z) * (n.z - st.door.z);
        if (d < best) {
          best = d;
          near = i;
        }
      });
      nav.pois[city]["souq_" + city + "_dates"] = {
        pos: new THREE.Vector3(st.door.x, 0, st.door.z),
        facing: Math.atan2(cx - st.door.x, cz - st.door.z),
        radius: 2.5,
        node: near,
      };
    });
  }

  /** The hero's flat in Makkah (js/world/home.js): the lobby lift at Al-Noor Residence, the set built on first visit. */
  function makeHome(scene, kit, nav) {
    const spec = Object.assign({}, P.HolyMakkah.HOME, {
      sign: { text: "AL-NOOR", sub: "Residence", edge: "#b8902f" },
    });
    const street = P.HomeStreet.create(scene, spec);
    wireHome(nav, street);
    return P.Home.create({
      kind: "makkah",
      mats: kit.mats,
      scene,
      origin: { x: -90, z: -470 }, // off the map, north of the hills
      topFloor: 6,
      street,
    });
  }

  /** The internal state object the runtime closes over. */
  function makeState(o) {
    return {
      scene: o.scene,
      group: o.group,
      rig: o.rig,
      nav: o.nav,
      sites: o.sites,
      halos: o.hl,
      pigeons: o.pigeons,
      herd: o.herd,
      rail: o.rail,
      cable: o.cable,
      hero: null,
      minute: 420,
      tier: o.opts.quality || "high",
      colliders: o.ctx.colliders,
      lamps: o.ctx.lamps,
      pois: {},
      interactables: [],
      floors: o.B.floors,
      home: o.home,
      heightAt: KQ.World.parts.makeHeightAt(o.B.floors),
      hall: interiorLights(o.group),
      near: P.Env.nearSet(o.group),
      plays: o.ctx.plays,
      cooking: o.ctx.cooking,
    };
  }

  /** The sky / sun / shadow rig with the night-glow materials (including the hotel windows and clock). */
  function makeRig(scene, opts, mats) {
    P.Sky.fromPrayerTimes();
    // The marble and plaster are bright white: a lower exposure keeps them from washing out in the
    // sun (0.78 with the warm-cream marble tint of AC-P20; measured: no clipped white).
    if (opts.renderer) opts.renderer.toneMappingExposure = 0.78;
    const rig = P.Lighting.create(scene, opts.renderer, opts.quality || "high");
    const table = P.HolyKit.glowTable();
    rig.glow = Object.keys(table)
      .filter((k) => mats[k])
      .map((k) => ({ mat: mats[k], base: table[k] }));
    return rig;
  }

  /** The shared material kit plus this world's own materials and the picture sheet of the modelled parts. */
  function holyKit(opts) {
    const kit = KQ.World.parts.makeKit(opts);
    P.HolyKit.extendMats(kit.mats);
    // Gold leaf rather than polished brass: a full metal mirrors the blue sky and turns olive out here.
    [kit.mats.gold, kit.mats.dome].forEach((m) => {
      m.metalness = 0.3;
      m.roughness = 0.42;
      m.envMapIntensity = 0.6;
    });
    P.EnvArt.create(kit.mats); // kiswah belt, friezes, lattices, signs
    return kit;
  }

  /** The train is its own group, because it moves; it is the last model built, so the decoded shapes can go. */
  function addTrain(scene, kit) {
    const rail = P.HolyRail.build(kit);
    const cable = P.HolyCable.cabin(kit);
    if (!P.Stream.pending()) P.Env.release();
    scene.add(rail.group, cable.group);
    return { rail, cable };
  }

  /** The ground, the buildings and the furniture of both cities, as merged meshes in one group. */
  function* holyScenery(opts) {
    const kit = holyKit(opts);
    const B = new P.Batch(Object.assign({}, P.Materials.UV_SCALES, P.HolyKit.UV), CHUNK);
    B.floors = [];
    B.rest = [];
    const group = new THREE.Group();
    group.name = "holyWorld";
    const ctx = { B, colliders: [], plays: [], lamps: [], mats: kit.mats, atlas: kit.atlas };
    const out = {};
    yield;
    const sites = yield* steps(ctx, out);
    instanced(group, kit.mats, out, ctx.colliders);
    yield P.Stream.sets(["play"]); // the garden's swings (`extras`)
    yield P.Stream.nearSets(B);
    B.build(kit.mats, group, true);
    yield;
    return { kit, B, group, ctx, out, sites };
  }

  /**
   * Build the Haramain world, in steps (KQ.World.build runs them; far meshes are left to P.Stream).
   * @param scene the THREE scene; opts { quality, renderer, assetBase } like KQ.World.build.
   * @returns the world object (update, heightAt, pois, colliders, walkGraph, ...).
   */
  function* buildSteps(scene, opts) {
    const c = yield* holyScenery(opts);
    const { kit, B, group, ctx, out, sites } = c;
    const { pigeons, hl } = extras(group, ctx, kit.mats);
    freeze(group);
    scene.add(group);
    const rig = makeRig(scene, opts, kit.mats);
    const nav = P.HolyNav.build();
    addExtraPois(nav);
    const s = makeState({
      scene,
      group,
      rig,
      nav,
      sites,
      ctx,
      B,
      opts,
      hl,
      pigeons,
      ...addTrain(scene, kit), // the train and the cable car's cabin
      herd: out.herd,
      home: makeHome(scene, kit, nav),
    });
    KQ.World.helpers.letGrow(s);
    yield;
    setCity(s, "makkah");
    const api = runtime(s);
    applyTime(s, s.minute);
    setQuality(s, s.tier);
    Holy.world = api;
    return api;
  }

  /** The title-screen camera at orbit angle `a`: circling the Kaaba at mid-morning. */
  function titleCamera(a) {
    return {
      pos: [Math.sin(a) * 40, 11, Math.cos(a) * 40],
      look: [0, 5, 0],
      target: { x: 0, z: 0 },
      minute: 640,
    };
  }

  Holy.buildSteps = buildSteps;
  Holy.titleCamera = titleCamera;
})((window.KQ = window.KQ || {}));
