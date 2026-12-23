/* ============================================================================
 * FILE: dani-body.js
 * PURPOSE: Dani: one smooth skinned body, modelled in Blender from the owner's sheet, worn by the hero's
 *          rig. The rig keeps its joints, so every pose still drives it; this file adds two ankles, moves the
 *          joints to where the model has them, and hides the rigid parts.
 * BUSINESS CONTEXT: features/kampung-quest-dani-v2/ (the model) and features/kampung-quest-dani-default/ (he is
 *   the only Dani now, in every outfit: dani-wear.js).
 * HOW IT WORKS: the mesh is stored in its T-pose with up to 4 bones per vertex (dani-body-data.js,
 *   written by tools/pack.py). A bone's inverse takes a T-pose point into that joint's own space at
 *   rest; the arms hang at rest, so theirs also turns the T-pose arm down. The rigid parts get an
 *   measure-only geometry cut from the body (never drawn), so seats and beds still fit him, and only hair and
 *   hats still merge.
 * DEPENDENCIES: THREE (r147), dani-body-data.js, build.js, humanoid-dress.js. Classic script.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  /** Figure units to metres, as the chibi set: props held in the hand keep their size. */
  const SCALE = 1.57;
  const HEAD_R = 0.105;
  /** The arms hang this far out from straight down at rest (rad), clear of the vest. */
  const SPLAY = 0.1;
  /** Extra room for the hands beside his wide shorts when he stands and walks (rad). */
  const ARM_OUT = 0.17;
  const ARM = /^(arm|fore|hand)/;
  const HEAD_FULL_TURN = Math.PI / 2;
  /** No camera renders this layer (the same one rig-merge.js uses). */
  const HIDDEN_LAYER = 31;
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
      armOut: ARM_OUT,
      ankles: true,
      brow: [0.15, 0.102],
      cross: { lift: -1.15, spread: 0.5, fold: 2.35, yaw: 0.9 }, // his short legs fold in, they do not cross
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
    mat.userData.face = "happy";
    loadPictures(mat, canvas);
    return mat;
  }

  /** Load the two atlas pictures (happy, blank face), then paint whatever face was asked for meanwhile. */
  function loadPictures(mat, canvas) {
    const pics = ["happy", "blank"].map(function (k) {
      const img = new Image();
      img.src = F.DaniBodyData[k];
      return img;
    });
    mat.userData.ready = Promise.all(pics.map((i) => i.decode())).then(function () {
      canvas.getContext("2d").drawImage(pics[0], 0, 0);
      mat.userData.pics = pics;
      paintFace(mat, mat.userData.face);
    });
  }

  /** Repaint the face on the atlas (once the pictures are in). */
  function paintFace(mat, name) {
    mat.userData.face = name;
    if (!mat.userData.pics) return;
    F.daniPaintFace(mat.map.image, mat.userData.pics[0], mat.userData.pics[1], name);
    mat.map.needsUpdate = true;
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

  /**
   * The body cut up by joint, each piece in its joint's space, for the code that measures a figure by its
   * parts (seats, the bed, the duvet). Never drawn.
   */
  function measureParts(mesh) {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const names = F.DaniBodyData.bones;
    const pts = {};
    names.forEach((n) => (pts[n] = []));
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 1) {
      const w = [0, 1, 2, 3].map((c) => skinWeight.array[i * 4 + c]);
      const b = skinIndex.array[i * 4 + w.indexOf(Math.max(...w))];
      p.fromBufferAttribute(position, i).applyMatrix4(mesh.skeleton.boneInverses[b]);
      pts[names[b]].push(p.x, p.y, p.z);
    }
    const out = {};
    names.forEach(function (n) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts[n]), 3));
      g.userData.measureOnly = true;
      out[n] = g;
    });
    return out;
  }

  /**
   * Put the body on a rig that F.dressHuman has just dressed in a Dani look, with that look's clothes.
   * @param {object} rig the hero's rig
   * @param {object|null} [look] the outfit to wear over it (dani-wear.js); null = his own vest and shorts
   */
  F.wearDani = function (rig, look) {
    F.daniDims(rig.dims);
    if (rig.daniBody) layout(rig);
    else rig.daniBody = createBody(rig);
    shared.parts = shared.parts || measureParts(rig.daniBody);
    PARTS.forEach(function (k) {
      rig[k].geometry = shared.parts[k];
      rig[k].layers.set(HIDDEN_LAYER);
    });
    rig.hipsStand = shared.parts.hips;
    rig.measureFeet = shared.parts;
    rig._seatSil = null; // the seat fit measures the new body
    rig.daniBody.visible = true;
    F.daniClothe(rig, shared.geo, look || null);
    rig.dims.longSkirt = Boolean(look && (look.bare || look.skirt));
    paintFace(shared.mat, rig.expression || "happy");
  };

  /** Is this rig wearing the new body now? */
  F.isDaniV2 = (rig) => Boolean(rig && rig.daniBody && rig.daniBody.visible);

  /** Take the new body off (the caller dresses the rig in another one). */
  function takeOff(rig) {
    if (!F.isDaniV2(rig)) return;
    rig.daniBody.visible = false;
    if (rig.daniClothes) rig.daniClothes.visible = false;
    rig.measureFeet = null;
    rig._seatSil = null;
    if (!rig.merged) PARTS.forEach((k) => rig[k].layers.set(0));
  }

  // Every other way to dress the hero's rig takes the new body off first.
  ["dressHuman", "restoreToy"].forEach(function (k) {
    const plain = F[k];
    F[k] = function (rig, ...rest) {
      takeOff(rig);
      return plain.call(F, rig, ...rest);
    };
  });

  const plainSetIhram = F.setIhram;
  /** His ihram is part of his clothes (dani-wear.js): there are no separate cloth meshes to show. */
  F.setIhram = function (rig, on) {
    if (!F.isDaniV2(rig)) return plainSetIhram(rig, on);
    rig.ihram = on ? { parts: [], on: true } : null;
  };

  const plainSetHeadPiece = F.setHeadPiece;
  /** Hair and hats, refitted to his skull while he wears the new body. */
  F.setHeadPiece = function (rig, headSpec) {
    plainSetHeadPiece(rig, headSpec);
    rig.wornHead = headSpec || rig.headSpec; // as it was asked for: rig.headSpec is the older skull's version of it
    if (F.isDaniV2(rig)) refitHead(rig, rig.wornHead);
  };

  /** Put a head spec's piece on his skull now (`low`: under a car's roof), and its outline for the sujud solver. */
  function refitHead(rig, headSpec, low) {
    const piece = F.daniHeadFor(headSpec, rig.accessory.geometry);
    rig.accessory.geometry = low ? F.daniLowHair(piece) : piece;
    rig.dims.headContour = F.headContour(rig.accessory.geometry, false);
    if (rig.dims.headContour.some((q) => !q)) rig.dims.headContour = [];
  }
  F.daniRefitHead = refitHead;

  const plainSetExpression = F.setExpression;
  /** The new body's face is on its own atlas. */
  F.setExpression = function (rig, name) {
    if (!F.isDaniV2(rig)) return plainSetExpression(rig, name);
    if (rig.expression === name || (F.EXPRESSIONS.indexOf(name) === -1 && name !== "blink"))
      return false;
    rig.expression = name;
    paintFace(shared.mat, name);
    return true;
  };

  /** Ankle angle (rad) in poses where the sole is not meant for the ground: toes tucked, or the instep down. */
  const ANKLE = {
    lie: 0,
    sujud: 1.2,
    sit_cross: 0.8,
    julus: 1.2,
    salam_r: 1.2,
    salam_l: 1.2,
    doa: 1.2,
  };
  /** Poses down on the ground: the lowest point of the shins and feet rests on it. */
  const DOWN = /^(sujud|julus|salam_[rl]|doa|sit_cross)$/;
  /** Standing poses whose lower sole touches the ground at every moment; a jump also flies. */
  const GROUNDED = /^(idle|walk|carry|wave|talk|eat_stand|wudu_\w+|takbir|qiyam|ruku|itidal)$/;
  const v = new THREE.Vector3();
  const m4 = new THREE.Matrix4();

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

  /** Height of the lowest point of the shins and feet above the figure's origin, in metres (a kneel). */
  function kneelHeight(rig) {
    let low = Infinity;
    ["kneeL", "footL", "kneeR", "footR"].forEach(function (k) {
      const pos = shared.parts[k].attributes.position;
      m4.identity();
      for (let o = rig[k]; o !== rig.group; o = o.parent) {
        o.updateMatrix();
        m4.premultiply(o.matrix);
      }
      for (let i = 0; i < pos.count; i += 5)
        low = Math.min(low, v.fromBufferAttribute(pos, i).applyMatrix4(m4).y);
    });
    return low;
  }

  /**
   * The two ankles, after the pose has set the other joints: the foot stays level under a leg that leans
   * a little (the planted part of a step), then follows the shin, so the heel lifts and the toes trail.
   * A pose with its own ankles (his run) has already set the body's height. Otherwise a standing pose rests
   * on its lower sole.
   */
  F.poseFeet = function (rig, name, w, pose) {
    if (pose && pose.footL) {
      ["L", "R"].forEach((s) => {
        const r = rig["foot" + s].rotation;
        r.x += (pose["foot" + s][0] - r.x) * w;
      });
      return;
    }
    ["L", "R"].forEach((s) => {
      const pitch = rig.hips.rotation.x + rig["leg" + s].rotation.x + rig["knee" + s].rotation.x;
      const flat = -Math.max(-0.32, Math.min(0.5, pitch));
      const want = ANKLE[name] === undefined ? flat : ANKLE[name];
      const r = rig["foot" + s].rotation;
      r.x += (want - r.x) * w;
    });
    if (DOWN.test(name)) {
      rig.root.position.y -= kneelHeight(rig) * w;
      return;
    }
    if (!GROUNDED.test(name)) return;
    rig.root.position.y -= Math.min(soleHeight(rig, "L"), soleHeight(rig, "R")) * w;
  };
})((window.KQ = window.KQ || {}));
