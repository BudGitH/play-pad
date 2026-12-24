/* ============================================================================
 * FILE: visit-show.js
 * PURPOSE: The thing the hero makes or tries in a shop, in his or her hands (G.VisitShow): on a wooden tray, hung from a
 *          bar, on the floor, or a mug in each hand; painted in the colours chosen, growing, turning and sparkling
 *          with every tap.
 * BUSINESS CONTEXT: PLAY-033 ("go through the experience"). About five meshes while a visit runs, none otherwise.
 * DEPENDENCIES: env-kit.js `pieces` (js/world/env-data-try.js, loaded when the first visit starts), visit-art.js,
 *   KQ.Figures.Reach (the hands), rig.post (the animator's after-pose hook).
 * HOW TO TEST: tests/kampung-quest-visits.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const S = () => G.S;
  const FILE = "js/world/env-data-try.js";
  /** Things drawn on a canvas: what is drawn, what carries it, its width (m). */
  const FLAT = {
    try_cloth: { art: "batik", on: "try_bar", w: 0.5 },
    try_shawl: { art: "shawl", on: "try_bar", w: 0.5 },
    try_rug: { art: "rug", on: "try_bar", w: 0.46 },
    try_mat: { art: "mat", on: "try_bar", w: 0.42 },
    try_board: { art: "painting", on: "try_frame", w: 0.4 },
    try_paper: { art: "drawing", on: "try_clip", w: 0.31 },
  };
  /** Where a thing is held, in metres before the hero's middle and above the feet, and where the hands go. */
  const HOLD = {
    tray: { y: 0.84, z: 0.35, hand: [0.225, 0.03] },
    hang: { y: 1.02, z: 0.3, hand: [0.2, 0.0] },
    board: { y: 0.86, z: 0.3, hand: [0.215, -0.03] },
    floor: { y: 0, z: 0.42, hand: null },
    hands: { y: 0.78, z: 0.34, hand: null },
    card: { y: 0.62, z: 0.32, hand: [0.078, 0.05] },
    chest: { y: 0.685, z: 0.2, hand: null },
    worn: { y: 0.03, z: 0.012, hand: null, spark: [0.92, 0] },
  };
  /** Things held like a card whose ends are elsewhere: how much higher they are, and where the hands go. */
  const GRIP = { try_thermo: { up: 0.11, hand: [0.098, 0.11] } };
  /** The heart one hears: beats a second, and how much it swells. */
  const BEAT = { rate: 1.25, size: 0.09 };
  /** Extra places on the floor: the wheel to one side, the measuring board under the feet. */
  const PLACE = { try_pump: [-0.33, -0.05], try_measure: [0.08, -0.36] };

  /** The show that is on: the group in the world, the thing's own group, its look, the pulse of the last tap. */
  let on = null;
  let mats = null;
  const v3 = () => new THREE.Vector3();
  const tmp = { l: null, r: null };

  /* ------------------------------------------------------------------------------- materials and models ------------------------------------------------------------------------------- */

  /** One material for each key a model may name. */
  function materials() {
    if (mats) return mats;
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, o));
    mats = {
      dark: std({ roughness: 0.82 }),
      plastic: std({ roughness: 0.32 }),
      gold: std({ roughness: 0.36, metalness: 0.6 }),
      chrome: std({ roughness: 0.14, metalness: 1 }),
      metal: std({ roughness: 0.34, metalness: 0.85 }),
      glass: std({ roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }),
      lamp: std({ roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0 }),
    }; // prettier-ignore
    return mats;
  }

  /** The models' file, once: a classic script tag, which also works from the disk. `done(ok)`. */
  function load(done) {
    if (KQ.EnvData && KQ.EnvData.try) return done(true);
    const tag = document.createElement("script");
    tag.src = FILE;
    tag.onload = () => done(true);
    tag.onerror = () => done(false); // the visit goes on without the little models
    document.head.appendChild(tag);
    return undefined;
  }

  /** "#rrggbb" by slot -> numbers for the packer's palette. */
  const paints = (colours) =>
    Object.fromEntries(Object.entries(colours).map(([k, hex]) => [k, parseInt(hex.slice(1), 16)]));

  /** A model as a group of meshes, one for each material. */
  function model(name, colours) {
    const g = new THREE.Group();
    g.name = name;
    KQ.WorldParts.Env.pieces(name, paints(colours || {})).forEach(({ key, geometry }) => {
      const m = new THREE.Mesh(geometry, materials()[key] || materials().dark);
      m.receiveShadow = key !== "glass";
      m.renderOrder = key === "glass" ? 2 : 0;
      g.add(m);
    });
    return g;
  }

  const exists = (name) => Boolean(KQ.EnvData.try && KQ.EnvData.try.t[name]);

  /** Free a group's geometries, and the picture of a flat thing. */
  function free(g) {
    if (!g) return;
    if (g.parent) g.parent.remove(g);
    g.traverse(function (m) {
      if (m.geometry) m.geometry.dispose();
      if (m.userData.own) m.material.map.dispose(), m.material.dispose();
    });
  }

  /* ------------------------------------------------------------------------------- flat things ------------------------------------------------------------------------------- */

  /** A sheet of cloth in soft folds (or flat, in a frame), its upper edge at y = 0. */
  function sheet(w, h, fold) {
    const g = new THREE.PlaneGeometry(w, h, fold ? 18 : 1, fold ? 10 : 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const y = p.getY(i) - h / 2;
      const k = fold * (0.35 - (0.65 * y) / h);
      p.setXYZ(i, p.getX(i) * (1 - k * 0.6), y, Math.sin((p.getX(i) / w) * 15) * k * 0.22);
    }
    g.computeVertexNormals();
    return g;
  }

  /** A flat thing: its carrier, and the sheet with the picture. */
  function flat(name, look) {
    const f = FLAT[name];
    const art = G.VisitArt.create(f.art);
    const map = new THREE.CanvasTexture(art.canvas);
    map.encoding = THREE.sRGBEncoding;
    map.anisotropy = 4;
    const g = f.on === "try_frame" ? model(f.on, look.colours) : model(f.on);
    const hung = f.on === "try_bar";
    const mesh = new THREE.Mesh(
      sheet(f.w, f.w * art.tall, hung ? 0.11 : 0),
      new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide }),
    );
    mesh.userData.own = true;
    mesh.receiveShadow = true;
    mesh.position.set(0, hung ? 0 : (f.w * art.tall) / 2, hung ? 0.012 : 0.006);
    g.add(mesh);
    g.userData.redraw = function (l) {
      art.draw(l);
      map.needsUpdate = true;
    };
    return g;
  }

  /* ------------------------------------------------------------------------------- what is shown ------------------------------------------------------------------------------- */

  /** The model a look stands for: a brooch by its shape, a painting that only wants a frame, a finished shawl. */
  function nameOf(look) {
    if (look.model === "try_brooch")
      return "try_brooch_" + (look.art.shape ? look.art.shape.id : "star");
    if (look.model === "try_sticker")
      return "try_sticker_" + (look.art.shape ? look.art.shape.id : "star");
    if (look.model === "try_basket")
      return "try_basket_" + Math.min(3, Object.keys(look.colours).length); // as full as one has chosen
    if (look.model === "try_cloth" && look.full) return "try_shawl";
    return look.model;
  }

  /** How a model is held: a frame or a clipboard is gripped by its sides, not hung. */
  function holdOf(look) {
    const f = FLAT[nameOf(look)];
    return f && f.on !== "try_bar" ? "board" : look.hold;
  }

  /** Two mugs and the tea between them. */
  function mugs(look) {
    const g = new THREE.Group();
    const [low, high] = [model("try_mug", look.colours), model("try_mug", look.colours)];
    const hex = look.colours.tea || "#c98a4a";
    const tea = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.006, 1, 8),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25 }),
    );
    tea.visible = false;
    g.add(low, high, tea);
    g.userData.mugs = { low, high, tea };
    return g;
  }

  /** Build the thing of a look: the model, the part that grows or is pushed, and the tray under it. */
  function build(look) {
    const name = nameOf(look);
    const hold = holdOf(look);
    if (hold === "hands") return { name, hold, item: mugs(look) };
    const item = FLAT[name] ? flat(name, look) : model(name, look.colours);
    const part = (tail) => {
      if (!exists(name + tail)) return null;
      const m = model(name + tail, look.colours);
      item.add(m);
      return m;
    };
    const [grow, push] = [part("_grow"), part("_push")];
    if (push) push.userData.y = name === "try_pump" ? 0.42 : 0.07;
    const [x, z] = PLACE[name] && hold === "floor" ? PLACE[name] : [0, 0];
    item.position.set(x, 0, z);
    return { name, hold, item, grow, push, tray: hold === "tray" ? model("try_tray") : null };
  }

  /** What makes a new model necessary: another thing, another hold, other colours. */
  const keyOf = (look) => [nameOf(look), holdOf(look), JSON.stringify(look.colours)].join("|");

  /** Show a look (KQ.Sim.Visit look()); nothing where the shop has nothing to hold yet. */
  function show(look) {
    if (!on || !KQ.EnvData.try) return;
    if (!look.model) return clear();
    const key = keyOf(look);
    if (on.key !== key) {
      const keep = on.thing && on.thing.name === nameOf(look) ? on.turn : 0;
      clear();
      Object.assign(on, { key, turn: keep, thing: build(look) });
      on.group.add(on.thing.item);
      if (on.thing.tray) on.group.add(on.thing.tray);
      on.pop = 1;
    }
    on.look = look;
    if (on.thing.item.userData.redraw) on.thing.item.userData.redraw(look);
    settle(0);
  }

  /** Take the thing away. */
  function clear() {
    if (!on || !on.thing) return;
    free(on.thing.item);
    free(on.thing.tray);
    Object.assign(on, { thing: null, key: "", look: null });
  }

  /* ------------------------------------------------------------------------------- moving ------------------------------------------------------------------------------- */

  /** Keep the group before the hero, and everything in it where the taps have brought it. */
  function settle(dt) {
    const P = S().player;
    const { group, thing, look } = on;
    group.position.copy(P.pos);
    group.rotation.y = P.heading;
    if (!thing) return;
    const h = HOLD[thing.hold];
    const [x, z] = PLACE[thing.name] && thing.hold === "floor" ? PLACE[thing.name] : [0, 0];
    on.pulse = Math.max(0, on.pulse - dt * 2.4);
    on.pop = Math.max(0, on.pop - dt * 3.2);
    const hit = Math.sin(on.pulse * Math.PI);
    const worn = thing.hold === "worn";
    const calm = worn || thing.push || thing.hold === "hands" || thing.name === "try_measure";
    const drop = on.pop * on.pop;
    const size = 1 + (calm ? 0 : hit * 0.07) - (worn ? 0 : drop * 0.35) + (look.beat ? beat(dt) : 0); // prettier-ignore
    const up = (GRIP[thing.name] ? GRIP[thing.name].up : 0) + (worn ? drop * 0.3 : 0); // a cape comes down over the head
    thing.item.position.set(x, h.y + up, (thing.hold === "chest" ? chest(thing) : h.z) + z);
    thing.item.scale.setScalar(size);
    if (thing.tray) thing.tray.position.set(0, h.y, h.z);
    turnIt(dt, thing, look);
    if (thing.grow) {
      on.grown += (look.grow - on.grown) * Math.min(1, dt * 6 + (dt ? 0 : 1));
      thing.grow.visible = on.grown > 0.02;
      if (worn) scatter(thing.grow, on.grown);
      else thing.grow.scale.y = Math.max(0.02, on.grown);
    }
    if (thing.push) thing.push.position.y = thing.push.userData.y - hit * (thing.name === "try_pump" ? 0.16 : -0.05); // prettier-ignore
    if (thing.item.userData.mugs) pour(thing.item.userData.mugs, hit, look);
    materials().lamp.emissiveIntensity = (look.glow || 0) * 0.85;
    group.updateMatrixWorld(true);
  }

  /** Little things that fall on what one wears come one after the other, not taller and taller. */
  function scatter(g, k) {
    g.children.forEach((m) => {
      const n = (m.geometry.index || m.geometry.attributes.position).count;
      m.geometry.setDrawRange(0, Math.round((n * k) / 3) * 3);
    });
  }

  /** How much the heart swells now: lub-dub, lub-dub. */
  function beat(dt) {
    on.time += dt * BEAT.rate;
    const t = on.time % 1;
    const bump = (from) => Math.max(0, Math.sin(((t - from) / 0.18) * Math.PI)) * (t > from && t < from + 0.18 ? 1 : 0); // prettier-ignore
    return BEAT.size * (bump(0) + 0.6 * bump(0.24));
  }

  /** How far before the hero's middle a thing on the chest is: a sticker lies on the clothes, the heart shows before them. */
  function chest(thing) {
    if (thing.front === undefined) thing.front = front(HOLD.chest.y);
    return thing.front + (thing.name === "try_heart" ? 0.07 : 0.004);
  }

  /** Where the clothes are at a height, straight before the hero's middle (m); measured on the figure as it is posed. */
  function front(y) {
    const { group } = S().player;
    group.updateMatrixWorld(true);
    const from = group.localToWorld(v3().set(0, y, 1));
    const to = group.localToWorld(v3().set(0, y, 0));
    const ray = new THREE.Raycaster(from, to.sub(from).normalize(), 0, 1.2);
    const [hit] = ray.intersectObject(group, true).filter((h) => h.object.visible);
    return hit ? 1 - hit.distance : 0.15;
  }

  /** The potter's wheel, the gasing, the bell that shakes, the camel that is pulled along. */
  function turnIt(dt, thing, look) {
    on.speed += ((look.spin || 0) - on.speed) * Math.min(1, dt * 3);
    on.turn += on.speed * dt;
    const shake = thing.hold === "worn" ? 0 : on.pulse * Math.sin(on.pulse * 30) * 0.12;
    thing.item.rotation.y = on.turn + (thing.push ? 0 : shake);
    if (thing.name === "try_top") thing.item.rotation.z = on.speed > 1 ? Math.sin(on.turn * 0.23) * 0.07 : 0.24; // prettier-ignore
  }

  /** Pulled tea: the upper mug climbs with every pull and pours into the lower one. */
  function pour({ low, high, tea }, hit, look) {
    const up = 0.22 + Math.min(1, look.count / 6) * 0.3;
    low.position.set(0.1 - 0.04 * hit, 0, 0);
    high.position.set(-0.13 + 0.09 * hit, 0.05 + up * hit, 0);
    high.rotation.z = -1.35 * hit;
    tea.visible = hit > 0.35;
    if (!tea.visible) return;
    const top = high.position.y + 0.04;
    const len = top - 0.09;
    tea.position.set(low.position.x + 0.01, 0.09 + len / 2, 0);
    tea.scale.set(1, len, 1);
  }

  /** The two points the hands hold, in the hero's own axes: [left, right] or null. */
  function grips() {
    const { thing } = on;
    const h = HOLD[thing.hold];
    const hand = GRIP[thing.name] ? GRIP[thing.name].hand : h.hand;
    if (hand) return [1, -1].map((s) => [s * hand[0], h.y + hand[1], h.z - 0.02]);
    if (thing.item.userData.mugs) {
      const { low, high } = thing.item.userData.mugs;
      return [
        [low.position.x + 0.06, h.y + 0.05, h.z],
        [high.position.x - 0.05, h.y + high.position.y + 0.05, h.z],
      ];
    }
    if (thing.name === "try_pump") {
      const y = thing.push.position.y + 0.18;
      return [1, -1].map((s) => [s * 0.07, y, h.z + PLACE.try_pump[1] + 0.05]);
    }
    return null;
  }

  /** After the figure is posed: the hands on the thing. */
  function hands() {
    if (!on || !on.thing || !on.held) return;
    const at = grips();
    if (!at) return;
    const { rig } = S().player;
    const { Reach } = KQ.Figures;
    tmp.l = tmp.l || v3();
    tmp.r = tmp.r || v3();
    on.short = Math.max(
      Reach.hand(rig, "L", on.group.localToWorld(tmp.l.set(...at[0]))),
      Reach.hand(rig, "R", on.group.localToWorld(tmp.r.set(...at[1]))),
    );
  }

  /* ------------------------------------------------------------------------------- sparkles ------------------------------------------------------------------------------- */

  const DOTS = 18;
  /** A small burst of sparkles that every tap sets off. */
  function sparkles() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3));
    const m = new THREE.PointsMaterial({ map: spark(), size: 0.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); // prettier-ignore
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    p.visible = false;
    p.renderOrder = 3;
    return p;
  }

  /** A four-pointed star of light, for the sparkles. */
  function spark() {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const x = c.getContext("2d");
    const glow = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.25, "rgba(255,240,190,0.7)");
    glow.addColorStop(1, "rgba(255,230,160,0)");
    x.fillStyle = glow;
    x.fillRect(0, 0, 32, 32);
    x.fillStyle = "#fff";
    x.fillRect(15, 2, 2, 28);
    x.fillRect(2, 15, 28, 2);
    return new THREE.CanvasTexture(c);
  }

  /** The burst grows outward and fades in half a second. */
  function burst(dt) {
    const p = on.dots;
    on.spark = Math.max(0, on.spark - dt * 1.7);
    p.visible = on.spark > 0 && Boolean(on.thing);
    if (!p.visible) return;
    const hold = HOLD[on.thing.hold];
    const h = hold.spark ? { y: hold.spark[0], z: hold.spark[1] } : hold;
    const pos = p.geometry.attributes.position;
    const k = 1 - on.spark;
    for (let i = 0; i < DOTS; i += 1) {
      const a = i * 2.4 + on.seed;
      const r = 0.07 + (0.12 + 0.1 * ((i * 7) % 5) * 0.25) * k;
      pos.setXYZ(i, Math.cos(a) * r, h.y + 0.08 + 0.2 * k * (0.4 + ((i * 3) % 7) / 7), h.z + 0.04 + Math.sin(a) * r); // prettier-ignore
    }
    pos.needsUpdate = true;
    p.material.opacity = Math.min(1, on.spark * 1.6);
  }

  /* ------------------------------------------------------------------------------- the show ------------------------------------------------------------------------------- */

  /** Start: nothing is in the hands yet. */
  function begin() {
    end();
    on = { group: new THREE.Group(), dots: sparkles(), thing: null, key: "", look: null, pulse: 0, pop: 0, spark: 0, seed: 0, turn: 0, speed: 0, time: 0, grown: 0, held: true, short: 0 }; // prettier-ignore
    on.group.name = "visitShow";
    on.group.add(on.dots);
    S().scene.add(on.group);
    S().player.rig.post = hands;
  }

  /** A tap has done something: the thing answers. */
  function tap() {
    if (!on) return;
    on.pulse = 1;
    on.spark = 1;
    on.seed += 1.3;
  }

  /** Put it away and let the arms go. */
  function end() {
    if (!on) return;
    clear();
    on.group.parent.remove(on.group);
    on.dots.geometry.dispose();
    on.dots.material.map.dispose();
    on.dots.material.dispose();
    if (S().player.rig.post === hands) S().player.rig.post = null;
    on = null;
  }

  /** Once a frame while a visit runs. `held` = the hands are on it (not while the hero walks). */
  function update(dt, held) {
    if (!on) return;
    on.held = held;
    on.group.visible = held;
    settle(dt);
    burst(dt);
  }

  G.VisitShow = {
    load,
    model,
    free,
    begin,
    show,
    tap,
    update,
    end,
    holdOf,
    debug: () => (on ? { model: on.thing && on.thing.name, hold: on.thing && on.thing.hold, short: on.short, held: on.held, grown: on.grown } : null), // prettier-ignore
  };
})((window.KQ = window.KQ || {}));
