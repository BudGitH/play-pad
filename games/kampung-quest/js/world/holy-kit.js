/* ============================================================================
 * FILE: holy-kit.js
 * PURPOSE: Shared builders for the Haramain scenery (KQ.WorldParts.HolyKit): the extra
 *          materials (kiswah black, carpets with prayer rows, hotel glass, chandelier glow,
 *          fronds), arch slabs, domes, minarets and small collider helpers (palms: holy-palms.js, hills: holy-rocks.js).
 * BUSINESS CONTEXT: AC-H1 (Makkah + Madinah scenery). Geometry is procedural; ground / rock / stone use the CC0 photo sets (with canvas stand-ins on file://).
 * DEPENDENCIES: the world modules (geo.js Batch, materials.js catalogue, canvas.js, textures).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const C = () => P.Canvas;
  const TAU = Math.PI * 2;

  /** Metres per texture repeat for the new material keys. */
  const UV = {
    redCarpet: 3.2,
    greenCarpet: 3.2,
    cladding: 4,
    rockFace: 6,
    sand: 5,
    dirt: 3.4,
    limestone: 4,
    sandstone: 2.2,
    stone: 4,
  };

  /** Draw one prayer-carpet tile: base colour, four rows (a row = one worshipper's width) with small arches. */
  function carpetCanvas(base, line, accent) {
    const c = C().canvas(256, 256);
    const g = c.getContext("2d");
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 4; r += 1) {
      const y = r * 64;
      g.fillStyle = line;
      g.fillRect(0, y, 256, 3);
      g.fillStyle = accent;
      for (let x = 12; x < 256; x += 32) {
        g.beginPath();
        g.moveTo(x, y + 58);
        g.lineTo(x, y + 26);
        g.arc(x + 10, y + 26, 10, Math.PI, 0);
        g.lineTo(x + 20, y + 58);
        g.closePath();
        g.globalAlpha = 0.35;
        g.fill();
        g.globalAlpha = 1;
      }
    }
    return C().tex(c, true, true);
  }

  /** The clock tower's dial: a white face with green hour bars, minute dots, broad green hands at ten past ten. */
  function clockFace() {
    const c = C().canvas(512, 512);
    const g = c.getContext("2d");
    const ray = (deg, r0, r1, w, col) => {
      const a = (deg * Math.PI) / 180;
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(256 + Math.sin(a) * r0, 256 - Math.cos(a) * r0);
      g.lineTo(256 + Math.sin(a) * r1, 256 - Math.cos(a) * r1);
      g.stroke();
    };
    g.fillStyle = "#17613f";
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#fbf9f1";
    g.beginPath();
    g.arc(256, 256, 236, 0, TAU);
    g.fill();
    for (let i = 0; i < 60; i += 1) ray(i * 6, 212, 224, 4, "#b98e34");
    for (let i = 0; i < 12; i += 1) ray(i * 30, i % 3 ? 176 : 158, 206, i % 3 ? 14 : 22, "#17613f");
    ray(304, -34, 118, 24, "#124a31");
    ray(60, -40, 182, 16, "#124a31");
    g.fillStyle = "#d9ab45";
    g.beginPath();
    g.arc(256, 256, 18, 0, TAU);
    g.fill();
    return C().tex(c, true);
  }

  /** A photo-backed, vertex-tinted material from the shared texture sets (sand, dirt, rock, ...). */
  function photoMat(name, rough, normal, extra) {
    const t = P.Tex.set(name);
    const o = { vertexColors: true, map: t.map, normalMap: t.normalMap, roughness: rough };
    if (t.normalMap) o.normalScale = new THREE.Vector2(normal, normal);
    return new THREE.MeshStandardMaterial(Object.assign(o, extra || {}));
  }

  /** Ground and stone materials of the Haramain world: desert sand, dusty dirt, rock, limestone, sandstone. */
  function terrainMats() {
    const out = {
      sand: photoMat("sand", 1, 0.9, { envMapIntensity: 0.3 }),
      dirt: photoMat("dirt", 1, 0.8, {
        envMapIntensity: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      rock: photoMat("rock", 1, 1.1, { envMapIntensity: 0.35 }),
      limestone: photoMat("limestone", 0.55, 0.5),
      sandstone: photoMat("sandstone", 0.9, 0.9),
      stone: photoMat("limestone", 0.95, 0.9), // the boulders and far ridges of Ta'if (modelled)
    };
    out.dust = photoMat("dirt", 1, 0.5, {
      envMapIntensity: 0.3,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    // Warm desert tones (AC-P20): golden sand, honey sandstone, warm limestone (linear multipliers).
    out.sand.color.setRGB(1.08, 0.98, 0.8);
    out.dirt.color.setRGB(1.06, 0.96, 0.82);
    out.rock.color.setRGB(1.08, 0.96, 0.84);
    out.limestone.color.setRGB(1.04, 0.97, 0.86);
    out.sandstone.color.setRGB(1.1, 0.96, 0.78);
    out.stone.color.setRGB(1.38, 1.34, 1.24); // near the pale granite of the mountains
    out.dust.userData.cast = false;
    out.sand.userData.cast = false;
    out.dirt.userData.cast = false;
    out.rock.userData.kqSkip = true;
    return out;
  }

  /** The materials only the Haramain world needs, added to the shared catalogue `mats`. */
  function extendMats(mats) {
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, o));
    mats.redCarpet = std({ map: carpetCanvas("#8c1f24", "#d9c9a0", "#e9dfc3"), roughness: 0.95 });
    mats.greenCarpet = std({ map: carpetCanvas("#1f7a4d", "#efe7cf", "#e9f3e8"), roughness: 0.95 });
    mats.redCarpet.userData.cast = false;
    mats.greenCarpet.userData.cast = false;
    mats.kiswah = std({
      color: 0x2a2a30,
      roughness: 0.78,
      metalness: 0.05,
      envMapIntensity: 0.4,
      emissive: 0x2a2a34,
      emissiveIntensity: 0,
    });
    Object.assign(mats, terrainMats());
    Object.assign(mats, P.FacadeArt.materials("haramain"));
    mats.clock = std({ map: clockFace(), emissive: 0xffffff, emissiveIntensity: 0.15 });
    mats.clock.emissiveMap = mats.clock.map;
    mats.chandelier = std({ color: 0xfff1d0, emissive: 0xffd58a, emissiveIntensity: 1.6 });
    mats.chandelier.userData.cast = false;
    mats.greenLight = std({ color: 0x9dffc0, emissive: 0x2cff7a, emissiveIntensity: 1.6 });
    mats.greenLight.userData.cast = false;
    mats.frond = std({ side: THREE.DoubleSide, roughness: 0.8 });
    mats.glowKeys = Object.assign({}, mats.glowKeys, glowTable());
    return mats;
  }

  /** The glow table for the Haramain world: the shared one plus the hotel windows and clock. */
  function glowTable() {
    return Object.assign({}, P.Materials.GLOW, {
      clock: 0.9,
      kiswah: 0.3,
    });
  }

  /**
   * Wall slab (centred on x, base y=0, thickness t) with one pointed-arch opening: width `w`,
   * height `h`, opening half-width `hw`, arch starting at `spring`.
   */
  function archSlab(w, h, hw, spring, t) {
    return P.cached(`holyArch:${w}:${h}:${hw}:${spring}:${t}`, () => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0);
      s.lineTo(-hw, 0);
      s.lineTo(-hw, spring);
      s.bezierCurveTo(-hw, spring + hw * 0.9, -hw * 0.35, spring + hw * 1.45, 0, spring + hw * 1.6);
      s.bezierCurveTo(hw * 0.35, spring + hw * 1.45, hw, spring + hw * 0.9, hw, spring);
      s.lineTo(hw, 0);
      s.lineTo(w / 2, 0);
      s.lineTo(w / 2, h);
      s.lineTo(-w / 2, h);
      s.lineTo(-w / 2, 0);
      const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 });
      g.translate(0, 0, -t / 2);
      return g;
    });
  }

  /** Axis-aligned collider helper. */
  function solid(list, x0, z0, x1, z1, kind) {
    list.push({
      minX: Math.min(x0, x1),
      maxX: Math.max(x0, x1),
      minZ: Math.min(z0, z1),
      maxZ: Math.max(z0, z1),
      kind: kind || "holy",
    });
  }

  /** A bench: a plank (seat top `top`) on two slab legs from the floor `floor` up, so it never hangs in the air. */
  function bench(B, x0, z0, x1, z1, top, floor) {
    B.aabb("wood", x0, top - 0.2, z0, x1, top, z1, 0x8a6a44);
    const alongX = x1 - x0 > z1 - z0;
    [0.12, 0.88].forEach((f) => {
      const cx = alongX ? x0 + (x1 - x0) * f : (x0 + x1) / 2;
      const cz = alongX ? (z0 + z1) / 2 : z0 + (z1 - z0) * f;
      const hx = alongX ? 0.1 : (x1 - x0) / 2 - 0.05;
      const hz = alongX ? (z1 - z0) / 2 - 0.05 : 0.1;
      B.aabb("paint", cx - hx, floor, cz - hz, cx + hx, top - 0.2, cz + hz, 0x6a5a44);
    });
  }

  /**
   * A dome on a low drum with a gold finial and crescent (Blender models dome_paint / dome_gold; rows of
   * small ones use dome_small). o = { key, x, y, z, r, k: height scale, color }.
   */
  function dome(B, o) {
    const name = o.r < 1.6 ? "dome_small" : o.key === "gold" ? "dome_gold" : "dome_paint";
    const s = [o.r, o.r * (o.k || 1), o.r];
    P.Env.put(B, name, o.x, o.y, o.z, 0, { c: { dome: o.color }, s });
  }

  /** The two minaret models and their full heights. */
  const MINARET = { haram_minaret: 71.05, nabawi_minaret: 67.35 };

  /** Minarets from { x, z, h }: `style` names the model (Makkah's by default); short ones are slimmer too. */
  function minarets(B, list, ctx, style) {
    const name = style || "haram_minaret";
    list.forEach((m) => {
      const w = Math.min(1, Math.max(0.52, m.h / 58));
      P.Env.put(B, name, m.x, 0, m.z, 0, { s: [w, m.h / MINARET[name], w] });
      const r = 2.6 * w;
      solid(ctx.colliders, m.x - r, m.z - r, m.x + r, m.z + r, "minaret");
    });
  }

  /** Paint a whole geometry one colour (vertex colours), so instanced materials with vertexColors work. */
  function tint(geo, hex) {
    const c = new THREE.Color(hex);
    const n = geo.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) a.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return geo;
  }

  /** A straight wall run along one axis with a collider; `y0`..`y1` span, thickness t. */
  function wall(B, ctx, o) {
    const x0 = Math.min(o.x0, o.x1) - (o.z0 === o.z1 ? 0 : o.t / 2);
    const x1 = Math.max(o.x0, o.x1) + (o.z0 === o.z1 ? 0 : o.t / 2);
    const z0 = Math.min(o.z0, o.z1) - (o.x0 === o.x1 ? 0 : o.t / 2);
    const z1 = Math.max(o.z0, o.z1) + (o.x0 === o.x1 ? 0 : o.t / 2);
    B.aabb(
      o.key || "whitePlaster",
      x0,
      o.y0 || 0,
      z0,
      x1,
      o.y1,
      z1,
      o.color === undefined ? 0xf4efe4 : o.color,
    );
    if (!o.free) solid(ctx.colliders, x0, z0, x1, z1, o.kind || "mosque-wall");
  }

  /** A street lamp with two lanterns, `h` metres high (its halo joins ctx.lamps). `rot` turns the arms. */
  function lamp(B, ctx, x, z, h, rot) {
    P.Env.put(B, "holy_lamp", x, 0, z, rot || 0, { s: h / 8 });
    const r = (0.3 * h) / 8; // its concrete foot
    solid(ctx.colliders, x - r, z - r, x + r, z + r, "post");
    ctx.lamps.push({ x, y: h * 0.86, z });
  }

  P.HolyKit = {
    UV,
    extendMats,
    glowTable,
    archSlab,
    solid,
    bench,
    dome,
    minarets,
    wall,
    lamp,
    tint,
    carpetCanvas,
  };
})((window.KQ = window.KQ || {}));
