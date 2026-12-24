/* Kampung Quest — KQ.World.build: assembles the neighbourhood (see the other js/world files),
   wires up lighting and returns the contract object:
   { pois, colliders, walkGraph, interactables, lights, update(dt, clock), setQuality(tier),
     setShadowTarget(v), heightAt(x, z), group, qualityHints(tier), dispose() }.
   Script order (js/data/prayer-times.js first, so the sun follows Syuruk / Maghrib): geo,
   textures, canvas, sg-signs, patterns, patterns2, patterns3, materials, layout, sky, lighting,
   roads, hdb, hdb-deck, hawker, hawker-dress, mosque, mosque-shell, mosque-yard, mosque-inside,
   ornament, shops, services, foliage, trees, props, town, estate, detail, clutter, life, nav,
   grunge, aofield, surface, world, world-runtime, world-build. The realism-pass files
   (patterns3, ornament, foliage, life, grunge, aofield, surface) and the Singapore-estate
   dressing (sg-signs, hdb-deck, hawker-dress, estate) are optional: without them the world
   builds the earlier look. */
(function (KQ) {
  "use strict";
  const P = KQ.WorldParts;

  /** Textures, atlases and the material catalogue. */
  function makeKit(opts) {
    P.Tex.base = opts.assetBase || KQ.ASSET_BASE || "assets/";
    if (opts.renderer) P.Tex.setAnisotropy(opts.renderer.capabilities.getMaxAnisotropy());
    const atlas = new P.Canvas.Atlas(2048);
    const atlas2 = new P.Canvas.Atlas(2048, 1024); // the town centre's signs (centre-kit.js)
    const pat = {
      windows: P.Patterns.windows(),
      railing: P.Patterns.railing(),
      carpet: P.Patterns3 ? P.Patterns3.carpet() : P.Patterns.carpet(),
      leaves: P.Patterns.leaves(),
      tilework: P.Patterns.tilework(),
      books: P.Patterns.books(),
      wallTiles: P.Patterns.wallTiles(),
    };
    if (P.Patterns3) {
      pat.lattice = P.Patterns3.lattice();
      pat.frieze = P.Patterns3.frieze();
      pat.far = P.Patterns3.farFacade();
    }
    const mats = P.Materials.create(pat, atlas, atlas2);
    if (KQ.region !== "haramain") Object.assign(mats, P.FacadeArt.materials("kampung"));
    P.EnvArt.create(mats); // the modelled environment's pictures (env-art*.js)
    return { atlas, atlas2, pat, mats };
  }

  /** The furnished interiors of the three shops (store fit-out), when the fit module is loaded. */
  function fitShops(B, L, S, ctx) {
    if (!P.StoreFit) return;
    P.StoreFit.minimart(B, L.shopUnits[0], S, ctx);
    P.StoreFit.barber(B, L.shopUnits[1], S, ctx);
    P.StoreFit.klinik(B, L.shopUnits[2], S, ctx);
  }

  /** The estate between the buildings: playground, linkways, bus stop, park, gardens. Returns the recycling bins. */
  function outdoors(B, ctx) {
    const { L } = ctx;
    P.Props.playground(B, L.playground);
    ctx.play = P.Playground.build(B, ctx, "kampung"); // the elephant slide, swings and the rest (PLAY-033)
    L.linkways.forEach((lw) => P.Props.linkway(B, lw, ctx));
    P.Props.busStop(B, L.busStop, ctx);
    const bins = P.Props.recycling(B, L.recycling, ctx);
    P.Town.plazas(B);
    P.Town.carpark(B, L.carpark);
    P.Town.park(B, L.park, ctx);
    if (P.Estate) P.Estate.build(B, ctx); // fitness corner, monsoon drain, bicycle rack
    if (P.Stables) P.Stables.kampung.build(B, ctx); // the pony ride (AC-P6)
    P.KampungCorner.build(B, ctx); // the stilt house, the lotus pond, flower beds (PLAY-033)
    P.Town.treeBeds(B);
    return bins;
  }

  /** Build all scenery into the batch / group. Returns per-area results. */
  function buildAreas(B, group, kit, ctx) {
    const L = ctx.L;
    P.Roads.build(B, ctx);
    const blocks = L.blocks.map((b) => P.HDB.block(B, b, ctx));
    const hawker = P.Hawker.build(B, ctx);
    group.add(hawker.fans.mesh);
    const mosque = P.MosqueInside.build(B, group, kit.mats, ctx);
    const S = L.shops;
    P.Shops.row(B, S, ctx);
    P.Shops.fronts(B, S, ctx);
    const mart = P.Shops.minimart(B, L.shopUnits[0], S, ctx);
    const barber = P.Services.barber(B, L.shopUnits[1], S, ctx, group);
    const clinic = P.Services.clinic(B, L.shopUnits[2], S, ctx);
    fitShops(B, L, S, ctx);
    const library = P.Services.library(B, L.library, ctx);
    const tailor = P.Tailor.build(B, ctx, L.tailor, {
      title: "BUTIK",
      sub: "Baju & kain · Clothes",
    });
    const bins = outdoors(B, ctx);
    const centre = P.Centre.build(B, ctx, kit);
    P.Detail.roadWear(B, L);
    ctx.potSpots = [];
    P.Clutter.pots(B, ctx.colliders, ctx.potSpots);
    P.Clutter.bollards(B, ctx.colliders);
    P.Clutter.hedges(B, ctx.colliders);
    const { play } = ctx;
    return { blocks, hawker, mosque, mart, barber, clinic, library, bins, tailor, centre, play };
  }

  /** Instanced vegetation and furniture (the cars and bikes are drivable vehicles: game/vehicles.js). */
  function buildInstanced(group, kit, ctx) {
    const trees = P.Trees.build(group, kit.mats, P.Town.treeList(), ctx.colliders);
    const potPlants = ctx.potSpots.map((p) => ({ x: p.x, z: p.z, y: 1.0, s: 0.75 }));
    const shrubs = P.Trees.shrubs(group, kit.mats, potPlants.concat(P.Town.shrubSpots()));
    ctx.vehicleColliders = P.Town.shrubBoxes(); // solid to wheels only (the rows are decoration for walkers)
    P.Playground.movers(group, null, ctx.play);
    ctx.hens = P.KampungCorner.hens(group);
    P.Detail.skyline(group, kit.mats);
    P.Trees.tables(group, kit.mats, ctx.tables, ctx.colliders);
    if (P.Life) {
      P.Life.tableTops(group, kit.mats, ctx.tables);
      P.Life.pigeons(group, kit.mats, ctx.L);
    }
    return { trees, shrubs };
  }

  /** Interactables from the area results (ids are stable; see the report). */
  function interactables(a) {
    const list = [];
    const add = (id, poi, x, z, label) =>
      list.push({ id, poi, pos: new THREE.Vector3(x, 0, z), label });
    Object.keys(a.hawker.spots).forEach((id) => {
      const s = a.hawker.spots[id];
      add("counter_" + id.replace("stall_", ""), id, s.x, s.counterZ + 0.4, "Order food");
    });
    const water = (id, t) => {
      add(id, "mosque_wudu", t.x, t.z, "Take wudu");
      list[list.length - 1].water = { side: t.side, heading: t.heading, spout: t.spout };
    };
    a.mosque.taps.forEach((t, i) => water("wudu_tap_" + (i + 1), t));
    a.mosque.womenTaps.forEach((t, i) => water("wudu_tap_w" + (i + 1), t));
    const m = a.mosque.hallSpot;
    add("prayer_spot", "mosque_hall", m.x, m.z, "Pray");
    add("prayer_spot_women", "mosque_hall", -38, -22.5, "Pray");
    add("minimart_till", "minimart", a.mart.till.x, a.mart.till.z - 0.4, "Pay at the till");
    add("barber_chair", "barber", a.barber.chair.x, a.barber.chair.z - 0.7, "Sit for a haircut");
    add("clinic_desk", "clinic", a.clinic.desk.x, a.clinic.desk.z - 0.5, "Clinic check-up");
    add("library_desk", "library", a.library.desk.x, a.library.desk.z - 0.5, "Borrow a story");
    add("wardrobe_stall", "tailor", a.tailor.stand.x, a.tailor.stand.z, "Change clothes");
    const st = a.home.street.stand; // the lobby lift of the hero's block
    add("home_door", "home", st.x, st.z, "Take the lift home");
    list[list.length - 1].range = 1.2; // the lift prompt only when the hero is at the doors (the new-game spot is 1.4 m away)
    add("recycling_bins", "recycling", a.bins.x, a.bins.z - 0.5, "Recycle");
    const { use, poi } = a.play;
    Object.keys(use).forEach((id) => add("play_" + id, poi, use[id].x, use[id].z, "Play"));
    const { YARD } = P.KampungCorner;
    add("hens_feed", "kampung_house", YARD.x, YARD.z, "Feed the hens");
    add("pond_fish", "lotus_pond", 54.6, 25.2, "Feed the fish");
    add("bus_stop_bench", "bus_stop", 20, 7.4, "Sit and wait");
    return list.concat(a.centre.list);
  }

  /** The hero's home (js/world/home.js): its lobby lift is block A's carved lift, its set is built on first visit. */
  function makeHome(scene, kit, areas) {
    const h = areas.blocks[0].lift.home;
    const street = P.HomeStreet.create(scene, kit.mats, {
      x: h.x,
      fz: h.fz,
      s: h.s,
      w: 1.4,
      h: 2.15,
      depth: h.depth,
    });
    return P.Home.create({
      kind: "hdb",
      mats: kit.mats,
      scene,
      origin: { x: 0, z: 140 },
      topFloor: 7,
      street,
    });
  }

  /** Highest registered floor under (x, z); 0 (grass) when none. */
  function makeHeightAt(floors) {
    return function heightAt(x, z) {
      let y = 0;
      for (let i = 0; i < floors.length; i++) {
        const f = floors[i];
        if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ && f.y > y) y = f.y;
      }
      return y;
    };
  }

  KQ.World = KQ.World || {};
  KQ.World.parts = { makeKit, buildAreas, buildInstanced, interactables, makeHeightAt, makeHome };
})((window.KQ = window.KQ || {}));
