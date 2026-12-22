/* ============================================================================
 * FILE: villager-rig.js
 * PURPOSE: Builds a villager figure: F.build(spec) with `spec.villager` gives the game's own rig (same joints,
 *          same fields as every other figure) wearing ONE skinned mesh made by villager-mesh.js.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-3, AC-5, AC-6).
 * HOW IT WORKS: as Dani (dani-body.js), but every joint comes from the villager's own build, so an elder and a
 *   small girl each bend where their own body does. The rig's parts are measure-only slices (seats, beds and
 *   prayer rows measure them, nothing draws them). After a pose, two ankles set the feet on the ground.
 * DEPENDENCIES: THREE (r147), villager-kit-data.js, villager-builds.js, villager-mesh.js, villager-paint.js,
 *   build.js, animator.js. Must load after dani-look.js. Classic script. Dani's own files are not touched.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** Figure units to metres, as the other humanoids: props held in the hand keep their size. */
  const SCALE = 1.57;
  const HEAD_R = 0.105;
  /** The arms hang this far out from straight down at rest (rad). */
  const SPLAY = 0.1;
  /** How much of a skirt's depth behind the calves is left when its wearer sits. */
  const CALF_CLOTH = 0.35;
  /** While walking, a skirt hangs from the hips by up to the last share where it is this far (m) from the middle. */
  const HANG = [0.1, 0.24, 0.85];
  const HIDDEN_LAYER = 31;
  const ARM = /^(arm|fore|hand)/;
  const PARTS = "hips legL legR kneeL kneeR torso head armL armR foreL foreR handL handR".split(
    " ",
  );
  const JOINT_PARENT = {
    torso: "hips",
    head: "torso",
    leg: "hips",
    knee: "leg",
    foot: "knee",
    arm: "torso",
    fore: "arm",
    hand: "fore",
  };
  const X_AXIS = new THREE.Vector3(1, 0, 0);
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const Z_AXIS = new THREE.Vector3(0, 0, 1);
  /** Everything a look shares between figures: geometry, slices, joints. Keyed by spec id. */
  const made = new Map();

  // ---------- geometry ----------
  /** Colour of each zone of a look, as linear rgb; zones with their own picture stay white. */
  function tints(spec) {
    const h = Object.assign({ skin: spec.skin, ear: spec.skin }, spec.villager.hues);
    return F.VillagerKit.zones.map(function (z) {
      if (/^(face|top|sleeve|low|hat|white)$/.test(z)) return [1, 1, 1];
      const c = F.lin(h[z] || "#ffffff");
      return [c.r, c.g, c.b];
    });
  }

  /** How much brighter a strand of hair shows: a soft band of light under the crown, broken by locks. */
  function sheen(m, i) {
    const up = m.normal[i * 3 + 1];
    const turn = Math.atan2(m.position[i * 3], m.position[i * 3 + 2]);
    const band = Math.exp(-(((up - 0.55) / 0.24) ** 2));
    return 0.85 + band * (0.95 + 0.45 * Math.sin(turn * 9) * Math.sin(turn * 4 + 1));
  }

  /** The skinned geometry of a look in its T-pose (metres). */
  function geometryOf(spec, m) {
    const zones = F.VillagerKit.zones;
    const tint = tints(spec);
    const uv = new Float32Array(m.uv.length);
    const colour = new Float32Array(m.zone.length * 3);
    m.zone.forEach(function (z, i) {
      uv.set(F.VillagerPaint.place(zones[z], m.uv[i * 2], m.uv[i * 2 + 1]), i * 2);
      const k = (0.12 + 0.88 * m.light[i]) * (zones[z] === "hair" ? sheen(m, i) : 1);
      tint[z].forEach((v, c) => (colour[i * 3 + c] = v * k));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(m.position, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(m.normal, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.BufferAttribute(colour, 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(m.bones), 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(m.shares), 4, true));
    g.setIndex(m.index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.4);
    return g;
  }

  /** Only what posing and measuring need. */
  function bareGeometry(m) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(m.position, 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(m.bones), 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(m.shares), 4, true));
    g.setIndex(m.index);
    return g;
  }

  /** The rotation that takes a T-pose arm down to its rest (none for the other bones). */
  function restTurn(name) {
    const side = name.slice(-1) === "L" ? -1 : 1;
    return ARM.test(name) ? side * (Math.PI / 2 - SPLAY) : 0;
  }

  /** T-pose point (metres) to the bone's own space (figure units; the head node has its own scale). */
  function inverseOf(name, J, headScale) {
    const k = 1 / SCALE / (name === "head" ? headScale : 1);
    const j = name === "hips" ? [0, J.legL[1], J.hips[2]] : J[name];
    return new THREE.Matrix4()
      .makeRotationZ(restTurn(name))
      .multiply(new THREE.Matrix4().makeScale(k, k, k))
      .multiply(new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]));
  }

  /** The strongest bone of a vertex. */
  function mainBone(m, i) {
    let best = 0;
    for (let c = 1; c < 4; c += 1) if (m.shares[i * 4 + c] > m.shares[i * 4 + best]) best = c;
    return m.bones[i * 4 + best];
  }

  /** The body cut up by joint, each piece in its joint's space, for the code that measures parts. */
  function slices(m, inverses) {
    const names = F.VillagerKit.bones;
    const pts = names.map(() => []);
    const firm = names.map(() => []);
    const p = new THREE.Vector3();
    const used = new Set(m.index);
    used.forEach(function (i) {
      const b = mainBone(m, i);
      p.fromArray(m.position, i * 3).applyMatrix4(inverses[b]);
      pts[b].push(p.x, p.y, p.z);
      if (!m.hung[i]) firm[b].push(p.x, p.y, p.z);
    });
    const out = {};
    names.forEach(function (n, b) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts[b]), 3));
      g.userData.measureOnly = true;
      g.userData.firm = firm[b]; // without a skirt or robe: what a body can kneel on
      out[n] = g;
    });
    return out;
  }

  /**
   * The drawn body of a posed figure in its own space, every second vertex, by its strongest bone. Seats and beds
   * are fitted to this (seat-fit.js): a rigid slice reaches lower than the blended skin of a bent hip.
   */
  function drawnPoints(rig) {
    return fullSize(rig, () => measured(rig));
  }

  /** Measure a figure at its own size: someone who is just appearing is drawn at (almost) none. */
  function fullSize(rig, work) {
    const { scale } = rig.group;
    const now = scale.clone();
    if (now.x > 0.99) return work();
    scale.setScalar(1);
    rig.group.updateMatrixWorld(true);
    const out = work();
    scale.copy(now);
    rig.group.updateMatrixWorld(true);
    return out;
  }

  /** The points of drawnPoints, from the pose as it is. */
  function measured(rig) {
    const mesh = rig.villagerBody;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const names = F.VillagerKit.bones;
    const m = { bones: skinIndex.array, shares: skinWeight.array };
    const out = {};
    names.forEach((n) => (out[n] = []));
    rig.group.updateMatrixWorld(true);
    mesh.skeleton.update();
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 2) {
      mesh.boneTransform(i, p.fromBufferAttribute(position, i));
      out[names[mainBone(m, i)]].push([p.x, p.y, p.z]);
    }
    return out;
  }

  /** The sole in the side plane: [z, height] of the lowest point of eight slices of a foot. */
  function soleOf(m) {
    const foot = [];
    new Set(m.index).forEach(function (i) {
      const [x, y, z] = [0, 1, 2].map((c) => m.position[i * 3 + c]);
      if (x > 0 && y < 0.05) foot.push([z, y]);
    });
    foot.sort((a, b) => a[0] - b[0]);
    const n = Math.ceil(foot.length / 8);
    const out = [];
    for (let i = 0; i < foot.length; i += n)
      out.push(foot.slice(i, i + n).reduce((a, b) => (b[1] < a[1] ? b : a)));
    return out;
  }

  /** How far (m) the cloth reaches behind and in front of the shins. */
  function hemOf(m) {
    let r = 0;
    for (let i = 0; i < m.position.length; i += 3)
      if (m.position[i + 1] > 0.05 && m.position[i + 1] < 0.18)
        r = Math.max(r, Math.abs(m.position[i + 2] - 0.02));
    return r;
  }

  /** Half width of a head and its real size, for the poses that touch the face or the floor. */
  function headWidth(b) {
    const T = F.VillagerMesh;
    return 0.242 * T.table(T.KNOTS.head, b.headWide, 1.1);
  }

  /**
   * Where the hands rest when seated, from the hip joint (figure units): [height over the thigh, how far forward],
   * past the belly, so no hand sinks into a robe or a round middle.
   */
  function lapOf(parts, J) {
    const each = (g, f) => {
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i += 1) f(pos.getY(i), pos.getZ(i));
    };
    const thigh = (J.legL[1] - J.kneeL[1]) / SCALE;
    let [top, belly] = [0, 0];
    each(parts.legL, (y, z) => y < -0.3 * thigh && y > -0.9 * thigh && (top = Math.max(top, z)));
    each(parts.hips, (y, z) => y > 0 && (belly = Math.max(belly, z)));
    each(parts.torso, (y, z) => y < 0.06 && (belly = Math.max(belly, z)));
    return [top + 0.02, Math.max(thigh * 0.75, belly + 0.03)];
  }

  /** A long skirt while seated: the cloth behind the calves falls in instead of standing in the seat. */
  function seatedGeometry(L) {
    const g = L.geo.clone();
    const { position: p, skinIndex, skinWeight } = g.attributes;
    const m = { bones: skinIndex.array, shares: skinWeight.array };
    const z0 = L.J.kneeL[2] - 0.02;
    for (let i = 0; i < p.count; i += 1) {
      const shin = /^knee/.test(F.VillagerKit.bones[mainBone(m, i)]);
      if (shin && p.getZ(i) < z0) p.setZ(i, z0 + (p.getZ(i) - z0) * CALF_CLOTH);
    }
    return g;
  }

  /** How thick a shin is, as a share of the knee's height. */
  const SHIN_FRONT = 0.2;
  /** How far the cloth may stand out behind the thighs in a kneel, in the same measure. */
  const THIGH_BACK = 0.44;
  /**
   * A long skirt while kneeling: the cloth in front of the shins lies under them, and a wide hem behind the thighs
   * is sat on, so neither goes through the floor. How far (m) a point of the T-pose moves ahead.
   */
  function kneltShift(J, hung, y, z) {
    const [, knee, at] = J.kneeL;
    const front = at + knee * SHIN_FRONT;
    const back = at - knee * THIGH_BACK;
    const share = (v) => Math.max(0, Math.min(1, v));
    if (z < back && y > knee)
      return 0.7 * (back - z) * share((J.legL[1] - y) / (0.5 * (J.legL[1] - knee)));
    if (!hung || z <= front) return 0;
    return 0.95 * (front - z) * share((1.7 * knee - y) / (0.55 * knee));
  }

  /** The kneeling shape of a look with a skirt. */
  function kneltGeometry(L, m) {
    const g = L.geo.clone();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1)
      p.setZ(i, p.getZ(i) + kneltShift(L.J, m.hung[i], p.getY(i), p.getZ(i)));
    if (g.attributes.normal) smoothFold(L.geo, g); // the crowd's hidden bodies are only measured
    return g;
  }

  /** New light for the cloth a fold has moved: the mean normal of all corners that share a place. */
  function smoothFold(from, g) {
    const old = from.attributes.position;
    const own = g.attributes.normal.clone();
    g.computeVertexNormals();
    const n = g.attributes.normal;
    const sums = new Map();
    // the inside of a folded hem shares its places with the outside, but looks the other way
    const keyOf = (i) =>
      [old.getX(i), old.getY(i), old.getZ(i)].map((c) => c.toFixed(4)).join() +
      (own.getX(i) * old.getX(i) + own.getZ(i) * old.getZ(i) > 0);
    for (let i = 0; i < n.count; i += 1) {
      const key = keyOf(i);
      if (!sums.has(key)) sums.set(key, new THREE.Vector3());
      sums.get(key).add(v.fromBufferAttribute(n, i));
    }
    for (let i = 0; i < n.count; i += 1) {
      const moved = Math.abs(old.getZ(i) - g.attributes.position.getZ(i)) > 0.002;
      v.copy(sums.get(keyOf(i))).normalize();
      if (!moved) v.fromBufferAttribute(own, i);
      n.setXYZ(i, v.x, v.y, v.z);
    }
  }

  /**
   * A long skirt while walking: the further its hem stands from the shins, the more it hangs from the hips, so a
   * wide robe sways instead of dipping into the ground with the lower legs. Shares everything but the weights.
   */
  function strideGeometry(L, m) {
    const g = new THREE.BufferGeometry();
    Object.keys(L.geo.attributes).forEach((k) => g.setAttribute(k, L.geo.attributes[k]));
    g.setIndex(L.geo.index);
    g.boundingSphere = L.geo.boundingSphere;
    const names = F.VillagerKit.bones;
    const hips = names.indexOf("hips");
    const [bones, shares] = [new Uint8Array(m.bones), new Uint8Array(m.shares)];
    m.hung.forEach(function (on, i) {
      const [y, z] = [m.position[i * 3 + 1], m.position[i * 3 + 2]];
      if (!on || y > L.J.kneeL[1]) return;
      const reach = (Math.hypot(m.position[i * 3], z) - HANG[0]) / (HANG[1] - HANG[0]);
      const free = HANG[2] * Math.max(0, Math.min(1, reach));
      for (let c = 0; c < 4; c += 1)
        if (/^(knee|foot|leg)/.test(names[bones[i * 4 + c]]))
          toHips(bones, shares, i * 4, c, free, hips);
    });
    g.setAttribute("skinIndex", new THREE.BufferAttribute(bones, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(shares, 4, true));
    return g;
  }

  /** Give the share `free` of one bone's weight to the hips (into their slot, an empty one, or this one). */
  function toHips(bones, shares, at, c, free, hips) {
    const give = Math.round(shares[at + c] * free);
    if (!give) return;
    let to = -1;
    for (let k = 0; k < 4; k += 1) if (shares[at + k] && bones[at + k] === hips) to = k;
    for (let k = 0; k < 4 && to < 0; k += 1) if (!shares[at + k]) to = k;
    if (to < 0) to = c;
    if (to === c) return void (bones[at + c] = free > 0.5 ? hips : bones[at + c]);
    bones[at + to] = hips;
    shares[at + c] -= give;
    shares[at + to] += give;
  }

  /**
   * How a skirt is worn while walking, sitting and kneeling, per corner: the share its legs' weights give to the hips
   * (strideGeometry) and how far (m) the cloth behind the calves moves (seatedGeometry), and
   * the same for the kneel (kneltShift). For the crowd's shader.
   */
  F.villagerHang = function (m, J) {
    const names = F.VillagerKit.bones;
    const z0 = J.kneeL[2] - 0.02;
    return m.zone.map(function (_, i) {
      const [x, y, z] = [0, 1, 2].map((e) => m.position[i * 3 + e]);
      const reach = (Math.hypot(x, z) - HANG[0]) / (HANG[1] - HANG[0]);
      const free = m.hung[i] && y <= J.kneeL[1] ? Math.max(0, Math.min(1, reach)) * HANG[2] : 0;
      const calf = /^knee/.test(names[mainBone(m, i)]) && z < z0;
      const sat = calf ? (z0 - z) * (1 - CALF_CLOTH) : 0;
      return [free, sat, kneltShift(J, m.hung[i], y, z)];
    });
  };

  /** Everything shared by the figures of one look. */
  function look(spec) {
    if (made.has(spec.id)) return made.get(spec.id);
    const build = F.VillagerBuilds[spec.villager.build];
    const ready = spec.villager.mesh; // a crowd body, already thinned (crowd-body.js): posed and measured, never drawn
    const mesh = ready || F.VillagerMesh.compose(build, spec.villager.wear);
    const J = F.VillagerMesh.joints(build);
    const headScale = headWidth(build) / SCALE / HEAD_R;
    const inverses = F.VillagerKit.bones.map((n) => inverseOf(n, J, headScale));
    const L = { J, headScale, inverses, geo: ready ? bareGeometry(mesh) : geometryOf(spec, mesh) };
    L.parts = slices(mesh, inverses);
    L.sole = soleOf(mesh);
    L.hemR = hemOf(mesh) / SCALE;
    L.lap = lapOf(L.parts, J);
    L.seated = spec.skirt ? seatedGeometry(L) : L.geo;
    L.stride = spec.skirt ? strideGeometry(L, mesh) : L.geo;
    L.knelt = spec.skirt ? kneltGeometry(L, mesh) : L.geo;
    L.contour = F.headContour(L.parts.head, false);
    made.set(spec.id, L);
    return L;
  }

  // ---------- the rig ----------
  /** The measurements the poses read (figure units), from the joints. */
  function dimsOf(spec, L) {
    const J = L.J;
    const u = (v) => v / SCALE;
    const len = (a, b) => u(Math.hypot(J[a][0] - J[b][0], J[a][1] - J[b][1]));
    const d = F.humanDims({ id: spec.id, proportion: "chibi" });
    return Object.assign(d, {
      scale: SCALE,
      human: true,
      folk: true,
      ankleH: u(J.footL[1]),
      toe: u(L.sole[L.sole.length - 1][0] - J.footL[2]),
      heel: u(J.footL[2] - L.sole[0][0]),
      hemR: L.hemR,
      proportion: "villager",
      neckH: 0.004,
      thigh: u(J.legL[1] - J.kneeL[1]),
      shin: u(J.kneeL[1]),
      legX: u(J.legL[0]),
      hipH: u(J.legL[1]),
      hipBlockH: u(J.torso[1] - J.legL[1]),
      torsoH: u(J.head[1] - J.torso[1]) - 0.004,
      shoulderX: u(J.armL[0]),
      shoulderY: u(J.armL[1] - J.torso[1]),
      upperArm: len("armL", "foreL"),
      forearm: len("foreL", "handL") - 0.004,
      headScale: L.headScale,
      armOut: spec.villager.armOut === undefined ? 0.06 : spec.villager.armOut,
      tall: F.VillagerBuilds[spec.villager.build].y[6],
      lap: L.lap,
      ankles: true,
      brow: [0.15, 0.102],
      cross: { lift: -1.15, spread: 0.5, fold: 2.35, yaw: 0.9 },
      kneelHalf: 0,
      longSkirt: Boolean(spec.skirt),
      headContour: L.contour,
    });
  }

  /** Where a joint sits in its parent's rest space (figure units). */
  function placeOf(name, L) {
    const kind = name.replace(/[LR]$/, "");
    const side = kind === name ? "" : name.slice(-1);
    const from = JOINT_PARENT[kind] + (/^(leg|arm|torso|head)$/.test(kind) ? "" : side);
    const at = new THREE.Vector3().fromArray(L.J[name]);
    const base = from === "hips" ? [0, L.J.legL[1], L.J.hips[2]] : L.J[from];
    at.sub(new THREE.Vector3().fromArray(base)).multiplyScalar(1 / SCALE);
    return at.applyAxisAngle(Z_AXIS, restTurn(from));
  }

  /** One joint: a mesh that only carries a slice to measure. */
  function joint(rig, name, parent, L) {
    const o = new THREE.Mesh(L.parts[name], rig.material);
    o.name = name;
    o.castShadow = true;
    o.layers.set(HIDDEN_LAYER);
    o.position.copy(placeOf(name, L));
    parent.add(o);
    rig[name] = o;
    return o;
  }

  /** The joints of a figure, with a hold point in each hand. */
  function skeletonOf(rig, L) {
    const d = rig.dims;
    rig.root = new THREE.Group();
    rig.root.name = "root";
    rig.root.scale.setScalar(SCALE);
    rig.group.add(rig.root);
    rig.hips = new THREE.Mesh(L.parts.hips, rig.material);
    rig.hips.name = "hips";
    rig.hips.castShadow = true;
    rig.hips.layers.set(HIDDEN_LAYER);
    rig.hips.position.set(0, d.hipH, L.J.hips[2] / SCALE);
    rig.root.add(rig.hips);
    joint(rig, "torso", rig.hips, L);
    joint(rig, "head", rig.torso, L).scale.setScalar(L.headScale);
    ["L", "R"].forEach(function (s) {
      joint(rig, "leg" + s, rig.hips, L);
      joint(rig, "knee" + s, rig["leg" + s], L);
      joint(rig, "foot" + s, rig["knee" + s], L);
      joint(rig, "arm" + s, rig.torso, L);
      joint(rig, "fore" + s, rig["arm" + s], L).rotation.order = "YXZ";
      const hand = joint(rig, "hand" + s, rig["fore" + s], L);
      rig["hold" + s] = new THREE.Group();
      rig["hold" + s].name = "hold" + s;
      rig["hold" + s].position.set(0, -0.045, 0.004);
      hand.add(rig["hold" + s]);
    });
    rig.accessory = new THREE.Mesh(emptyPiece(), rig.material);
    rig.accessory.name = "headPiece";
    rig.accessory.layers.set(HIDDEN_LAYER);
    rig.head.add(rig.accessory);
  }

  /** The head piece is part of the mesh: the rig's own one has nothing to draw or to measure. */
  function emptyPiece() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.1, 0], 3));
    g.setIndex([]);
    g.userData.measureOnly = true;
    return g;
  }

  /** The satin material with the look's picture; each figure has its own, so faces are its own too. */
  function material(spec) {
    if (spec.villager.mesh) return new THREE.MeshBasicMaterial();
    const map = new THREE.CanvasTexture(F.VillagerPaint.paint(spec, "happy"));
    map.encoding = THREE.sRGBEncoding;
    map.anisotropy = 4;
    const mat = new THREE.MeshPhysicalMaterial({
      map,
      vertexColors: true,
      roughness: 0.7,
      metalness: 0,
    });
    mat.envMapIntensity = 0.2;
    if (F.humanEnv) mat.envMap = F.humanEnv;
    mat.name = "kq-villager";
    return mat;
  }

  /** The one mesh that is drawn; its shadow follows the parts' flags, as a merged rig's does. */
  function skin(rig, L) {
    const mesh = new THREE.SkinnedMesh(L.geo, rig.material);
    mesh.name = "villagerBody";
    mesh.castShadow = mesh.receiveShadow = true;
    rig.group.add(mesh);
    const bones = F.VillagerKit.bones.map((n) => rig[n]);
    mesh.bind(new THREE.Skeleton(bones, L.inverses), new THREE.Matrix4());
    const parts = PARTS.map((k) => rig[k]);
    mesh.onBeforeRender = () => (mesh.castShadow = parts.some((o) => o.castShadow));
    // already one draw: F.mergeRig and F.refreshRig find nothing left to do
    const last = parts.concat(parts).map(() => null);
    rig.merged = { group: rig.group, rig, parts, mesh, last, old: null };
    return mesh;
  }

  /** Build a villager (same return as F.build). */
  function buildVillager(spec) {
    const L = look(spec);
    const group = new THREE.Group();
    group.name = "figure-" + spec.id;
    const rig = { spec, group, dims: dimsOf(spec, L), material: material(spec), faceSpec: spec };
    rig.villager = L;
    rig.villagerSpec = spec;
    rig.expression = "happy";
    skeletonOf(rig, L);
    rig.hipsStand = L.parts.hips;
    rig.hipsSeated = null;
    rig.shinSeated = null;
    rig.shinStand = [L.parts.kneeL, L.parts.kneeR];
    rig.measureFeet = L.parts;
    rig.headSpec = spec.head;
    rig.villagerBody = skin(rig, L);
    rig.drawnPoints = () => drawnPoints(rig);
    group.userData.rig = rig;
    F.pose(rig, "idle", 0, 1);
    return group;
  }

  const plainBuild = F.build;
  F.build = function (spec) {
    const s = typeof spec === "string" ? F.CAST[spec] : spec;
    return s && s.villager ? buildVillager(s) : plainBuild(s);
  };

  const plainExpression = F.setExpression;
  /** A villager's face is a cell of its own picture. */
  F.setExpression = function (rig, name) {
    if (!rig.villager) return plainExpression(rig, name);
    if (rig.expression === name || (F.EXPRESSIONS.indexOf(name) === -1 && name !== "blink"))
      return false;
    rig.expression = name;
    const { map } = rig.villagerBody.material;
    F.VillagerPaint.paintFace(map.image, rig.villagerSpec, name);
    map.needsUpdate = true;
    return true;
  };

  // ---------- the feet ----------
  /** Ankle angle (rad) where the sole is not meant for the ground: toes tucked, or the instep down. */
  const ANKLE = {
    lie: 0,
    sujud: 1.2,
    sit_cross: 0.8,
    julus: 1.2,
    salam_r: 1.2,
    salam_l: 1.2,
    doa: 1.2,
  };
  const DOWN = /^(sujud|julus|salam_[rl]|doa|sit_cross)$/;
  const GROUNDED = /^(idle|walk|carry|wave|talk|eat_stand|wudu_\w+|takbir|qiyam|ruku|itidal)$/;
  const v = new THREE.Vector3();
  const m4 = new THREE.Matrix4();

  /** Height (m) of the lowest point of a sole above the figure's origin. */
  function soleHeight(rig, side) {
    const { J, sole } = rig.villager;
    const chain = [rig["foot" + side], rig["knee" + side], rig["leg" + side], rig.hips, rig.root];
    chain.forEach((o) => o.updateMatrix());
    return sole.reduce(function (low, p) {
      v.set(0, (p[1] - J.footL[1]) / SCALE, (p[0] - J.footL[2]) / SCALE);
      chain.forEach((o) => v.applyMatrix4(o.matrix));
      return Math.min(low, v.y);
    }, Infinity);
  }

  /** Radius (m) of a bare knee, for a leg whose own skin is not there because a skirt hides it. */
  const KNEE = 0.05;

  /**
   * Height (m) of the lowest point of the shins and feet above the figure's origin (a kneel). `firm` leaves out the
   * cloth of a skirt or robe: it folds under the knees and does not lift the body.
   */
  function kneelHeight(rig, firm) {
    let low = Infinity;
    ["kneeL", "footL", "kneeR", "footR"].forEach(function (k) {
      const g = rig.villager.parts[k];
      const pts = firm ? g.userData.firm : g.attributes.position.array;
      m4.identity();
      for (let o = rig[k]; o !== rig.group; o = o.parent) {
        o.updateMatrix();
        m4.premultiply(o.matrix);
      }
      if (firm && k.startsWith("knee")) low = Math.min(low, m4.elements[13] - KNEE);
      for (let i = 0; i < pts.length; i += 12)
        low = Math.min(low, v.fromArray(pts, i).applyMatrix4(m4).y);
    });
    return Number.isFinite(low) ? low : 0;
  }

  /** The two ankles after a pose, then the body's height so the lower sole (or the shins) rests. */
  function setFeet(rig, name, w, phase) {
    if (OWN_FEET[name]) {
      const P = OWN_FEET[name](phase || 0, rig.dims);
      ["L", "R"].forEach(function (s) {
        const r = rig["foot" + s].rotation;
        r.x += (P["foot" + s][0] - r.x) * w;
      });
      return;
    }
    ["L", "R"].forEach(function (s) {
      const pitch = rig.hips.rotation.x + rig["leg" + s].rotation.x + rig["knee" + s].rotation.x;
      const flat = -Math.max(-0.32, Math.min(0.5, pitch));
      const r = rig["foot" + s].rotation;
      r.x += ((ANKLE[name] === undefined ? flat : ANKLE[name]) - r.x) * w;
    });
    if (DOWN.test(name)) rig.root.position.y -= kneelHeight(rig, name !== "sit_cross") * w;
    else if (GROUNDED.test(name))
      rig.root.position.y -= Math.min(soleHeight(rig, "L"), soleHeight(rig, "R")) * w;
  }

  // ---------- the palms in the prayer ----------
  /**
   * How a hand lies, as turns of the T-pose hand (palm down, fingers out to the side; left hand, the right one
   * mirrors it): `roll` about the fingers, then `yaw` about the upright, then `pitch` tips the fingers down.
   * Qiyam: across the body, palm to the chest. Ruku: over the knees, fingers down. Sujud: flat on the mat, fingers
   * forward. Julus and salam: flat on the thighs, which slope down a little. Doa: tilted
   * back so the palms look up at the face, their little fingers together like a cup.
   */
  const AHEAD = -Math.PI / 2;
  const ON_THIGH = { roll: 0, yaw: AHEAD, pitch: 0.32 };
  const CUPPED = { roll: Math.PI + 0.3, yaw: AHEAD, pitch: -0.78 };
  const PALMS = {
    qiyam: { roll: AHEAD, yaw: -Math.PI, pitch: 0 },
    ruku: { roll: 0, yaw: AHEAD, pitch: 1.35 },
    sujud: { roll: 0, yaw: AHEAD, pitch: 0 },
    julus: ON_THIGH,
    salam_r: ON_THIGH,
    salam_l: ON_THIGH,
    doa: CUPPED,
    sit_doa: CUPPED,
    dua_stand: CUPPED,
  };
  const ARM_CHAIN = ["root", "hips", "torso", "arm", "fore"];
  const [turn, up, flat] = [0, 1, 2].map(() => new THREE.Quaternion());

  /** Turn both wrists so the palms face down onto the mat or the thighs, whatever the arms had to do. */
  function setPalms(rig, name, w) {
    const P = PALMS[name];
    if (!P) return;
    [
      ["L", 1],
      ["R", -1],
    ].forEach(function ([s, side]) {
      up.identity();
      ARM_CHAIN.forEach((k) => up.multiply(rig[/^(arm|fore)$/.test(k) ? k + s : k].quaternion));
      flat.setFromAxisAngle(X_AXIS, P.pitch);
      flat.multiply(turn.setFromAxisAngle(Y_AXIS, side * P.yaw));
      flat.multiply(turn.setFromAxisAngle(X_AXIS, P.roll));
      flat.multiply(turn.setFromAxisAngle(Z_AXIS, -restTurn("hand" + s)));
      rig["hand" + s].quaternion.slerp(up.invert().multiply(flat), w);
    });
  }

  /** The postures in which the hands rest on the figure itself, and the one each is fitted in. */
  const RESTS = {
    qiyam: "qiyam",
    julus: "julus",
    salam_r: "julus",
    salam_l: "julus",
    ruku: "ruku",
  };
  ["doa", "sit_doa", "dua_stand"].forEach((k) => (RESTS[k] = k));
  /** The hands lie this far (m) off the cloth: they touch it, and the cloth may breathe. */
  const TOUCH = 0.004;
  /** A hand from wrist to fingertips (m), and how steeply it lies on the thigh. */
  const HAND_LONG = 0.13;
  const SLOPE = Math.tan(ON_THIGH.pitch);

  /** The highest (axis 1) or foremost (axis 2) drawn point of some bones near a spot (m). */
  function surface(points, bones, axis, near) {
    let most = -Infinity;
    bones.forEach((b) =>
      points[b].forEach(function (q) {
        if (near(q) && q[axis] > most) most = q[axis];
      }),
    );
    return most;
  }

  /** Where the left hand is, with some turns added to the arm: its middle x, its lowest y, its rearmost z (m). */
  function handAt(rig, name, base, fit) {
    rig.armL.rotation.copy(base.arm);
    rig.foreL.rotation.copy(base.fore);
    rig.armL.rotation.x += fit[0];
    rig.foreL.rotation.x += fit[1];
    rig.foreL.rotation.y += fit[2];
    setPalms(rig, name, 1);
    rig.armL.updateMatrixWorld(true);
    const pos = rig.villager.parts.handL.attributes.position;
    m4.copy(rig.group.matrixWorld).invert().multiply(rig.handL.matrixWorld);
    const out = [0, Infinity, Infinity];
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m4);
      out[0] += v.x / pos.count;
      out[1] = Math.min(out[1], v.y);
      out[2] = Math.min(out[2], v.z);
    }
    return out;
  }

  /** Doa: the hands side by side in front of the chest: [x as a share of the shoulder's, below it, off the chest]. */
  const CUP = [0.25, 0.17, 0.07];
  /** Where the hands are held in doa (as handAt). */
  function cupSpot(rig, points) {
    const chest = rig.group.worldToLocal(rig.armL.getWorldPosition(new THREE.Vector3()));
    const y = chest.y - CUP[1];
    const near = (q) => Math.abs(q[0]) < 0.1 && Math.abs(q[1] - y) < 0.06;
    const front = surface(points, ["hips", "torso"], 2, near);
    const off = Number.isFinite(front) ? front : chest.z + 0.1;
    return [rig.villager.J.armL[0] * CUP[0], y, off + CUP[2]];
  }

  /** Ruku: the palms on the kneecaps, the fingers below them. */
  function kneeSpot(rig, points) {
    const knee = rig.group.worldToLocal(rig.kneeL.getWorldPosition(new THREE.Vector3()));
    const frontOf = (low, high) =>
      surface(points, ["hips", "torso", "legL", "kneeL"], 2, function (q) {
        const up = q[1] - knee.y;
        return Math.abs(q[0] - knee.x) < 0.07 && up > low && up < high;
      });
    const front = frontOf(-0.08, 0.08);
    // a round thigh or an apron over the knee: the forearm goes round it, so the hand comes forward a little
    const over = Math.min(frontOf(0.08, 0.16) - 0.045, front + 0.03);
    const z = Number.isFinite(front) ? Math.max(front, over) : knee.z + 0.08;
    return [knee.x, knee.y - 0.05, z - 0.006]; // the thumb and the heel of the hand reach round the knee
  }

  /** Where the hand should rest (as handAt), read off the drawn body. */
  function restSpot(rig, name, now) {
    const points = rig.drawnPoints();
    if (PALMS[name] === CUPPED) return cupSpot(rig, points);
    if (name === "ruku") return kneeSpot(rig, points);
    const [x, y] = now;
    const J = rig.villager.J;
    if (name === "qiyam") {
      const near = (q) => Math.abs(q[0]) < 0.1 && q[1] > y - 0.02 && q[1] < y + 0.1;
      const front = surface(points, ["hips", "torso"], 2, near);
      return [x, y, Number.isFinite(front) ? front + TOUCH : now[2]];
    }
    const side = 0.3 * J.legL[0] + 0.7 * J.armL[0]; // the outer half: the forearm clears the waist
    const beside = (q) => Math.abs(q[0] - side) < 0.05;
    const hip = rig.group.worldToLocal(rig.legL.getWorldPosition(new THREE.Vector3()));
    // on the thigh, past the belly
    const belly = surface(points, ["hips", "torso"], 2, (q) => beside(q) && q[1] > hip.y + 0.08);
    const low = (q) => beside(q) && q[1] < hip.y + 0.06;
    const knee = surface(points, ["hips", "legL", "kneeL"], 2, low);
    // the wrist on the thigh, before the belly; the fingers end at the knee unless a big belly pushes them on
    const thigh = hip.z + 0.4 * (J.legL[1] - J.kneeL[1]);
    const z = Math.max(Math.min(Math.max(thigh, belly - 0.02), knee - 0.1), belly - 0.055);
    // the palm slopes to the fingertips: the lowest it can lie without a corner of the lap coming through
    const tip = z + HAND_LONG;
    const lap = ["hips", "legL", "kneeL"].flatMap((b) => points[b]);
    const top = lap
      .filter((q) => low(q) && q[1] > hip.y - 0.12 && q[2] > z && q[2] < tip)
      .reduce((most, q) => Math.max(most, q[1] - (tip - q[2]) * SLOPE), -Infinity);
    return [side, Number.isFinite(top) ? top + TOUCH : y, z];
  }

  /** Solve three equations by Cramer's rule: the columns a, b, c and the right-hand side r. */
  function solve3(a, b, c, r) {
    const det = (p, q, s) =>
      p[0] * (q[1] * s[2] - q[2] * s[1]) -
      q[0] * (p[1] * s[2] - p[2] * s[1]) +
      s[0] * (p[1] * q[2] - p[2] * q[1]);
    const d = det(a, b, c);
    return [det(r, b, c) / d, det(a, r, c) / d, det(a, b, r) / d];
  }

  /** One damped least squares step of the arm towards a spot, from a fit; `off` = what is missing. */
  function reachStep(rig, name, base, fit, at, off) {
    const h = 0.02;
    const J = [0, 1, 2].map(function (k) {
      const more = fit.map((f, e) => (e === k ? f + h : f));
      return handAt(rig, name, base, more).map((c, e) => (c - at[e]) / h);
    });
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const N = J.map((p, r) => J.map((q, c) => dot(p, q) + (r === c ? 0.0015 : 0)));
    const right = J.map((p) => dot(p, off));
    return solve3(N[0], N[1], N[2], right);
  }

  /** The turns of shoulder, elbow and forearm that bring the hand nearest to a spot, and how far it still is (m). */
  function reachFrom(rig, name, base, to, start) {
    let best = { fit: start, miss: Infinity };
    let fit = start;
    for (let i = 0; i < 14; i += 1) {
      const at = handAt(rig, name, base, fit);
      const off = to.map((c, e) => c - at[e]);
      const miss = Math.hypot(...off);
      if (miss < best.miss) best = { fit, miss };
      if (miss < 0.002) break;
      const step = reachStep(rig, name, base, fit, at, off);
      fit = fit.map(function (f, k) {
        const t = Math.max(-0.35, Math.min(0.35, step[k]));
        return Math.max(-1.3, Math.min(1.3, f + t));
      });
    }
    return best;
  }

  /** As reachFrom, from the pose as it is and, when that falls short, from a bent and from a straighter arm. */
  function reachSpot(rig, name, base, to) {
    let best = { fit: [0, 0, 0], miss: Infinity };
    [
      [0, 0, 0],
      [0.5, -0.8, 0],
      [-0.5, 0.6, 0],
    ].forEach(function (start) {
      if (best.miss < 0.01) return;
      const got = reachFrom(rig, name, base, to, start);
      if (got.miss < best.miss) best = got;
    });
    return best.fit;
  }

  /** Once per look: how much the arms turn so both hands rest on the thighs, or on the chest, as it is drawn. */
  function fitRest(rig, name, phase) {
    const fits = (rig.villager.rests = rig.villager.rests || {});
    if (fits[name]) return;
    fits[name] = fullSize(rig, () => measureRest(rig, name, phase));
  }

  /** The turns of the arms for fitRest, from the pose as it is drawn. */
  function measureRest(rig, name, phase) {
    plainPose(rig, name, phase, 1);
    setPalms(rig, name, 1);
    setFeet(rig, name, 1, phase);
    const base = { arm: rig.armL.rotation.clone(), fore: rig.foreL.rotation.clone() };
    rig.group.updateMatrixWorld(true);
    const to = restSpot(rig, name, handAt(rig, name, base, [0, 0, 0]));
    return reachSpot(rig, name, base, to);
  }

  /** Turn both arms by a fit. */
  function turnArms(rig, fit, w) {
    ["L", "R"].forEach(function (s) {
      rig["arm" + s].rotation.x += fit[0] * w;
      rig["fore" + s].rotation.x += fit[1] * w;
      rig["fore" + s].rotation.y += (s === "L" ? fit[2] : -fit[2]) * w;
    });
  }

  /** The gaits bring their own ankles and height (gait-folk.js). */
  const OWN_FEET = { walk: F.folkWalk, run: F.folkRun };

  const plainPose = F.pose;
  /** The lowest of some of a joint's vertices, or of its [y, z] outline, above the figure's origin. */
  function lowestOf(rig, key, outline) {
    const pos = rig.villager.parts[key].attributes.position;
    const n = outline ? outline.length : Math.ceil(pos.count / 3);
    m4.identity();
    for (let o = rig[key]; o !== rig.group; o = o.parent) {
      o.updateMatrix();
      m4.premultiply(o.matrix);
    }
    let low = Infinity;
    for (let i = 0; i < n; i += 1) {
      if (outline) v.set(0, outline[i][0], outline[i][1]);
      else v.fromBufferAttribute(pos, i * 3);
      low = Math.min(low, v.applyMatrix4(m4).y);
    }
    return low;
  }

  /**
   * Fit the prostration to the drawn body, once per look and hat: how far the hips move to rest the real shins
   * (cloth, shoes), and what the solver must be told so the forehead and the palms come to rest on the floor.
   */
  function fitKneel(rig, phase) {
    const fits = (rig.villager.kneels = rig.villager.kneels || new Map());
    const { headContour } = rig.dims;
    if (!fits.has(headContour)) {
      const fit = (rig.dims.kneel = { hip: 0, head: 0, palm: 0 });
      for (let i = 0; i < 12; i += 1) {
        plainPose(rig, "sujud", phase, 1);
        setPalms(rig, "sujud", 1);
        rig.footL.rotation.x = rig.footR.rotation.x = ANKLE.sujud;
        const down = kneelHeight(rig, true);
        rig.root.position.y -= down;
        const head = Math.min(lowestOf(rig, "head"), lowestOf(rig, "head", headContour));
        fit.palm -= (lowestOf(rig, "handL") - REST) * 0.6;
        fit.head += (head - REST) * 0.45;
        fit.hip = -down;
      }
      fits.set(headContour, fit);
    }
    rig.dims.kneel = fits.get(headContour);
  }
  /** Forehead and palms rest this high (m): the thickness of a mat. */
  const REST = 0.006;

  F.pose = function (rig, name, phase01, weight) {
    if (rig.villager) {
      const fn = F.POSES[name];
      if (weight === undefined || weight >= 0.5)
        F.villagerCapOff(rig, rig.helmet || (fn && fn.capBack));
      if (name === "sujud") fitKneel(rig, phase01);
      if (RESTS[name]) fitRest(rig, RESTS[name], phase01);
    }
    plainPose(rig, name, phase01, weight);
    if (!rig.villager) return;
    const seated = rig.legL.rotation.x < -1.2 && rig.kneeL.rotation.x > 1 && !DOWN.test(name);
    const L = rig.villager;
    if (DOWN.test(name) && name !== "sit_cross") rig.villagerBody.geometry = L.knelt;
    else rig.villagerBody.geometry = seated ? L.seated : OWN_FEET[name] ? L.stride : L.geo;
    const w = weight === undefined ? 1 : Math.max(0, Math.min(1, weight));
    if (RESTS[name]) turnArms(rig, rig.villager.rests[RESTS[name]], w);
    setPalms(rig, name, w);
    setFeet(rig, name, w, phase01);
  };

  /** Take the joints' slices, the mesh and the measures of a look onto a rig of the same build. */
  function putOn(rig, L, spec) {
    rig.villager = L;
    rig.villagerBody.geometry = L.geo;
    PARTS.concat(["footL", "footR"]).forEach((k) => (rig[k].geometry = L.parts[k]));
    rig.hipsStand = L.parts.hips;
    rig.shinStand = [L.parts.kneeL, L.parts.kneeR];
    rig.measureFeet = L.parts;
    rig.dims.longSkirt = Boolean(spec.skirt);
    rig.dims.headContour = L.contour;
    rig.dims.lap = L.lap;
    rig.dims.hemR = L.hemR;
    rig._seatSil = null; // seat-fit.js measures the new clothes
  }

  /** Put another look of the same person on a figure: the joints stay, the mesh and the picture change. */
  F.wearVillager = function (rig, spec) {
    putOn(rig, look(spec), spec);
    rig.spec = rig.faceSpec = rig.villagerSpec = spec;
    rig.headSpec = spec.head;
    rig.expression = "happy";
    rig.capOff = false;
    rig.material.map.image = F.VillagerPaint.paint(spec, "happy");
    rig.material.map.needsUpdate = true;
  };

  // ---------- a cap in prayer ----------
  /** The same look without its peaked cap or straw hat: the hair under it shows. */
  function bareSpec(spec) {
    const cut = spec.female ? "bob" : "mop";
    const wear = spec.villager.wear
      .filter((w) => !BRIM.test(w))
      .map((w) => (w === "underhat" ? cut : w));
    const id = spec.id + "~bare";
    return Object.assign({}, spec, { id, villager: Object.assign({}, spec.villager, { wear }) });
  }
  const BRIM = /^(cap|sunhat)$/;

  /** Take a hat with a brim off (the prayer postures, a helmet) or put it back on; nothing for any other head. */
  F.villagerCapOff = function (rig, off) {
    const spec = rig.villagerSpec;
    if (!spec || Boolean(off) === Boolean(rig.capOff)) return;
    if (!spec.villager.wear || !spec.villager.wear.some((w) => BRIM.test(w))) return;
    rig.capOff = Boolean(off);
    putOn(rig, look(off ? bareSpec(spec) : spec), spec);
  };

  // ---------- the heroes: a villager's body on a rig that is already there ----------
  /** Hero looks kept ready: trying on a whole wardrobe must not keep every one of them. */
  const KEEP = 8;
  const heroIds = [];

  /** Remember a hero look as the newest and forget the oldest. */
  function keepLook(id) {
    const at = heroIds.indexOf(id);
    if (at !== -1) heroIds.splice(at, 1);
    heroIds.push(id);
    while (heroIds.length > KEEP) {
      const old = heroIds.shift();
      [old, old + "~bare"].forEach(function (k) {
        const L = made.get(k);
        if (L) [L.geo, L.seated, L.stride, L.knelt].forEach((g) => g.dispose());
        made.delete(k);
      });
    }
  }

  /** Every joint of the rig to where a build has it. */
  function placeJoints(rig, L) {
    rig.root.scale.setScalar(SCALE);
    rig.hips.position.set(0, rig.dims.hipH, L.J.hips[2] / SCALE);
    ["torso", "head"].forEach((k) => rig[k].position.copy(placeOf(k, L)));
    rig.head.scale.setScalar(L.headScale);
    ["L", "R"].forEach(function (s) {
      if (!rig["foot" + s]) {
        rig["foot" + s] = new THREE.Group();
        rig["foot" + s].name = "foot" + s;
        rig["knee" + s].add(rig["foot" + s]);
      }
      ["leg", "knee", "foot", "arm", "fore", "hand"].forEach((k) =>
        rig[k + s].position.copy(placeOf(k + s, L)),
      );
    });
  }

  /** The drawn mesh of a hero, made once and bound to the joints the rig has now. */
  function heroMesh(rig, spec, L) {
    const bones = F.VillagerKit.bones.map((n) => rig[n]);
    if (!rig.kitBody) {
      const mesh = new THREE.SkinnedMesh(L.geo, material(spec));
      mesh.name = "heroKitBody";
      mesh.castShadow = mesh.receiveShadow = true;
      rig.group.add(mesh);
      const parts = PARTS.map((k) => rig[k]);
      mesh.onBeforeRender = () => (mesh.castShadow = parts.some((o) => o.castShadow));
      rig.kitBody = mesh;
    }
    rig.kitBody.visible = true;
    rig.group.add(rig.kitBody);
    if (rig.kitBody.skeleton) rig.kitBody.skeleton.dispose(); // its bone texture on the graphics card
    rig.kitBody.bind(new THREE.Skeleton(bones, L.inverses), new THREE.Matrix4());
    return rig.kitBody;
  }

  /** Dress a hero's rig in a villager look, whatever body it has now (hero-wear.js). */
  F.wearKit = function (rig, spec) {
    const L = look(spec);
    keepLook(spec.id);
    const d = dimsOf(spec, L);
    Object.keys(rig.dims).forEach((k) => delete rig.dims[k]);
    Object.assign(rig.dims, d);
    rig.villagerSpec = spec;
    rig.capOff = false;
    placeJoints(rig, L);
    rig.villagerBody = heroMesh(rig, spec, L);
    putOn(rig, L, spec);
    rig.hipsSeated = rig.shinSeated = null;
    rig.accessory.geometry = emptyPiece();
    rig.accessory.visible = true;
    rig.drawnPoints = () => drawnPoints(rig);
    rig.expression = rig.expression || "happy";
    const { map } = rig.kitBody.material;
    map.image = F.VillagerPaint.paint(spec, rig.expression);
    map.needsUpdate = true;
  };

  /** Take that body off again. */
  F.takeKitOff = function (rig) {
    if (rig.kitBody) {
      rig.kitBody.visible = false;
      rig.group.remove(rig.kitBody);
    }
    rig.villager = rig.villagerBody = rig.villagerSpec = null;
    rig.drawnPoints = rig.measureFeet = rig._seatSil = null;
    rig.capOff = false;
  };
})((window.KQ = window.KQ || {}));
