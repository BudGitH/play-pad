// Kampung Quest — the crowd's faces. The crowd is instanced (one mesh per part type, tinted by an instance
// colour), so a face cannot be painted per person. Instead the head mesh carries one small shared face
// atlas: four friendly cartoon faces side by side, drawn in white (skin shows through the instance colour)
// and dark brown (eyes, brows, mouth stay dark). Each instance picks one with a per-instance attribute
// (`aFace`, 0..3) that shifts the u coordinate in the vertex shader: no extra draw calls, no per-person
// texture. Only the head mesh uses this material.
(function (KQ) {
  "use strict";
  const F = (KQ.Figures = KQ.Figures || {});
  const CELLS = 4;
  const CELL = 128;
  const INK = "#2a1810";
  const MOUTH = "#6a241e";
  /** Cell px of a head-surface point: x mm across (0 = centre), y mm up from the chin (head 210 x 190 mm). */
  const px = (x) => CELL / 2 + x * (CELL / 210);
  const py = (y) => CELL - y * (CELL / 190);
  let tex = null;

  /** Fill an ellipse at (x mm, y mm) with radii in px. */
  function ell(c, x, y, rx, ry, fill) {
    c.beginPath();
    c.ellipse(px(x), py(y), rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }

  /** A small dark eye with a highlight, or (closed) a happy arc. */
  function eye(c, x, closed) {
    if (closed) {
      c.beginPath();
      c.moveTo(px(x - 12), py(78));
      c.quadraticCurveTo(px(x), py(92), px(x + 12), py(78));
      c.strokeStyle = INK;
      c.lineWidth = 2.6;
      c.lineCap = "round";
      c.stroke();
      return;
    }
    ell(c, x, 80, 7, 7.4, INK);
    ell(c, x + 2, 84, 1.8, 1.9, "#ffffff");
  }

  /** A thick brow arch over an eye. */
  function brow(c, x, lift) {
    c.beginPath();
    c.moveTo(px(x - 15), py(106 + lift));
    c.quadraticCurveTo(px(x), py(118 + lift), px(x + 15), py(107 + lift));
    c.strokeStyle = INK;
    c.lineWidth = 2.8;
    c.lineCap = "round";
    c.stroke();
  }

  /** A mouth: a D-shaped open smile of half-width w and depth, or a closed curve. */
  function mouth(c, w, depth, open) {
    c.beginPath();
    c.moveTo(px(-w), py(50));
    if (open) {
      c.quadraticCurveTo(px(0), py(48), px(w), py(50));
      c.quadraticCurveTo(px(0), py(50 - depth * 2), px(-w), py(50));
      c.fillStyle = MOUTH;
      c.fill();
      return;
    }
    c.quadraticCurveTo(px(0), py(50 - depth * 2), px(w), py(50));
    c.strokeStyle = MOUTH;
    c.lineWidth = 3;
    c.lineCap = "round";
    c.stroke();
  }

  /** One face in the cell starting at x0: variant 0 happy, 1 calm, 2 big grin, 3 laughing. */
  function drawFace(c, k) {
    c.save();
    c.translate(k * CELL, 0);
    c.beginPath();
    c.rect(0, 0, CELL, CELL);
    c.clip();
    [-1, 1].forEach((s) => {
      ell(c, s * 74, 48, 11, 7, "rgba(255,140,120,0.32)");
      eye(c, s * 34, k === 3);
      brow(c, s * 34, k === 1 ? -3 : 0);
    });
    c.beginPath();
    c.moveTo(px(-5), py(66));
    c.quadraticCurveTo(px(0), py(61), px(5), py(66));
    c.strokeStyle = "rgba(120,70,44,0.7)";
    c.lineWidth = 2;
    c.stroke();
    if (k === 0) mouth(c, 28, 13, true);
    else if (k === 1) mouth(c, 17, 3, false);
    else if (k === 2) mouth(c, 36, 19, true);
    else mouth(c, 22, 11, true);
    c.restore();
  }

  /** The shared face atlas (white skin + dark features), built once. */
  F.crowdFaceTexture = function () {
    if (tex) return tex;
    const canvas = document.createElement("canvas");
    canvas.width = CELL * CELLS;
    canvas.height = CELL;
    const c = canvas.getContext("2d");
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, canvas.width, canvas.height);
    for (let k = 0; k < CELLS; k += 1) drawFace(c, k);
    tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 1;
    return tex;
  };

  F.CROWD_FACES = CELLS;

  /**
   * The head mesh's material: the crowd material plus the face atlas, with the cell chosen per
   * instance by the `aFace` attribute (0..CELLS-1) of the head geometry.
   * @param {THREE.MeshStandardMaterial} base the crowd material (vertex colours, env map)
   */
  F.crowdHeadMaterial = function (base) {
    const mat = base.clone();
    mat.map = F.crowdFaceTexture();
    mat.name = "kq-crowd-head";
    mat.onBeforeCompile = function (shader) {
      shader.vertexShader =
        "attribute float aFace;\n" +
        shader.vertexShader.replace(
          "#include <uv_vertex>",
          "#include <uv_vertex>\n#ifdef USE_UV\n\tvUv.x = vUv.x * " +
            (1 / CELLS).toFixed(4) +
            " + aFace * " +
            (1 / CELLS).toFixed(4) +
            ";\n#endif",
        );
    };
    mat.customProgramCacheKey = () => "kq-crowd-head";
    return mat;
  };
})((window.KQ = window.KQ || {}));
