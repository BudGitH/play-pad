/* ============================================================================
 * FILE: block-body.js
 * PURPOSE: Pudina, the TV-head block hero, on the hero's rig: F.wearBlock puts his solid pieces (block-shape.js) on the
 *          joints, and any other dress call takes them off. His face is painted on the screen.
 * BUSINESS CONTEXT: features/kampung-quest-new-rides/requirements.md (AC-H1 to AC-H5). He is one of the heroes to pick;
 *   he has no clothes, hair or hats to change, only the two white cloths of the ihram.
 * HOW IT WORKS: like Dani he takes over the one rig the game holds for its hero: the joints move to his proportions, the
 *   parts get his pieces, and rig-merge.js draws them in one call, each piece fixed to one joint. How he moves is in
 *   block-pose.js.
 * DEPENDENCIES: THREE (r147), block-shape.js, build.js, humanoid-dress.js, hero-wear.js, dani-body.js. Classic script.
 * HOW TO TEST: npx playwright test tests/kampung-quest-block-hero.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const S = F.BlockShape;
  const PARTS = "hips legL legR kneeL kneeR torso head armL armR foreL foreR handL handR".split(
    " ",
  );
  const { J, PX, SCALE } = S;
  /** Half the thickness of a leg and the height of a foot (sheet px). */
  const LEG = { half: 30, wide: 57, foot: 39 };
  const HOLD = { x: 0, y: -(J.grip - J.wrist) * PX, z: 0 };
  let shared = null;

  /** Is this rig the block hero now? */
  F.isBlock = (rig) => Boolean(rig && rig.block);

  /** His measurements in figure units, under the names the poses and the seat fit read. */
  function dims() {
    const u = (px) => px * PX;
    const arm = u(J.grip);
    return {
      scale: SCALE,
      proportion: "block",
      human: false,
      headScale: 1,
      hipH: u(J.hip.y),
      hipBlockH: 0,
      legX: u(J.hip.x),
      thigh: u(J.hip.y - J.knee.y),
      shin: u(J.knee.y),
      legD: u(2 * LEG.half),
      legW: u(LEG.wide),
      footH: u(LEG.foot),
      torsoH: u(J.neck.y - J.hip.y),
      neckH: 0,
      torsoD: u(86),
      shoulderX: u(J.shoulder.x),
      shoulderY: u(J.shoulder.y - J.hip.y),
      upperArm: arm / 2, // the poses think of an elbow: halfway; block-pose.js makes one stiff arm of it
      forearm: arm / 2 - 0.056,
      headR: u(66),
      headH: u(2 * S.HEAD.b),
      kneelHalf: 0,
      longSkirt: false,
    };
  }

  /** The joints at his places. The wrist hangs from the shoulder: his arm has no elbow. */
  function layout(rig) {
    F.layoutRig(rig, rig.dims);
    rig.head.position.z = J.neck.z * PX;
    [
      ["L", 1],
      ["R", -1],
    ].forEach(function ([side, s]) {
      rig["knee" + side].position.x = s * (J.knee.x - J.hip.x) * PX;
      rig["arm" + side].position.z = J.shoulder.z * PX;
      rig["fore" + side].position.set(0, 0, 0);
      rig["hand" + side].position.set(0, -J.wrist * PX, 0);
      rig["hold" + side].position.set(HOLD.x, HOLD.y, HOLD.z);
    });
  }

  // ------------------------------------------------------------------ the face
  const FACE = { w: 512, h: 384, mid: [225.5, 146.5], k: 512 / 180 };
  /** A point of the sheet's front view on the face picture. */
  const at = (x, y) => [(x - FACE.mid[0]) * FACE.k + FACE.w / 2, (y - FACE.mid[1]) * FACE.k + 188];
  const INK = "#3a2c2a";

  /** A filled ellipse at a place of the sheet. */
  function dot(c, x, y, rx, ry, fill) {
    c.beginPath();
    c.ellipse(...at(x, y), rx * FACE.k, ry * FACE.k, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }

  /** A thick round-ended curve through one control point (sheet px). */
  function curve(c, a, b, d, width, ink) {
    c.beginPath();
    c.moveTo(...at(...a));
    c.quadraticCurveTo(...at(...b), ...at(...d));
    c.lineWidth = width * FACE.k;
    c.lineCap = "round";
    c.strokeStyle = ink || INK;
    c.stroke();
  }

  /** One open eye: dark brown, a soft light at the upper left. */
  function openEye(c, x, big) {
    const k = big || 1;
    dot(c, x, 147.5, 16.6 * k, 18 * k, INK);
    const [gx, gy] = at(x - 7, 139);
    const g = c.createRadialGradient(gx, gy, 1, gx, gy, 24);
    g.addColorStop(0, "rgba(255,255,255,0.42)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(gx - 26, gy - 22, 54, 50);
  }

  /** A shut eye: a smiling curve (`up`) or a resting one. */
  const shutEye = (c, x, up) =>
    curve(c, [x - 14, up ? 152 : 146], [x, up ? 134 : 158], [x + 14, up ? 152 : 146], 5);

  /** Both brows; `lift` moves them up, `worry` tips the inner ends up. */
  function brows(c, lift, worry) {
    const y = 108 - (lift || 0);
    const t = worry ? 7 : 0;
    curve(c, [158.5, y + 7 + t], [165, y - 4 + t / 2], [176, y - t], 5.4);
    curve(c, [292.5, y + 7 + t], [286, y - 4 + t / 2], [275, y - t], 5.4);
  }

  /** The open mouth with its orange tongue; `wide` opens it further. */
  function mouth(c, wide) {
    const low = 194 + (wide ? 8 : 0);
    const path = () => {
      c.beginPath();
      c.moveTo(...at(209, 167.6));
      c.quadraticCurveTo(...at(225, 172), ...at(241, 167.6));
      c.quadraticCurveTo(...at(247, 168), ...at(246, 176));
      c.bezierCurveTo(...at(244, 187), ...at(236, low), ...at(225, low));
      c.bezierCurveTo(...at(214, low), ...at(206, 187), ...at(204, 176));
      c.quadraticCurveTo(...at(203, 168), ...at(209, 167.6));
      c.closePath();
    };
    path();
    c.fillStyle = "#8a2d18";
    c.fill();
    c.save();
    path();
    c.clip();
    dot(c, 225, low + 2, 18, 17.6, "#f0743c");
    c.restore();
  }

  /** What each expression paints besides the cheeks. */
  const PAINT = {
    happy: (c) => (openEye(c, 175.5), openEye(c, 275), brows(c), mouth(c)),
    blink: (c) => (shutEye(c, 175.5), shutEye(c, 275), brows(c), mouth(c)),
    laugh: (c) => (shutEye(c, 175.5, true), shutEye(c, 275, true), brows(c, 3), mouth(c, true)),
    wink: (c) => (openEye(c, 175.5), shutEye(c, 275, true), brows(c, 2), mouth(c)),
    surprised: function (c) {
      [175.5, 275].forEach((x) => openEye(c, x, 1.08));
      brows(c, 7);
      dot(c, 225, 180, 9.5, 11.5, "#8a2d18");
      dot(c, 225, 185, 6.4, 5.4, "#f0743c");
    },
    sad: function (c) {
      [175.5, 275].forEach((x) => openEye(c, x, 0.94));
      brows(c, -2, true);
      curve(c, [212, 185], [225, 172], [238, 185], 5, "#8a2d18");
    },
  };

  /** Paint one expression on the screen's picture (its lowest strip stays white for the plain pieces). */
  function paint(name) {
    const { map } = shared.mat;
    const c = map.image.getContext("2d");
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, map.image.width, map.image.height);
    [160, 290.5].forEach((x) => dot(c, x, 177, 11, 9, "#fb9d82"));
    PAINT[name](c);
    map.needsUpdate = true;
  }

  /** The plastic of the sheet: satin, softly coated, coloured by vertex; the face on the picture. */
  function material() {
    const canvas = document.createElement("canvas");
    canvas.width = FACE.w;
    canvas.height = 512; // the face takes the upper three quarters
    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    map.anisotropy = 4;
    const mat = new THREE.MeshPhysicalMaterial({
      map,
      vertexColors: true,
      roughness: 0.46,
      metalness: 0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    });
    mat.envMapIntensity = 0.35;
    if (F.humanEnv) mat.envMap = F.humanEnv;
    mat.name = "kq-block";
    return mat;
  }

  // ------------------------------------------------------------------ on and off
  /**
   * Put the block hero on a rig.
   * @param {object} rig the hero's rig
   * @param {boolean} [ihram] the two white cloths round his body and legs
   */
  F.wearBlock = function (rig, ihram) {
    if (!rig.block) {
      F.dressHuman(rig, F.DANI, { bare: true }); // takes the kit's or Dani's own body off, and remembers the first one
      rig.block = { hold: rig.holdL.position.clone(), material: rig.head.material };
    }
    shared = shared || { mat: material(), plain: S.pieces(false), cloth: null };
    if (ihram) shared.cloth = shared.cloth || S.pieces(true);
    const pieces = ihram ? shared.cloth : shared.plain;
    Object.keys(rig.dims).forEach((k) => delete rig.dims[k]);
    Object.assign(rig.dims, dims());
    layout(rig);
    PARTS.forEach(function (k) {
      rig[k].geometry = pieces[k];
      rig[k].material = shared.mat;
    });
    rig.hipsStand = pieces.hips;
    rig.hipsSeated = rig.shinSeated = rig.measureFeet = rig._seatSil = null;
    rig.shinStand = [pieces.kneeL, pieces.kneeR];
    rig.faceSpec = { id: "block", proportion: "block" };
    rig.accessory.geometry = pieces.foreL; // nothing on his head
    rig.accessory.material = shared.mat;
    rig.pace = F.BlockPose.pace;
    if (rig.drape && rig.drape.parent) rig.drape.parent.remove(rig.drape);
    rig.capPeak = rig.capTurned = false;
    rig.dressId = null;
    rig.ihram = ihram ? { parts: [], on: true } : null;
    const face = rig.expression || "happy";
    rig.expression = null;
    F.setExpression(rig, face);
  };

  /** Take him off (the caller dresses the rig as somebody else). */
  function takeOff(rig) {
    if (!rig.block) return;
    ["L", "R"].forEach((s) => {
      rig["hold" + s].position.copy(rig.block.hold);
      rig["hand" + s].rotation.set(0, 0, 0);
    });
    PARTS.forEach((k) => (rig[k].material = rig.block.material));
    rig.pace = rig._seatSil = null;
    rig.block = null;
    F.layoutRig(rig, rig.dims);
  }

  ["dressHuman", "restoreToy", "dressHumanHero"].forEach(function (k) {
    const plain = F[k];
    F[k] = function (rig, ...rest) {
      takeOff(rig);
      return plain.call(F, rig, ...rest);
    };
  });

  const plainExpression = F.setExpression;
  /** His face is on his own picture. */
  F.setExpression = function (rig, name) {
    if (!F.isBlock(rig)) return plainExpression(rig, name);
    if (rig.expression === name || !Object.prototype.hasOwnProperty.call(PAINT, name)) return false;
    rig.expression = name;
    paint(name);
    return true;
  };

  /** He wears nothing on his head: a hat or a haircut asked for elsewhere is left out. */
  ["setHeadPiece", "setIhram"].forEach(function (k) {
    const plain = F[k];
    F[k] = function (rig, ...rest) {
      if (!F.isBlock(rig)) plain.call(F, rig, ...rest);
    };
  });
})((window.KQ = window.KQ || {}));
