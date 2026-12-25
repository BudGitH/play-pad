// Kampung Quest — the instanced crowd renderer. Every extra is one skinned body plus what is on the head (a hat or hair,
// a beard) and a prop, and each kind of body, hat or prop is ONE InstancedMesh shared by the whole crowd, so a hundred
// people cost about twenty draw calls whatever the headcount. The bodies, their shader and their hidden rigs are in
// crowd-body.js; who wears what is in crowd-cast.js.
// Poses are those of the neighbours (F.pose on the body's hidden rig). They are worked out once per (body, pose, phase
// bucket, hat) and cached in a bank; a frame only copies each person's 16 bones into a row of a small picture.
// Usage: kit = F.CrowdKit.create(parent, capacity); each frame kit.begin(); kit.add(person)...; kit.end().
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** Poses that cycle fast enough to need more phase buckets for a smooth stride. */
  const FAST =
    /^(walk|run|jog|walkbag|walkplate|pedal|hop|walk_stoop|push|walk_hold|walk_hold_kid|carry|guide)$/;
  const bank = new Map();
  /** New postures worked out per frame: arriving at a busy place asks for hundreds within a few seconds. */
  const NEW_PER_FRAME = 1;
  let fresh = 0;

  /** The filled place of a cycle nearest to phase bucket `b`, or undefined while there is none. */
  function nearest(cycle, b) {
    const n = cycle.length;
    for (let d = 1; d <= n / 2; d += 1) {
      const m = cycle[(b + n - d) % n] || cycle[(b + d) % n];
      if (m) return m;
    }
    return undefined;
  }

  /** The postures of one body in one pose, by phase bucket. The hat only matters in prayer. */
  function cycleOf(id, name, hat) {
    const fn = F.POSES[name];
    const key = id + "|" + name + (fn && fn.capBack && hat ? "|" + hat : "");
    let cycle = bank.get(key);
    if (!cycle) bank.set(key, (cycle = new Array(FAST.test(name) ? 24 : 20).fill(null)));
    return cycle;
  }

  /** The cached posture of a body: { parts, bones, mode } (crowd-body.js), or its neighbour while it is not there. */
  function bankFor(id, name, phase, hat) {
    const cycle = cycleOf(id, name, hat);
    const n = cycle.length;
    const b = Math.floor((phase - Math.floor(phase)) * n) % n;
    if (cycle[b]) return cycle[b];
    const near = fresh >= NEW_PER_FRAME && nearest(cycle, b);
    if (near) return near;
    fresh += 1;
    cycle[b] = F.CrowdBody.pose(id, name, (b + 0.5) / n, hat);
    return cycle[b];
  }

  /** dst[do..do+15] = G x src[so..so+15] for G = a placement (column-major 4x4, last row 0 0 0 1). */
  function mulInto(dst, di, g, src, si) {
    for (let j = 0; j < 4; j += 1) {
      const o = si + j * 4;
      const a = src[o];
      const b = src[o + 1];
      const c = src[o + 2];
      const w = j === 3 ? 1 : 0;
      const q = di + j * 4;
      dst[q] = g[0] * a + g[4] * b + g[8] * c + g[12] * w;
      dst[q + 1] = g[1] * a + g[5] * b + g[9] * c + g[13] * w;
      dst[q + 2] = g[2] * a + g[6] * b + g[10] * c + g[14] * w;
      dst[q + 3] = w;
    }
  }

  /** Fill g with the placement of a figure: scale s, yaw h, position (x, y, z). */
  function placement(g, x, y, z, h, s, w) {
    const k = w || 1; // girth: widens the figure sideways and front to back (body size)
    const c = Math.cos(h) * s;
    const n = Math.sin(h) * s;
    g[0] = c * k;
    g[1] = 0;
    g[2] = -n * k;
    g[4] = 0;
    g[5] = s;
    g[6] = 0;
    g[8] = n * k;
    g[9] = 0;
    g[10] = c * k;
    g[12] = x;
    g[13] = y;
    g[14] = z;
  }

  /** Lean a placement forward (+) or back by `a` radians about its own left-right axis (a child on a swing). */
  function leanOver(g, a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let i = 0; i < 3; i += 1) {
      const y = g[4 + i];
      const z = g[8 + i];
      g[4 + i] = c * y + s * z;
      g[8 + i] = c * z - s * y;
    }
  }

  /** Linear [r, g, b] of a hex colour (instance colours multiply the white parts; sRGB like the cast). */
  function lin(hex) {
    const c = F.lin(hex);
    return [c.r, c.g, c.b];
  }

  const hexNumber = (hex) => parseInt(String(hex || "#141012").slice(1, 7), 16);

  /** What is on the head in a pose: a peaked cap comes off for the prayer, where the forehead meets the floor. */
  function hatIn(w, pose) {
    const fn = F.POSES[pose];
    return w.hat === "cap" && fn && fn.capBack ? "parted" : w.hat;
  }

  /** The hair colour of an outfit: its own hair, else dark, or grey for an elder. */
  function hairOf(o) {
    return (
      o.hair ||
      (/^(hair|bun)$/.test(o.head) ? o.headColour : o.age === "elder" ? "#b9b6b0" : "#2a1c14")
    );
  }

  /** What a person wears, worked out once: body, head piece, beard and the numbers their instance carries. */
  function wearOf(o) {
    if (o._wear) return o._wear;
    const C = F.CrowdCast;
    const P = F.CrowdPaint;
    const long = Boolean(o.kid && !o.skirt); // an adult has no `kid` at all: without this the code is not a number
    o._wear = {
      body: C.bodyOf(o),
      hat: C.headOf(o),
      beard: C.bearded(o),
      tint: [o.skin, o.top, o.legs, o.headColour].map(hexNumber),
      hair: hexNumber(hairOf(o)),
      // the crowd's shader reads these back: face, print, bare or covered forearms and shins
      code:
        P.faceOf(o) + 8 * P.printOf(o) + 256 * (long && o.long ? 1 : 0) + 512 * (long && !o.shorts),
      bag: lin(o.bag || "#8a5a2b"),
      bike: lin(o.bike || "#2a63b0"),
      top: lin(o.top),
      skin: lin(o.skin),
    };
    return o._wear;
  }

  /** Build the soft round shadow texture (a radial dark-to-clear gradient). */
  function blobTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, "rgba(0,0,0,0.55)");
    g.addColorStop(0.6, "rgba(0,0,0,0.28)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  /** One InstancedMesh with room for `cap` instances, drawing nothing until filled. */
  function makeMesh(name, geo, mat, cap) {
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.name = "crowd-" + name;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    return mesh;
  }

  /** The ground blob shadow mesh: flat quads lying on the floor. */
  function makeBlobs(cap) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({
      map: blobTexture(),
      transparent: true,
      depthWrite: false,
    });
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    const mesh = makeMesh("blobs", g, m, cap);
    mesh.receiveShadow = false;
    mesh.renderOrder = 2;
    return mesh;
  }

  /** The picture the bones are written into: one row per person. */
  function bonePicture(people) {
    const W = F.CrowdBody.WIDTH;
    const data = new Float32Array(W * people * 4);
    const t = new THREE.DataTexture(data, W, people, THREE.RGBAFormat, THREE.FloatType);
    t.userData.rows = people;
    // WebGL 2 keeps the picture's full size from the first upload: later ones may send only the rows in use
    const partial = typeof WebGL2RenderingContext !== "undefined";
    t.onUpdate = () => (t.userData.partial = partial);
    t.needsUpdate = true;
    return t;
  }

  /** An InstancedMesh of a body or a head piece, with the two vectors each person carries. */
  function makeFigure(name, geo, mat, cap) {
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.name = "crowd-" + name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ["iTint", "iWear"].forEach(function (k) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      geo.setAttribute(k, a.setUsage(THREE.DynamicDrawUsage));
    });
    mesh.userData.figure = true;
    mesh.count = 0;
    return mesh;
  }

  /** Append one person's body or head piece. */
  function pushFigure(mesh, g, w, code, girth, row) {
    const i = mesh.count;
    mesh.instanceMatrix.array.set(g, i * 16);
    const { iTint, iWear } = mesh.geometry.attributes;
    iTint.array.set(w.tint, i * 4);
    iWear.array[i * 4] = w.hair;
    iWear.array[i * 4 + 1] = code;
    iWear.array[i * 4 + 2] = girth;
    iWear.array[i * 4 + 3] = row;
    mesh.count = i + 1;
  }

  /** Append one instance (matrix from `g x src`, colour) to a mesh. */
  function push(mesh, g, src, si, col) {
    const i = mesh.count;
    mulInto(mesh.instanceMatrix.array, i * 16, g, src, si);
    const a = mesh.instanceColor.array;
    a[i * 3] = col[0];
    a[i * 3 + 1] = col[1];
    a[i * 3 + 2] = col[2];
    mesh.count = i + 1;
    return i;
  }

  const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const SPOT = new Float32Array(16);
  const ID = [1, 1, 1];
  const BIKE_LIFT = 0.02;

  /** A translation-only matrix in the scratch array SPOT. */
  function spot(y, z) {
    SPOT.set(IDENT);
    SPOT[13] = y;
    SPOT[14] = z;
    return SPOT;
  }

  /** The bicycle under a rider: frame plus two wheels. */
  function addBike(kit, g, tint) {
    push(kit.meshes.bikeFrame, g, spot(BIKE_LIFT, 0), 0, tint.bike);
    [-0.31, 0.31].forEach((z) => push(kit.meshes.bikeWheel, g, spot(0.17, z), 0, ID));
  }

  /** Place the prop an extra carries: a bag in the right hand, a broom in front, a bike underneath. */
  function addProp(kit, p, g, m, tint) {
    if (p.prop === "bag") {
      const t = new THREE.Matrix4().makeTranslation(0, -0.052, 0.004);
      const h = new THREE.Matrix4().fromArray(m, 13 * 16).multiply(t);
      push(kit.meshes.bag, g, h.elements, 0, tint.bag);
    } else if (p.prop === "broom") {
      const sway = 0.2 * Math.sin(p.phase * 6.2832);
      const t = new THREE.Matrix4().makeRotationX(-0.55).setPosition(0.07 + sway, 0, 0.5);
      push(kit.meshes.broom, g, t.elements, 0, ID);
    } else if (p.prop === "quran") {
      const t = new THREE.Matrix4().makeTranslation(0, -0.03, 0.07);
      const h = new THREE.Matrix4().fromArray(m, 13 * 16).multiply(t);
      push(kit.meshes.book, g, h.elements, 0, tint.bag);
    } else if (p.prop === "bike") {
      addBike(kit, g, tint);
    } else if (F.CROWD_PROPS && F.CROWD_PROPS[p.prop]) {
      F.CROWD_PROPS[p.prop](kit, g, m, tint, p, PROP_TOOLS);
    }
  }

  /** Helpers handed to the extra prop placers (js/figures/crowd-pilgrim-props.js). */
  const PROP_TOOLS = {
    /** Add one instance of mesh `name` at the matrix array `src` (16 floats) in colour `col`. */
    put: (kit, name, g, src, col) => push(kit.meshes[name], g, src, 0, col),
    /** The matrix of part slot `slot` (13 = right hand, 12 = left hand, 5 = torso) times a translation. */
    at(m, slot, tx, ty, tz) {
      const t = new THREE.Matrix4().makeTranslation(tx, ty, tz);
      return new THREE.Matrix4().fromArray(m, slot * 16).multiply(t).elements;
    },
    /** A translation + X rotation in figure space. */
    local(tx, ty, tz, rx) {
      return new THREE.Matrix4().makeRotationX(rx || 0).setPosition(tx, ty, tz).elements;
    },
    ID,
  };

  /** The soft ground shadow under a figure. */
  function addBlob(kit, p) {
    const r = 0.34 * p.scale * (p.kid ? 0.85 : 1);
    const y = p.floor === undefined ? p.y : p.floor; // a child up on a swing leaves the shadow on the ground
    placement(kit.g, p.x, y + 0.03, p.z, 0, 2 * r);
    push(kit.meshes.blobs, kit.g, IDENT, 0, ID);
  }

  /** Every body and head piece as an instanced mesh, by name. */
  function figureMeshes(people, mat) {
    const B = F.CrowdBody;
    const { BODIES, PIECES } = F.CrowdCast;
    const out = {};
    Object.keys(BODIES).forEach((id) => {
      const geo = B.geometry(B.open("bodies", id), B.person(id));
      out["body_" + id] = makeFigure("body_" + id, geo, mat, people);
    });
    Object.keys(PIECES).forEach((id) => {
      const geo = B.geometry(B.open("pieces", id), null);
      out["on_" + id] = makeFigure("on_" + id, geo, mat, people);
    });
    return out;
  }

  /** Every prop as an instanced mesh, by name, coloured per instance. */
  function propMeshes(people, envMap) {
    const geo = F.crowdGeometries();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    if (envMap) Object.assign(mat, { envMap, envMapIntensity: 0.2 });
    const out = {};
    Object.keys(geo).forEach((k) => (out[k] = makeMesh(k, geo[k], mat, Math.max(people * 2, 4))));
    return { meshes: out, mat };
  }

  /** Upload only the rows and instances used this frame. */
  function upload(mesh) {
    const { iTint, iWear } = mesh.geometry.attributes;
    const list = mesh.userData.figure ? [iTint, iWear] : [mesh.instanceColor];
    list.concat(mesh.instanceMatrix).forEach(function (a) {
      a.needsUpdate = true;
      a.updateRange.count = mesh.count * a.itemSize;
    });
  }

  /** The crowd renderer. */
  const CrowdKit = {
    /**
     * Build the instanced meshes for up to `people` figures and add them to `parent`.
     * @param {THREE.Object3D} parent the scene or a group
     * @param {number} people the most figures drawn in one frame
     * @param {THREE.Texture} [envMap] the studio reflection
     */
    create(parent, people, envMap) {
      const bones = bonePicture(people);
      const material = F.CrowdBody.material(bones, envMap);
      const props = propMeshes(people, envMap);
      const meshes = Object.assign(figureMeshes(people, material), props.meshes);
      meshes.blobs = makeBlobs(people);
      const group = new THREE.Group();
      group.name = "crowd";
      Object.keys(meshes).forEach((k) => group.add(meshes[k]));
      parent.add(group);
      const kit = { group, meshes, material, propMaterial: props.mat, bones, people };
      return Object.assign(kit, { drawn: 0, g: new Float32Array(16) });
    },

    /** Start a frame: empty every mesh. */
    begin(kit) {
      Object.keys(kit.meshes).forEach((k) => (kit.meshes[k].count = 0));
      kit.drawn = 0;
      fresh = 0;
      kit.g[3] = kit.g[7] = kit.g[11] = 0;
      kit.g[15] = 1;
      kit.propMaterial.envMapIntensity = kit.material.envMapIntensity;
    },

    /**
     * Add one figure to this frame.
     * @param {object} p { x, y, z, heading, scale, pose, phase, kid, outfit, prop, tilt, floor, unshod }
     */
    add(kit, p) {
      if (kit.drawn >= kit.people) return false;
      const w = wearOf(p.outfit);
      const g = kit.g;
      const girth = p.girth || 1;
      placement(g, p.x, p.y, p.z, p.heading, p.scale, girth);
      if (p.tilt) leanOver(g, p.tilt);
      const hat = hatIn(w, p.pose);
      const m = bankFor(w.body, p.pose, p.phase, hat);
      const row = kit.drawn;
      kit.bones.image.data.set(m.bones, row * F.CrowdBody.WIDTH * 4);
      const code = w.code + 64 * m.mode + (p.unshod ? 1024 : 0);
      pushFigure(kit.meshes["body_" + w.body], g, w, code, girth, row);
      if (hat) pushFigure(kit.meshes["on_" + hat], g, w, 0, girth, row);
      if (w.beard) pushFigure(kit.meshes.on_beard, g, w, 0, girth, row);
      addProp(kit, p, g, m.parts, w);
      addBlob(kit, p);
      kit.drawn += 1;
      return true;
    },

    /** Finish a frame: upload what changed and hide the meshes nobody uses. */
    end(kit) {
      const { bones } = kit;
      if (bones.userData.partial) bones.image.height = Math.max(1, kit.drawn);
      bones.needsUpdate = kit.drawn > 0;
      Object.keys(kit.meshes).forEach(function (k) {
        const mesh = kit.meshes[k];
        mesh.visible = mesh.count > 0;
        if (mesh.visible) upload(mesh);
      });
    },

    /**
     * Show every mesh (even empty ones) so a shader compile covers them, or put the empty ones
     * back to hidden. An empty mesh that stays visible still costs a draw-state setup per frame.
     */
    showAll(kit, on) {
      Object.keys(kit.meshes).forEach(function (k) {
        const mesh = kit.meshes[k];
        mesh.visible = on || mesh.count > 0;
      });
    },

    /** Drop the bank (tests) */
    clearBank() {
      bank.clear();
    },
    bankSize: () => bank.size,
    wearOf,
  };
  F.CrowdKit = CrowdKit;
})((window.KQ = window.KQ || {}));
