/* ============================================================================
 * FILE: home-things.js
 * PURPOSE: The things at home that move or change (KQ.WorldParts.HomeThings): the plant that grows, three fish and their
 *          food, the washing on the rack, the drum of the machine, the ceiling fan, the toy train, the shelf with the
 *          keepsakes and the picture on the fridge. It only shows a state it is given; the game decides (game/home-play.js).
 * BUSINESS CONTEXT: PLAY-037 H3, H4. About twenty small draw calls, only while the hero is at home.
 * DEPENDENCIES: env-kit.js `pieces` (models of the sets "home" and "corr"), home-place.js (FACE).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const TAU = Math.PI * 2;
  /** Where everything stands (local x, y, z and the side its front looks to); `ask` is where the hero stands for it. */
  const COMMON = {
    washer: { at: [12.672, 0.38, -1.75], ask: [12.2, -1.75] },
    fridge: { at: [9.72, 1.25, -0.806], ask: [9.72, -1.25] },
    draw: { ask: [5.55, -1.62] },
  };
  const SPOTS = {
    hdb: {
      plant: { at: [3.25, 0, -9.62], face: "SOUTH", ask: [3.85, -9.05] },
      fish: { at: [2.7, 0, -8.55], face: "EAST", ask: [3.75, -8.3] },
      rack: { at: [8.97, 0, -9.76], face: "SOUTH", scale: 0.85, ask: [8.97, -8.95] },
      shelf: { at: [2.7, 0.95, -4.52], face: "EAST", ask: [3.6, -4.05], s: [1, 1] },
      train: { at: [4.15, 0.02, -4.6], ask: [4.9, -4.95] },
      fan: { at: [5.05, 2.7, -6.9] },
      lights: { ask: [6.75, -4.3] },
    },
    makkah: {
      plant: { at: [10.12, 0, -7.85], face: "SOUTH", ask: [10.2, -7.1], s: 0.85 },
      fish: { at: [9.2, 0, -10.08], face: "SOUTH", ask: [9.2, -9.2] },
      rack: { at: [5.15, 0, -9.72], face: "SOUTH", ask: [5.15, -8.95] },
      shelf: { at: [6.95, 1.0, -3.7], face: "NORTH", ask: [7.0, -4.75], s: [0.62, 0.9] },
      train: { at: [5.55, 0.02, -5.1], ask: [4.75, -5.3] },
      fan: { at: [8.0, 2.7, -6.6] },
      lights: { ask: [5.25, -4.25] },
    },
  };
  const spotsOf = (kind) => Object.assign({}, COMMON, SPOTS[kind === "makkah" ? "makkah" : "hdb"]);

  /** A model as a group of meshes in the home's own materials, at a local spot; `only(key)` picks some of its parts. */
  function own(home, name, spot, o) {
    const opt = o || {};
    const g = new THREE.Group();
    g.name = "home:" + name;
    P.Env.pieces(name, opt.c || {}).forEach(({ key, geometry }) => {
      if (opt.only && !opt.only(key)) return geometry.dispose();
      const m = new THREE.Mesh(geometry, home.mats[key] || home.mats.plastic);
      m.renderOrder = key === "glass" ? 2 : 0;
      g.add(m);
      return undefined;
    });
    put(home, g, spot);
    return g;
  }

  /** Stand an object at a spot of the home (`scale`: how large, 1 by default). */
  function put(home, g, { at, face, scale }) {
    g.position.set(at[0] + home.origin.x, at[1], at[2] + home.origin.z);
    g.rotation.y = P.HomePlace.FACE[face] || 0;
    g.scale.setScalar(scale || 1);
    home.group.add(g);
    return g;
  }

  /** Order a geometry's triangles from left to right, so that a growing draw range hangs the washing up piece by piece. */
  function leftToRight(geo) {
    const x = geo.attributes.position;
    const ix = geo.index.array;
    const tris = Array.from({ length: ix.length / 3 }, (_, i) => i * 3);
    const mid = tris.map((i) => x.getX(ix[i]) + x.getX(ix[i + 1]) + x.getX(ix[i + 2]));
    tris.sort((a, b) => mid[a / 3] - mid[b / 3]);
    geo.setIndex(tris.flatMap((i) => [ix[i], ix[i + 1], ix[i + 2]]));
  }

  /** The rack (always there) and the washing on it: `hang(k)` shows its first part, 0 to 1. */
  function rack(home, spot) {
    const cloth = (key) => key === "paint" || key === "plastic";
    own(home, "clothes_rack", spot, { only: (key) => !cloth(key) });
    const g = own(home, "clothes_rack", spot, { only: cloth });
    g.children.forEach((m) => leftToRight(m.geometry));
    return function hang(k) {
      g.visible = k > 0;
      g.children.forEach((m) =>
        m.geometry.setDrawRange(0, Math.round((m.geometry.index.count * k) / 3) * 3),
      );
    };
  }

  /** Three fish on their own rounds in the tank; `food(k)` 1..0 brings them to the top and lets flakes sink. */
  function fish(home, spot) {
    const tank = put(home, new THREE.Group(), spot);
    const kids = [0xf2803a, 0xf2c23a, 0xe2546a].map((hex, i) => {
      const f = own(home, "pet_fish", { at: [0, 0, 0] }, { c: { fish: hex } });
      f.scale.setScalar(1.15 - i * 0.12);
      tank.add(f);
      f.position.set(0, 0, 0);
      return f;
    });
    const flakes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.009, 0.004, 0.007),
      new THREE.MeshStandardMaterial({ color: 0xc8682f, roughness: 0.8 }),
      14,
    );
    flakes.visible = false;
    flakes.frustumCulled = false;
    tank.add(flakes);
    return (t, food) => {
      kids.forEach((f, i) => swim(f, t, i, food));
      flakes.visible = food > 0;
      if (food > 0) sink(flakes, food);
    };
  }

  /** One fish on its round: an oval at its own depth, faster and higher while there is food. */
  function swim(f, t, i, food) {
    const a = t * (0.42 + i * 0.11) * (i % 2 ? -1 : 1) + i * 2.1;
    const up = Math.min(1, food * 3);
    f.position.set(
      Math.cos(a) * (0.3 - i * 0.04) * (1 - up * 0.45),
      0.84 + i * 0.085 + Math.sin(t * 0.9 + i * 2) * 0.02 + up * (0.12 - i * 0.05),
      0.205 + Math.sin(a) * 0.075,
    );
    const way = i % 2 ? -1 : 1;
    f.rotation.y = Math.atan2(-Math.cos(a) * 0.075 * way, -Math.sin(a) * 0.3 * way);
    f.rotation.z = Math.sin(t * 7 + i) * 0.05;
  }

  const M = new THREE.Matrix4();
  /** Flakes that sink from the top of the water while `k` runs from 1 to 0. */
  function sink(flakes, k) {
    for (let i = 0; i < flakes.count; i += 1) {
      const fall = Math.max(0, (1 - k) * 1.5 - (i % 5) * 0.08);
      const y = Math.max(0.78, 1.1 - fall * 0.3);
      M.makeRotationY(i * 1.7);
      M.setPosition(Math.sin(i * 2.4) * 0.16, y, 0.205 + Math.cos(i * 3.1) * 0.07);
      flakes.setMatrixAt(i, M);
    }
    flakes.instanceMatrix.needsUpdate = true;
  }

  /** The wooden train bent into its circle, `run(angle)` turns it round the rug. */
  function train(home, spot) {
    const R = 0.52;
    const g = own(home, "toy_train", spot);
    g.children.forEach(function (m) {
      const p = m.geometry.attributes.position;
      const n = m.geometry.attributes.normal;
      for (let i = 0; i < p.count; i += 1) {
        const a = p.getX(i) / R;
        const r = R + p.getZ(i);
        const [nx, nz] = [n.getX(i), n.getZ(i)];
        p.setXYZ(i, Math.sin(a) * r, p.getY(i), Math.cos(a) * r);
        n.setXYZ(
          i,
          nx * Math.cos(a) + nz * Math.sin(a),
          n.getY(i),
          nz * Math.cos(a) - nx * Math.sin(a),
        );
      }
      m.geometry.computeBoundingSphere();
    });
    return (angle) => (g.rotation.y = -angle);
  }

  /** The ceiling fan: `turn(angle)`, `clear(eye, hero)`. */
  function fan(home, spot) {
    const motor = own(home, "fan_motor", spot);
    const blades = own(home, "fan_blades", { at: [spot.at[0], spot.at[1] - 0.44, spot.at[2]] });
    const at = blades.position;
    return {
      turn: (angle) => (blades.rotation.y = angle),
      /** Out of the way while it hangs between the eye and the hero (the dollhouse view looks down through it). */
      clear(eye, hero) {
        const k = (eye.y - at.y) / Math.max(0.01, eye.y - 0.8);
        const [x, z] = [eye.x + (hero.x - eye.x) * k, eye.z + (hero.z - eye.z) * k];
        blades.visible = motor.visible = eye.y < at.y || Math.hypot(x - at.x, z - at.z) > 1.05;
      },
    };
  }

  /** A flat picture from a canvas, `w` x `h` metres. */
  function picture(canvas, w, h) {
    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.9, transparent: true, alphaTest: 0.4 }); // prettier-ignore
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  }

  /** The machine's drum behind its glass: clothes and suds that go round. `turn(angle, on)`. */
  function drum(home, spot) {
    const c = document.createElement("canvas");
    c.width = c.height = 96;
    const x = c.getContext("2d");
    const blob = (hex, a, r, size) => {
      x.fillStyle = hex;
      x.beginPath();
      x.arc(48 + Math.cos(a) * r, 48 + Math.sin(a) * r, size, 0, TAU);
      x.fill();
    };
    blob("#7fb9dc", 0, 0, 46);
    ["#e2503a", "#f2c23a", "#5b8fd0", "#a94f9a", "#7ab0a0"].forEach((hex, i) => blob(hex, i * 1.26, 23, 15)); // prettier-ignore
    for (let i = 0; i < 12; i += 1) blob("#ffffffcc", i * 2.4, 12 + ((i * 7) % 28), 3 + (i % 3));
    const m = picture(c, 0.29, 0.29);
    const g = put(home, new THREE.Group(), { at: spot.at, face: "WEST" });
    g.add(m);
    return (angle, on) => {
      g.visible = on;
      m.rotation.z = angle;
    };
  }

  /** The keepsakes in the shelf's cells, all pictures of one canvas: `fill(images)` with up to twelve loaded images. */
  function shelf(home, spot) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 384;
    const [sx, sy] = spot.s;
    const m = picture(c, 1.575 * sx, 1.075 * sy);
    const g = put(home, new THREE.Group(), spot);
    m.position.set(0, (0.5375 + 0.012) * sy, 0.13);
    g.add(m);
    return function fill(images) {
      const x = c.getContext("2d");
      x.clearRect(0, 0, 512, 384);
      const [w, h] = [96 / (sx / sy > 0.8 ? 1 : 0.76), 96];
      images.slice(0, 12).forEach((img, i) => {
        const cx = (i % 4) * 128 + 64;
        x.drawImage(img, cx - w / 2, Math.floor(i / 4) * 128 + 118 - h, w, h);
      });
      g.visible = images.length > 0;
      m.material.map.needsUpdate = true;
    };
  }

  /** The hero's drawing under a magnet on the fridge: `show(canvas or null)`. */
  function fridgeArt(home, spot) {
    const g = put(home, new THREE.Group(), { at: spot.at, face: "NORTH" });
    let m = null;
    return function show(canvas) {
      if (m) {
        g.remove(m);
        m.geometry.dispose();
        m.material.map.dispose();
        m.material.dispose();
        m = null;
      }
      if (!canvas) return;
      m = picture(canvas, 0.36, 0.27);
      m.rotation.z = -0.04;
      g.add(m);
    };
  }

  /** Everything that moves in a home that is built. */
  function create(home) {
    const at = spotsOf(home.kind);
    const plant = own(home, "plant_monstera", at.plant);
    return {
      spots: at,
      grow: (k) => plant.scale.setScalar(k * (at.plant.s || 1)),
      hang: rack(home, at.rack),
      swim: fish(home, at.fish),
      train: train(home, at.train),
      fan: fan(home, at.fan),
      drum: drum(home, at.washer),
      shelf: shelf(home, at.shelf),
      art: fridgeArt(home, at.fridge),
    };
  }

  P.HomeThings = { create, spotsOf };
})((window.KQ = window.KQ || {}));
