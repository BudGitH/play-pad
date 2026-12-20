// Kampung Quest — the instanced crowd renderer. Every extra is 14 rigid parts (hips, thighs, shins, torso,
// head, hat, upper arms, forearms, hands) plus a prop, but each part TYPE is one InstancedMesh shared by
// the whole crowd, so a hundred people cost about twenty draw calls whatever the headcount.
// Poses come from the same pose functions as the cast (KQ.Figures.POSES); their joint angles are turned
// into part matrices once per (pose, phase bucket, kid) and cached in a bank, so a frame only has to
// multiply each cached part matrix by the figure's own placement.
// Usage: kit = F.CrowdKit.create(capacity); each frame kit.begin(); kit.add(person)...; kit.end().
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const PARTS = 14;
  const HEAD_SLOT = 6;
  /** Poses that cycle fast enough to need more phase buckets for a smooth stride. */
  const FAST = {
    walk: 1,
    run: 1,
    jog: 1,
    walkbag: 1,
    pedal: 1,
    hop: 1,
    walk_stoop: 1,
    push: 1,
    walk_hold: 1,
    walk_hold_kid: 1,
    carry: 1,
    guide: 1,
  };
  const bank = new Map();
  const tmp = {
    e: new THREE.Euler(),
    r: new THREE.Matrix4(),
    s: new THREE.Matrix4(),
    m: [],
  };
  for (let i = 0; i < 16; i += 1) tmp.m.push(new THREE.Matrix4());

  /** Matrix = translate(tx, ty, tz) x rotate(euler triple, order). */
  function local(out, t, rot, order) {
    tmp.e.set(rot[0], rot[1], rot[2], order || "XYZ");
    out.makeRotationFromEuler(tmp.e);
    return out.setPosition(t[0], t[1], t[2]);
  }

  /** Joint triple for a pose, falling back to the neutral stance and then zero. */
  function joint(P, name, d) {
    const parts = F.POSE_PARTS;
    return P[name] || (d ? parts.neutralFor(d) : parts.NEUTRAL)[name] || parts.ZERO;
  }

  /** World matrix of one child joint: parent x local(translation, rotation). */
  function child(parent, t, rot, order) {
    return new THREE.Matrix4().multiplyMatrices(parent, local(tmp.r, t, rot, order));
  }

  /** The joint chain of one arm (shoulder, elbow, wrist) hanging off the torso. */
  function armChain(torso, d, P, side) {
    const s = side === "L" ? 1 : -1;
    const up = child(torso, [s * d.shoulderX, d.shoulderY, 0], joint(P, "arm" + side, d));
    const fo = child(up, [0, -d.upperArm, 0], joint(P, "fore" + side, d), "YXZ");
    const ha = child(fo, [0, -d.forearm - 0.004, 0], joint(P, "hand" + side, d));
    return [up, fo, ha];
  }

  /** The joint chain of one leg (hip, knee) hanging off the hips. */
  function legChain(hips, d, P, side) {
    const s = side === "L" ? 1 : -1;
    const lg = child(hips, [s * d.legX, 0, 0], joint(P, "leg" + side));
    return [lg, child(lg, [0, -d.thigh, 0], joint(P, "knee" + side))];
  }

  /** A scale matrix applied after m (kids use the adult part geometry resized to the kid proportions). */
  function squash(m, x, y, z) {
    return new THREE.Matrix4().multiplyMatrices(m, tmp.s.makeScale(x, y, z));
  }

  let kidFit = null;
  /** How much smaller each kid body part is than the adult geometry it reuses (from the two dim sets). */
  function kidRatios() {
    if (kidFit) return kidFit;
    const a = F.CROWD_DIMS;
    const k = F.CROWD_KID_DIMS;
    const limb = k.limb / a.limb;
    kidFit = {
      limb,
      thigh: k.thigh / a.thigh,
      shin: k.shin / a.shin,
      upper: k.upperArm / a.upperArm,
      fore: k.forearm / a.forearm,
      torso: [k.torsoWB / a.torsoWB, k.torsoH / a.torsoH, k.torsoD / a.torsoD],
    };
    return kidFit;
  }

  const hatDims = new Map();
  /**
   * The crowd proportions for a prayer pose with a given fit ("hat" or "hat|skirt"): the sujud
   * solver needs the hat's outline (F.headContour) so a tudung, a songkok or a turned cap rests on
   * the floor, and a long skirt's deeper hem so it does not sink into the floor when kneeling.
   */
  function dimsFor(kid, fit) {
    const base = kid ? F.CROWD_KID_DIMS : F.CROWD_DIMS;
    if (!fit) return base;
    const key = fit + (kid ? ":kid" : "");
    if (hatDims.has(key)) return hatDims.get(key);
    const hat = hatOf(fit);
    const geo = F.crowdGeometries()["hat_" + hat];
    const d = Object.assign({}, base, {
      headContour: geo ? F.headContour(geo, hat === "cap") : null,
      kneelHalf: /\|skirt$/.test(fit) ? F.SKIRT_KNEEL_HALF : 0,
      longSkirt: /\|skirt$/.test(fit),
    });
    hatDims.set(key, d);
    return d;
  }

  /** The hat of a fit key ("cap|skirt" -> "cap"). */
  function hatOf(fit) {
    return fit ? fit.split("|")[0] : "none";
  }

  /**
   * The 14 part matrices (figure space) of a pose at a phase, flattened into a Float32Array. For the
   * prayer postures (F.POSES[name].capBack) the hat matters: a cap is worn peak-back and the sujud
   * bend makes room for the hat.
   */
  function evalPose(name, phase, kid, hat) {
    const fn = F.POSES[name] || F.POSES.idle;
    const d =
      fn.capBack || (hat && !fn.capBack && FAST[name])
        ? dimsFor(kid, hat)
        : kid
          ? F.CROWD_KID_DIMS
          : F.CROWD_DIMS;
    const P = fn(phase, d);
    const root = new THREE.Matrix4().makeScale(d.scale, d.scale, d.scale);
    root.setPosition(0, (P.rootY || 0) * d.scale, (P.rootZ || 0) * d.scale);
    const hips = child(root, [0, d.hipH, 0], joint(P, "hips"));
    const [lgL, knL] = legChain(hips, d, P, "L");
    const [lgR, knR] = legChain(hips, d, P, "R");
    const torso = child(hips, [0, d.hipBlockH, 0], joint(P, "torso"));
    const head = child(torso, [0, d.torsoH + d.neckH, 0], joint(P, "head"));
    head.multiply(tmp.s.makeScale(d.headScale, d.headScale, d.headScale));
    const aL = armChain(torso, d, P, "L");
    const aR = armChain(torso, d, P, "R");
    const arms = [aL[0], aR[0], aL[1], aR[1], aL[2], aR[2]]; // upper L/R, fore L/R, hand L/R
    const hatM = fn.capBack && hatOf(hat) === "cap" ? turned(head) : head;
    const body = [hips, lgL, lgR, knL, knR, torso];
    const fitted = kid ? kidSized(body, arms) : { body, arms };
    const list = fitted.body.concat([head, hatM], fitted.arms);
    const out = new Float32Array(PARTS * 16);
    list.forEach((m, i) => out.set(m.elements, i * 16));
    return out;
  }

  /**
   * The kid's body parts: the adult geometry resized (leg and arm lengths, torso size, limb thickness)
   * to the kid proportions. `body` = hips, legs (thigh L/R, shin L/R), torso; `arms` = upper L/R, fore L/R, hand L/R.
   */
  function kidSized(body, arms) {
    const r = kidRatios();
    const l = r.limb;
    const [hips, lgL, lgR, knL, knR, torso] = body;
    const t = r.torso;
    const sized = [
      hips,
      squash(lgL, l, r.thigh, l),
      squash(lgR, l, r.thigh, l),
      squash(knL, l, r.shin, l),
      squash(knR, l, r.shin, l),
      squash(torso, t[0], t[1], t[2]),
    ];
    const ratio = [r.upper, r.fore, 1];
    const sa = arms.map((m, i) => squash(m, l, ratio[Math.floor(i / 2)], l));
    return { body: sized, arms: sa };
  }

  /** A head matrix turned half round (a cap worn peak-back). */
  function turned(head) {
    return head.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI));
  }

  /** The fit key of an outfit for the prayer postures: its hat, and "|skirt" for a long skirt (cached). */
  function fitOf(o) {
    if (o._fit === undefined) o._fit = (o.head || "none") + (o.skirt ? "|skirt" : "");
    return o._fit;
  }

  const hatIds = new Map();
  /** A small integer per hat for the bank key (only the prayer postures depend on the hat). */
  function hatId(name, hat) {
    const fn = F.POSES[name];
    if (fn && !fn.capBack && FAST[name] && /\|skirt$/.test(hat || "")) return 63; // a skirt takes shorter steps
    if (!fn || !fn.capBack || !hat) return 0;
    if (!hatIds.has(hat)) hatIds.set(hat, hatIds.size + 1);
    return hatIds.get(hat);
  }

  /** How many phase buckets a pose gets (more for fast strides). */
  function bucketsFor(name) {
    return FAST[name] ? 24 : 20;
  }

  const poseIds = new Map();

  /** A small integer for a pose name (so the bank key is a number, not a string built per frame). */
  function poseId(name) {
    let id = poseIds.get(name);
    if (id === undefined) {
      id = poseIds.size;
      poseIds.set(name, id);
    }
    return id;
  }

  /** The cached part matrices for (pose, phase 0..1, kid, and the hat for the prayer postures). */
  function bankFor(name, phase, kid, hat) {
    const n = bucketsFor(name);
    const b = Math.floor((phase - Math.floor(phase)) * n) % n;
    const h = hatId(name, hat);
    const key = ((poseId(name) * 32 + b) * 2 + (kid ? 1 : 0)) * 64 + h;
    let m = bank.get(key);
    if (!m) {
      m = evalPose(name, (b + 0.5) / n, kid, h ? hat : null);
      bank.set(key, m);
    }
    return m;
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

  /** Linear [r, g, b] of a hex colour (instance colours multiply the white parts; sRGB like the cast). */
  function lin(hex) {
    const c = F.lin(hex);
    return [c.r, c.g, c.b];
  }

  /** Cache an outfit's instance colours on it (once). */
  function colours(o) {
    if (o._lin) return o._lin;
    const skin = lin(o.skin);
    const top = lin(o.top);
    const legs = lin(o.legs);
    o._lin = {
      skin,
      top,
      legs,
      sleeve: o.long ? top : skin,
      shin: o.shorts ? skin : legs,
      head: lin(o.headColour || "#141012"),
      bag: lin(o.bag),
      bike: lin(o.bike),
    };
    return o._lin;
  }

  /** Whether a grown-up man wears a beard (a stable pick from his outfit) and its tint (his hair, grey for elders). */
  function beardTint(o) {
    if (o._beard !== undefined) return o._beard;
    o._beard = null;
    if (o.female || o.kid) return null;
    let h = 11;
    const key = o.skin + o.legs + o.top + (o.head || "");
    for (let i = 0; i < key.length; i += 1) h = (h * 37 + key.charCodeAt(i)) % 9973;
    const hex =
      o.hair || (o.head === "hair" ? o.headColour : o.age === "elder" ? "#b9b6b0" : "#2a1c14");
    if (h % 100 < (o.age === "elder" ? 60 : 34)) o._beard = lin(hex);
    return o._beard;
  }

  /** Which of the shared faces (crowd-face.js) a person wears: a stable pick from their outfit. */
  function faceOf(o) {
    if (o._face === undefined) {
      let h = 7;
      const key = o.skin + o.top + o.legs;
      for (let i = 0; i < key.length; i += 1) h = (h * 31 + key.charCodeAt(i)) % 9973;
      o._face = h % F.CROWD_FACES;
    }
    return o._face;
  }

  /** Which mesh and colour each of the 14 part slots uses for an outfit (cached on the outfit). */
  function partTable(kit, o) {
    if (o._tbl && o._tblKit === kit) return o._tbl;
    o._tbl = partNames(o).map((n) => [n[0] ? kit.meshes[n[0]] : null, n[1]]);
    o._tblKit = kit;
    return o._tbl;
  }

  /** The mesh names and colours of the 14 part slots for an outfit. */
  function partNames(o) {
    const c = colours(o);
    const sk = o.skirt;
    const hat = o.head && o.head !== "none" ? "hat_" + o.head : null;
    return [
      ["hips", c.legs],
      [sk ? "skThigh" : "thigh", c.legs],
      [sk ? "skThigh" : "thigh", c.legs],
      [sk ? "skShin" : "shin", sk ? c.legs : c.shin],
      [sk ? "skShin" : "shin", sk ? c.legs : c.shin],
      ["torso", c.top],
      ["head", c.skin],
      [hat, c.head],
      ["upper", c.sleeve],
      ["upper", c.sleeve],
      ["fore", c.sleeve],
      ["fore", c.sleeve],
      ["hand", c.skin],
      ["hand", c.skin],
    ];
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

  /** The head mesh: its own copy of the geometry with a per-instance face index (`aFace`). */
  function makeHead(geo, mat, cap) {
    const g = geo.clone();
    const faces = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    faces.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aFace", faces);
    return makeMesh("head", g, mat, cap);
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
    placement(kit.g, p.x, p.y + 0.03, p.z, 0, 2 * r);
    push(kit.meshes.blobs, kit.g, IDENT, 0, ID);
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
      const geo = F.crowdGeometries();
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.75, // the same satin as the cast (humanoid-atlas.js): skin is one tone near and far
        metalness: 0,
      });
      if (envMap) {
        mat.envMap = envMap;
        mat.envMapIntensity = 0.2;
      }
      const group = new THREE.Group();
      group.name = "crowd";
      const meshes = {};
      const headMat = F.crowdHeadMaterial(mat);
      Object.keys(geo).forEach((k) => {
        const cap = Math.max(people * 2, 4);
        meshes[k] = k === "head" ? makeHead(geo[k], headMat, cap) : makeMesh(k, geo[k], mat, cap);
        group.add(meshes[k]);
      });
      meshes.blobs = makeBlobs(people);
      group.add(meshes.blobs);
      parent.add(group);
      return { group, meshes, material: mat, people, drawn: 0, g: new Float32Array(16) };
    },

    /** Start a frame: empty every mesh. */
    begin(kit) {
      Object.keys(kit.meshes).forEach((k) => (kit.meshes[k].count = 0));
      kit.drawn = 0;
      kit.g[3] = kit.g[7] = kit.g[11] = 0;
      kit.g[15] = 1;
    },

    /**
     * Add one figure to this frame.
     * @param {object} p { x, y, z, heading, scale, pose, phase, kid, outfit, prop }
     */
    add(kit, p) {
      if (kit.drawn >= kit.people) return false;
      const g = kit.g;
      placement(g, p.x, p.y, p.z, p.heading, p.scale, p.girth);
      const m = bankFor(p.pose, p.phase, p.kid, fitOf(p.outfit));
      const table = partTable(kit, p.outfit);
      for (let i = 0; i < PARTS; i += 1) {
        if (!table[i][0]) continue;
        const at = push(table[i][0], g, m, i * 16, table[i][1]);
        if (i === HEAD_SLOT) table[i][0].geometry.attributes.aFace.array[at] = faceOf(p.outfit);
      }
      const bt = kit.meshes.beard && beardTint(p.outfit);
      if (bt) push(kit.meshes.beard, g, m, HEAD_SLOT * 16, bt);
      addProp(kit, p, g, m, colours(p.outfit));
      addBlob(kit, p);
      kit.drawn += 1;
      return true;
    },

    /** Finish a frame: upload what changed and hide the meshes nobody uses. */
    end(kit) {
      Object.keys(kit.meshes).forEach(function (k) {
        const mesh = kit.meshes[k];
        const used = mesh.count > 0;
        mesh.visible = used;
        mesh.instanceMatrix.needsUpdate = used;
        mesh.instanceColor.needsUpdate = used;
        mesh.instanceMatrix.updateRange.count = mesh.count * 16;
        mesh.instanceColor.updateRange.count = mesh.count * 3;
        if (mesh.geometry.attributes.aFace) {
          mesh.geometry.attributes.aFace.needsUpdate = used;
          mesh.geometry.attributes.aFace.updateRange.count = mesh.count;
        }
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
    evalPose,
  };
  F.CrowdKit = CrowdKit;
})((window.KQ = window.KQ || {}));
