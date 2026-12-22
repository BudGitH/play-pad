/* ============================================================================
 * FILE: dani-body.js
 * PURPOSE: Dani v2 (pilot): one smooth skinned body, modelled in Blender from the owner's sheet, worn
 *          by the hero's rig. The rig keeps its joints, so every pose still drives it; this file adds
 *          two ankles, moves the joints to where the model has them, and hides the rigid parts.
 * BUSINESS CONTEXT: features/kampung-quest-dani-v2/requirements.md. Pilot: nothing in the game
 *   calls F.wearDani yet, so today's Dani stays until the owner approves this one.
 * HOW IT WORKS: the mesh is stored in its T-pose with up to 4 bones per vertex (dani-body-data.js,
 *   written by tools/pack.py). A bone's inverse takes a T-pose point into that joint's own space at
 *   rest; the arms hang at rest, so theirs also turns the T-pose arm down. The rigid parts get an
 *   empty geometry (not hidden: the head piece hangs from the head), so only hair and hats still merge.
 * DEPENDENCIES: THREE (r147), dani-body-data.js, build.js, humanoid-dress.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** Figure units to metres, as the chibi set: props held in the hand keep their size. */
  const SCALE = 1.57;
  const HEAD_R = 0.105;
  /** The arms hang this far out from straight down at rest (rad), clear of the vest. */
  const SPLAY = 0.27;
  const ARM = /^(arm|fore|hand)/;
  const HEAD_FULL_TURN = Math.PI / 2;
  const PARTS = "hips legL legR kneeL kneeR torso head armL armR foreL foreR handL handR".split(
    " ",
  );
  let shared = null;

  /** Base64 to a typed array. */
  function unpack(text, Type) {
    const raw = atob(text);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    return new Type(bytes.buffer);
  }

  /** The body geometry in its T-pose (metres), built once. */
  function geometry() {
    const D = F.DaniBodyData;
    const q = unpack(D.p, Uint16Array);
    const pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 1) {
      const c = i % 3;
      pos[i] = D.lo[c] + (q[i] / 65535) * (D.hi[c] - D.lo[c]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(unpack(D.nrm, Int8Array), 3, true));
    g.setAttribute("uv", new THREE.BufferAttribute(unpack(D.uv, Uint16Array), 2, true));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(unpack(D.si, Uint8Array), 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(unpack(D.sw, Uint8Array), 4, true));
    g.setIndex(new THREE.BufferAttribute(unpack(D.f, Uint16Array), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.3);
    return g;
  }

  /** The body's measurements in figure units (the keys the poses read), from the model's joints. */
  F.daniDims = function (d) {
    const J = F.DaniBodyData.joints;
    const u = (m) => m / SCALE;
    const len = (a, b) => u(Math.hypot(J[a][0] - J[b][0], J[a][1] - J[b][1]));
    return Object.assign(d, {
      scale: SCALE,
      proportion: "dani",
      thigh: u(J.legL[1] - J.kneeL[1]),
      shin: u(J.kneeL[1]),
      legX: u(J.legL[0]),
      hipH: u(J.legL[1]),
      hipBlockH: u(J.torso[1] - J.legL[1]),
      torsoH: u(J.head[1] - J.torso[1]) - d.neckH,
      shoulderX: u(J.armL[0]),
      shoulderY: u(J.armL[1] - J.torso[1]),
      upperArm: len("armL", "foreL"),
      forearm: len("foreL", "handL") - 0.004,
      headScale: F.DaniBodyData.head.radii[0] / SCALE / HEAD_R,
      footL: u(J.footL[1]),
    });
  };

  /** The rotation that takes a T-pose arm down to its rest (none for the other bones). */
  function restTurn(name) {
    const side = name.slice(-1) === "L" ? -1 : 1;
    return ARM.test(name) ? side * (HEAD_FULL_TURN - SPLAY) : 0;
  }

  /** T-pose point (metres) to the bone's own space (figure units; the head node carries its own scale). */
  function inverseOf(name, headScale) {
    const j = F.DaniBodyData.joints[name];
    const k = 1 / SCALE / (name === "head" ? headScale : 1);
    return new THREE.Matrix4()
      .makeRotationZ(restTurn(name))
      .multiply(new THREE.Matrix4().makeScale(k, k, k))
      .multiply(new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]));
  }

  /** Put a joint where the model has it, relative to its parent joint, in the parent's rest space. */
  function placeJoint(rig, name, parent) {
    const J = F.DaniBodyData.joints;
    const v = new THREE.Vector3().fromArray(J[name]);
    const from = parent === "hips" ? [0, J.legL[1], J.hips[2]] : J[parent];
    v.sub(new THREE.Vector3().fromArray(from)).multiplyScalar(1 / SCALE);
    rig[name].position.copy(v.applyAxisAngle(new THREE.Vector3(0, 0, 1), restTurn(parent)));
  }

  /** All joints of the rig to the model's places (the sideways and forward offsets the dims lack). */
  function layout(rig) {
    F.layoutRig(rig, rig.dims);
    rig.hips.position.z = F.DaniBodyData.joints.hips[2] / SCALE;
    placeJoint(rig, "torso", "hips");
    placeJoint(rig, "head", "torso");
    ["L", "R"].forEach((s) => {
      placeJoint(rig, "leg" + s, "hips");
      placeJoint(rig, "knee" + s, "leg" + s);
      placeJoint(rig, "foot" + s, "knee" + s);
      placeJoint(rig, "arm" + s, "torso");
      placeJoint(rig, "fore" + s, "arm" + s);
      placeJoint(rig, "hand" + s, "fore" + s);
    });
  }

  /** The body material: the painted atlas, the same satin as the other humanoids, no vertex colours. */
  function material() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = F.DaniBodyData.atlas.size;
    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    map.flipY = false; // glTF texture coordinates: v runs down
    map.anisotropy = 4;
    const mat = new THREE.MeshPhysicalMaterial({ map, roughness: 0.7, metalness: 0 });
    mat.envMapIntensity = 0.2;
    if (F.humanEnv) mat.envMap = F.humanEnv;
    mat.name = "kq-dani-v2";
    const img = new Image();
    img.onload = function () {
      canvas.getContext("2d").drawImage(img, 0, 0);
      map.needsUpdate = true;
    };
    img.src = F.DaniBodyData.happy;
    mat.userData.ready = img.decode ? img.decode().catch(() => null) : Promise.resolve();
    return mat;
  }

  /** Create the skinned body on a rig (once) and bind it to the joints. */
  function createBody(rig) {
    shared = shared || { geo: geometry(), mat: material() };
    ["L", "R"].forEach((s) => {
      const foot = new THREE.Group();
      foot.name = "foot" + s;
      rig["knee" + s].add(foot);
      rig["foot" + s] = foot;
    });
    layout(rig);
    const names = F.DaniBodyData.bones;
    // the hips node stands at the hip-joint height, so the pelvis is bound from there
    const inv = names.map((n) => inverseOf(n, rig.dims.headScale));
    const J = F.DaniBodyData.joints;
    inv[0].makeScale(1 / SCALE, 1 / SCALE, 1 / SCALE);
    inv[0].multiply(new THREE.Matrix4().makeTranslation(0, -J.legL[1], -J.hips[2]));
    const mesh = new THREE.SkinnedMesh(shared.geo, shared.mat);
    mesh.name = "daniBody";
    mesh.castShadow = mesh.receiveShadow = true;
    rig.group.add(mesh);
    mesh.bind(
      new THREE.Skeleton(
        names.map((n) => rig[n]),
        inv,
      ),
      new THREE.Matrix4(),
    );
    return mesh;
  }

  /** Dress a rig that already wears Dani's own look in the new body. */
  F.wearDani = function (rig) {
    F.daniDims(rig.dims);
    const empty = new THREE.BufferGeometry();
    empty.setAttribute("position", new THREE.BufferAttribute(new Float32Array(0), 3));
    PARTS.forEach((k) => (rig[k].geometry = empty));
    rig.hipsStand = empty;
    if (rig.daniBody) layout(rig);
    else rig.daniBody = createBody(rig);
    rig.daniBody.visible = true;
  };

  /** Ankle angle (rad) in poses where the sole is not meant for the ground: toes tucked, or the instep down. */
  const ANKLE = { lie: 0, sujud: 0, sit_cross: 0.7, julus: 1, salam_r: 1, salam_l: 1, doa: 1 };
  /** Standing poses whose lower sole touches the ground at every moment; a run and a jump also fly. */
  const GROUNDED = /^(idle|walk|carry|wave|talk|eat_stand|wudu_\w+|takbir|qiyam|ruku|itidal)$/;
  /** The run pose holds the soles this high (m) even in its stance: taken off, so a step lands and a flight stays. */
  const RUN_SETTLE = 0.06;
  const v = new THREE.Vector3();

  /** Height of the lowest point of a foot (heel, ball, toe tip) above the figure's origin, in metres. */
  function soleHeight(rig, side) {
    const D = F.DaniBodyData;
    const y = (D.ground - D.joints.footL[1]) / SCALE;
    const chain = [rig["foot" + side], rig["knee" + side], rig["leg" + side], rig.hips, rig.root];
    chain.forEach((o) => o.updateMatrix());
    return D.sole.reduce(function (low, p) {
      v.set(0, y + p[1] / SCALE, (p[0] - D.joints.footL[2]) / SCALE);
      chain.forEach((o) => v.applyMatrix4(o.matrix));
      return Math.min(low, v.y);
    }, Infinity);
  }

  /**
   * The two ankles, after the pose has set the other joints: the foot stays level under a leg that leans
   * a little (the planted part of a step), then follows the shin, so the heel lifts and the toes trail.
   * The body then stands on its lower sole: all the time in a standing pose, between the flights in a run.
   */
  F.poseFeet = function (rig, name, w) {
    ["L", "R"].forEach((s) => {
      const pitch = rig.hips.rotation.x + rig["leg" + s].rotation.x + rig["knee" + s].rotation.x;
      const flat = -Math.max(-0.32, Math.min(0.5, pitch));
      const want = ANKLE[name] === undefined ? flat : ANKLE[name];
      const r = rig["foot" + s].rotation;
      r.x += (want - r.x) * w;
    });
    const still = GROUNDED.test(name);
    if (!still && name !== "run") return;
    const low = Math.min(soleHeight(rig, "L"), soleHeight(rig, "R"));
    const air = still ? 0 : Math.max(0, low - RUN_SETTLE) * 0.9;
    rig.root.position.y -= (low - air) * w;
  };
})((window.KQ = window.KQ || {}));
