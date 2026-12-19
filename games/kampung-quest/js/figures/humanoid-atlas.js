// Kampung Quest — humanoid atlas and material. One 512 x 768 canvas per humanoid spec: the torso
// wrap (a vest with collar and armhole trim, side stripes and a small badge, or any tailor print),
// the face (one expression at a time, repainted by F.setExpression), the shorts print (two
// side stripes) and a white strip every plain part samples. The material is a soft satin
// (not the toy's glossy ABS), so skin reads as skin.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const H = F.HShape;

  const TORSO = H.REGIONS.htorso;
  const THIGH = H.REGIONS.hthigh;
  const TAU = Math.PI * 2;
  const atlasCache = {};
  const matCache = {};
  /** The vest's top edge: [angle from the front, height fraction of the torso]; armhole and straps. */
  const STRAP_AND_ARMHOLE = [
    [0.6, 1.03],
    [0.95, 1.04],
    [1.05, 0.96],
    [1.12, 0.86],
    [1.22, 0.78],
    [1.38, 0.73],
    [1.57, 0.72],
  ];
  const FRONT_NECK = [
    [0, 0.79],
    [0.25, 0.82],
    [0.45, 0.92],
  ];
  const BACK_NECK = [
    [0, 0.93],
    [0.3, 0.95],
    [0.5, 1.02],
  ];

  /** Linear interpolation through a [x, y] table. */
  function lerpTable(t, x) {
    for (let i = 1; i < t.length; i += 1) {
      if (x <= t[i][0])
        return (
          t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (x - t[i - 1][0])) / (t[i][0] - t[i - 1][0])
        );
    }
    return t[t.length - 1][1];
  }

  /** Height fraction of the vest's top edge at angle a from the front (0..PI), front or back half. */
  function vestTop(a) {
    const side = a > Math.PI / 2;
    const b = side ? Math.PI - a : a;
    const neck = side ? BACK_NECK : FRONT_NECK;
    if (b < 0.6) return lerpTable(neck.concat([[0.6, 1.03]]), b);
    return lerpTable(STRAP_AND_ARMHOLE, b);
  }

  /** Canvas px of an angle (from the front, signed) and a height fraction of the torso. */
  function torsoXY(d, a, f) {
    return [
      TORSO[0] + TORSO[2] / 2 + (a * TORSO[2]) / TAU,
      TORSO[1] + ((1.05 - f) / (1.05 + 0.12)) * TORSO[3],
    ];
  }

  /** The vest's top edge as a flat polyline of canvas points, all the way round. */
  function vestEdge(d) {
    const pts = [];
    for (let i = 0; i <= 96; i += 1) {
      const a = -Math.PI + (TAU * i) / 96;
      const p = torsoXY(d, a, vestTop(Math.abs(a)));
      pts.push(p[0], p[1]);
    }
    return pts;
  }

  /** Fill the vest shape (below its top edge to the hem) in a colour. */
  function fillVest(c, d, hex) {
    const e = vestEdge(d);
    c.beginPath();
    c.moveTo(TORSO[0], TORSO[1] + TORSO[3]);
    for (let i = 0; i < e.length; i += 2) c.lineTo(e[i], e[i + 1]);
    c.lineTo(TORSO[0] + TORSO[2], TORSO[1] + TORSO[3]);
    c.closePath();
    c.fillStyle = hex;
    c.fill();
  }

  /** The trim: a band along the neckline and armhole edge. */
  function trimEdge(c, d, hex) {
    const e = vestEdge(d);
    c.beginPath();
    c.moveTo(e[0], e[1] + 1);
    for (let i = 2; i < e.length; i += 2) c.lineTo(e[i], e[i + 1] + 1);
    c.strokeStyle = hex;
    c.lineWidth = 12;
    c.lineJoin = "round";
    c.stroke();
  }

  /** Two thin side stripes down each side seam, from the armpit to the hem. */
  function sideStripes(c, d, hex) {
    [-1, 1].forEach((s) => {
      [-0.12, 0.12].forEach((o) => {
        const top = torsoXY(d, s * (Math.PI / 2 + o), 0.72);
        c.beginPath();
        c.moveTo(top[0], top[1] + 6);
        c.lineTo(top[0], TORSO[1] + TORSO[3]);
        c.strokeStyle = hex;
        c.lineWidth = 5;
        c.stroke();
      });
    });
  }

  /** A small round badge with a sun (rays) or a star on it, on the figure's left chest. */
  function badge(c, d, b) {
    const p = torsoXY(d, 0.46, 0.62);
    c.save();
    c.translate(p[0], p[1]);
    c.beginPath();
    c.arc(0, 0, 13, 0, TAU);
    c.fillStyle = b.disc;
    c.fill();
    c.fillStyle = b.mark;
    c.strokeStyle = b.mark;
    c.beginPath();
    if (b.kind === "star") starPath(c, 8.5);
    else sunPath(c);
    c.fill();
    c.restore();
  }

  /** A five-point star path of outer radius r. */
  function starPath(c, r) {
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
  }

  /** A sun: a disc with eight short rays. */
  function sunPath(c) {
    c.arc(0, 0, 4.6, 0, TAU);
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      c.moveTo(Math.cos(a) * 6.2, Math.sin(a) * 6.2);
      c.lineTo(Math.cos(a) * 9.4, Math.sin(a) * 9.4);
    }
    c.lineWidth = 2.4;
    c.lineCap = "round";
    c.stroke();
  }

  /** The signature vest: trim, side stripes and badge on the torso wrap. */
  function drawVest(c, d, s) {
    const v = s.print;
    fillVest(c, d, s.torso);
    trimEdge(c, d, v.trim);
    sideStripes(c, d, v.stripe || v.trim);
    if (v.badge) badge(c, d, v.badge);
  }

  /** A tailor print (the toy figures' torso styles) on the front half and the back half of the wrap. */
  function drawStyle(c, s) {
    const style = F.TORSO_STYLES && F.TORSO_STYLES[s.print && s.print.style];
    c.fillStyle = s.torso;
    c.fillRect(TORSO[0], TORSO[1], TORSO[2], TORSO[3]);
    if (!style && !s.pattern) return;
    [
      [128, true],
      [384, false],
      [-128, false],
    ].forEach((p) => {
      c.save();
      c.translate(TORSO[0] + p[0], TORSO[1]);
      c.beginPath();
      c.rect(0, 0, 256, TORSO[3]);
      c.clip();
      if (F.paintPattern) F.paintPattern(c, s, p[1]);
      if (style) style(c, s, p[1]);
      c.restore();
    });
  }

  /** Paint the torso region: skin (ihram), the signature vest, or a tailor print. */
  function drawTorso(ctx, s) {
    const d = F.humanDims(s);
    ctx.save();
    ctx.beginPath();
    ctx.rect(TORSO[0], TORSO[1], TORSO[2], TORSO[3]);
    ctx.clip();
    ctx.fillStyle = s.skin;
    ctx.fillRect(TORSO[0], TORSO[1], TORSO[2], TORSO[3]);
    if (s.bare) {
      ctx.restore();
      return;
    }
    if (s.print && s.print.style === "vest") drawVest(ctx, d, s);
    else drawStyle(ctx, s);
    ctx.restore();
  }

  /** The shorts print: the shorts colour with two thin stripes down each side. */
  function drawShorts(ctx, s) {
    ctx.fillStyle = s.legs || "#f7f6f2";
    ctx.fillRect(THIGH[0], THIGH[1], THIGH[2], THIGH[3]);
    const hex = s.stripe || "#1d3f8f";
    [128, 384].forEach((x) => {
      [-11, 11].forEach((o) => {
        ctx.fillStyle = hex;
        ctx.fillRect(THIGH[0] + x + o - 5, THIGH[1], 10, THIGH[3]);
      });
    });
  }

  /** The solid-colour swatches: skin, sleeves and trousers (see HShape.palette). */
  function drawSwatches(ctx, s) {
    [
      ["hskin", s.skin],
      ["harms", s.arms],
      ["hlegs", s.legs],
      ["hear", s.earInner || "#e3a47c"],
    ].forEach((p) => {
      const r = H.REGIONS[p[0]];
      ctx.fillStyle = p[1] || "#ffffff";
      ctx.fillRect(r[0], r[1], r[2], r[3]);
    });
  }

  /**
   * Build (or reuse) the human atlas texture of a spec: torso, shorts, white strip and the face.
   * @param {object} spec cast spec with body "human" (`expression`: the starting face, default happy)
   */
  F.makeHumanAtlas = function (spec) {
    if (atlasCache[spec.id]) return atlasCache[spec.id];
    const canvas = document.createElement("canvas");
    canvas.width = H.SIZE[0];
    canvas.height = H.SIZE[1];
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawTorso(ctx, spec);
    drawShorts(ctx, spec);
    drawSwatches(ctx, spec);
    F.drawHumanFace(ctx, spec, spec.expression || "happy");
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    atlasCache[spec.id] = tex;
    return tex;
  };

  /** The satin material for one humanoid atlas (cached per key, shared by every instance). */
  F.humanMaterial = function (key, atlas) {
    if (matCache[key]) return matCache[key];
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: atlas,
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.75,
      metalness: 0,
      clearcoat: 0,
      envMapIntensity: 0.2,
    });
    mat.name = "kq-human-" + key;
    if (F.humanEnv) mat.envMap = F.humanEnv;
    matCache[key] = mat;
    return mat;
  };

  /** The matte material of the hair (and hats) worn by a humanoid: vertex colours only. */
  F.humanHairMaterial = function () {
    if (matCache.hair) return matCache.hair;
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.6,
      metalness: 0,
      clearcoat: 0.3,
      clearcoatRoughness: 0.45,
      envMapIntensity: 0.55,
    });
    mat.name = "kq-human-hair";
    if (F.humanEnv) mat.envMap = F.humanEnv;
    matCache.hair = mat;
    return mat;
  };

  /** The studio reflection every humanoid material gets (set by the game's studioShine). */
  F.humanEnv = null;

  /** Call fn(material) for every live humanoid material (the game scales their reflection at night). */
  F.eachHumanMaterial = function (fn) {
    Object.keys(matCache).forEach((k) => fn(matCache[k]));
  };

  /** Free the atlas and material of a humanoid look that is no longer worn. */
  F.releaseHuman = function (id) {
    if (matCache[id]) matCache[id].dispose();
    delete matCache[id];
    if (atlasCache[id]) atlasCache[id].dispose();
    delete atlasCache[id];
    F.releaseParts(id);
  };

  /**
   * Switch a humanoid rig's face (happy, laugh, surprised, wink, sad) by repainting the face region of
   * its atlas: no geometry is rebuilt. A rig that is not humanoid is left alone.
   * @returns {boolean} true when the face changed
   */
  F.setExpression = function (rig, name) {
    const spec = rig && rig.faceSpec;
    const map = rig && rig.head && rig.head.material && rig.head.material.map;
    if (!spec || !map || !map.image || (F.EXPRESSIONS.indexOf(name) === -1 && name !== "blink"))
      return false;
    if (rig.expression === name) return false;
    F.drawHumanFace(map.image.getContext("2d"), spec, name);
    map.needsUpdate = true;
    rig.expression = name;
    return true;
  };
})((window.KQ = window.KQ || {}));
