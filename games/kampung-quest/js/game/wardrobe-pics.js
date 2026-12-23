/* ============================================================================
 * FILE: wardrobe-pics.js
 * PURPOSE: The small pictures on the wardrobe's tiles: a head picture for every haircut, hat and
 *          hijab (a real render of the head piece on a plain head, one job at a time on the Defer
 *          queue, never blocking the sheet or the game), a pattern swatch (drawn with the same
 *          painters as the hero's shirt) and the icons of the extras.
 * BUSINESS CONTEXT: owner request "add variety when changing clothes, hairstyles": a child picks
 *   by looking, not by reading, so every option is a picture.
 * DEPENDENCIES: THREE, KQ.Figures (headPieceGeometry, headDrapeGeometry, PATTERN_PAINT, makeEnv),
 *   G.Defer, G.S.renderer, util.js (svgFrom). Text only through textContent.
 * HOW TO TEST: npx playwright test tests/kampung-quest-wardrobe.spec.mjs (tiles fill in).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const U = G.U;
  const F = () => KQ.Figures;
  /** Render size (px) of a head picture and of the finished tile canvas. */
  const RT_SIZE = 128;
  const PIC = 72;
  /** Finished pictures by content key (a head spec and who wears it). */
  const done = new Map();
  let stage = null;

  /** The renderer state a job must put back: target, clear colour and alpha. */
  function keepRenderer(r) {
    const keep = {
      t: r.getRenderTarget(),
      c: r.getClearColor(new THREE.Color()),
      a: r.getClearAlpha(),
    };
    return () => {
      r.setRenderTarget(keep.t);
      r.setClearColor(keep.c, keep.a);
    };
  }

  /** The outline [r, y ...] of the plain head: the toy's lathe, or the humanoid's egg. */
  function headPairs(human) {
    if (!human) return F().headProfile({ headR: 0.105, headH: 0.19 }).pairs;
    const pairs = [];
    for (let j = 0; j <= 14; j += 1) {
      const y = (0.19 * j) / 14;
      pairs.push(j === 0 || j === 14 ? 0 : F().humanHeadRadius(y), y);
    }
    return pairs;
  }

  /** A plain head (lathe) with two dot eyes, in a skin colour; `human` uses the humanoid head's outline. */
  function headMesh(skin, human) {
    const pairs = headPairs(human);
    const pts = [];
    for (let i = 0; i < pairs.length; i += 2) pts.push(new THREE.Vector2(pairs[i], pairs[i + 1]));
    const g = new THREE.Group();
    const lathe = new THREE.LatheGeometry(pts, 28);
    g.add(new THREE.Mesh(lathe, new THREE.MeshStandardMaterial({ color: skin, roughness: 0.6 })));
    const eye = new THREE.MeshBasicMaterial({ color: 0x3a2418 });
    [-0.035, 0.035].forEach((x) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), eye);
      e.position.set(x, 0.1, human ? 0.098 : 0.104);
      g.add(e);
    });
    return g;
  }

  /** The tiny lit stage, built once on first use. */
  function ensureStage(renderer) {
    if (stage) return stage;
    const scene = new THREE.Scene();
    scene.environment = F().makeEnv(renderer);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(-1.5, 2, 2.5);
    scene.add(sun);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 5);
    cam.position.set(0.2, 0.26, 0.62);
    cam.lookAt(0, 0.125, 0);
    const rt = new THREE.WebGLRenderTarget(RT_SIZE, RT_SIZE);
    rt.texture.encoding = THREE.sRGBEncoding;
    const holder = new THREE.Group();
    scene.add(holder);
    stage = { scene, cam, rt, holder };
    return stage;
  }

  /** Fill the stage's holder with a head, its piece (and a hood's drape) for one tile. */
  function dress(st, spec, skin, human) {
    while (st.holder.children.length) st.holder.remove(st.holder.children[0]);
    st.holder.add(headMesh(skin, human));
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0,
    });
    st.holder.add(new THREE.Mesh(F().headPieceGeometry(spec), mat));
    const drape = F().headDrapeGeometry(spec);
    if (drape) st.holder.add(new THREE.Mesh(drape, mat));
  }

  /** Render the stage into a PIC x PIC canvas (read back once). */
  function readCanvas(renderer, st) {
    const buf = new Uint8Array(RT_SIZE * RT_SIZE * 4);
    renderer.readRenderTargetPixels(st.rt, 0, 0, RT_SIZE, RT_SIZE, buf);
    const tmp = document.createElement("canvas");
    tmp.width = tmp.height = RT_SIZE;
    tmp
      .getContext("2d")
      .putImageData(new ImageData(new Uint8ClampedArray(buf), RT_SIZE, RT_SIZE), 0, 0);
    const out = document.createElement("canvas");
    out.width = out.height = PIC;
    const ctx = out.getContext("2d");
    ctx.translate(0, PIC);
    ctx.scale(1, -1);
    ctx.drawImage(tmp, 0, 0, RT_SIZE, RT_SIZE, 0, 0, PIC, PIC);
    return out;
  }

  /** One job: render one head picture. Returns the finished canvas. */
  function renderHead(spec, skin, human) {
    const renderer = G.S.renderer;
    const st = ensureStage(renderer);
    const restore = keepRenderer(renderer);
    dress(st, spec, skin, human);
    renderer.setRenderTarget(st.rt);
    renderer.setClearColor(0xe8eef7, 1);
    renderer.clear();
    renderer.render(st.scene, st.cam);
    const out = readCanvas(renderer, st);
    restore();
    return out;
  }

  /** Copy a finished picture onto a tile canvas. */
  function paint(cv, src) {
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(src, 0, 0, cv.width, cv.height);
  }

  /** The grey stand-in a tile shows until its picture is ready (a plain head outline). */
  function placeholder(cv) {
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#e8eef7";
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "#c9d3e3";
    ctx.beginPath();
    ctx.ellipse(
      cv.width / 2,
      cv.height * 0.55,
      cv.width * 0.26,
      cv.height * 0.32,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  /**
   * A head picture for a head spec: a canvas at once (a stand-in), filled in by a Defer job (or
   * straight from the cache). `who` = { skin, human } of the hero being dressed.
   */
  function headPic(raw, who) {
    const spec = who.human && who.base ? F().humanHead(raw, who.base) : raw;
    const key = JSON.stringify([spec, who.human]);
    const cv = U.el("canvas", { cls: "kq-wd-pic kq-wd-headpic", "aria-hidden": "true" });
    cv.width = cv.height = PIC;
    if (done.has(key)) paint(cv, done.get(key));
    else {
      placeholder(cv);
      G.Defer.add(() => {
        const src = done.get(key) || renderHead(spec, who.skin, who.human);
        done.set(key, src);
        paint(cv, src);
      }, "wardrobe head picture");
    }
    return cv;
  }

  /** A pattern swatch: a base colour with the pattern painted over it (the shirt's own painter). */
  function patternPic(id, base, ink) {
    const cv = U.el("canvas", { cls: "kq-wd-pic kq-wd-patpic", "aria-hidden": "true" });
    cv.width = cv.height = 128;
    const c = cv.getContext("2d");
    c.fillStyle = base;
    c.fillRect(0, 0, 256, 256);
    c.save();
    c.scale(0.5, 0.5);
    const paintFn = F().PATTERN_PAINT[id];
    if (paintFn) paintFn(c, ink, true);
    c.restore();
    return cv;
  }

  /** Our own 24 x 24 outlines for the extras (constants, never player text). */
  const EXTRA_ICONS = {
    glasses:
      '<circle cx="7" cy="13" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="13" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11.2 12.5h1.6M2.8 11 1.5 9M21.2 11l1.3-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    backpack:
      '<path fill="currentColor" d="M9 2h6a2 2 0 0 1 2 2v1.3A5 5 0 0 1 20 10v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-9a5 5 0 0 1 3-4.7V4a2 2 0 0 1 2-2zm0 2v1h6V4zm-2 11v4h10v-4z"/>',
    watch:
      '<path fill="currentColor" d="M8 1h8l1 4H7zM7 19h10l-1 4H8zM12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm-.8 3v4.4l3 1.8.8-1.3-2.2-1.3V8z"/>',
    glasses_big:
      '<rect x="1.500" y="7.500" width="9.200" height="9.200" rx="3.600" fill="none" stroke="currentColor" stroke-width="2.800"/><rect x="13.300" y="7.500" width="9.200" height="9.200" rx="3.600" fill="none" stroke="currentColor" stroke-width="2.800"/><path d="M10.700 11.500h2.600" fill="none" stroke="currentColor" stroke-width="2.800"/>',
    scarf:
      '<path fill="currentColor" d="M5 5c2 2.200 12 2.200 14 0 1.600 1.200 2 3.600.8 5-1.500 1.700-3.400 2.300-5.300 2.600V21h-5v-8.300C7.400 12.400 5.600 11.700 4.200 10 3 8.600 3.400 6.200 5 5zM9.500 22h1.200v1.400H9.500zM11.400 22h1.200v1.400h-1.200zM13.300 22h1.200v1.400h-1.200z"/>',
    sling:
      '<path fill="currentColor" d="M4 2l2-.5 14 15-1.6 1.5zM9 15h10a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zm1 2v1.5h8V17z"/>',
  };

  /** A shoe, and a sandal, 24 x 24, seen from the side. */
  const SHOE =
    "M3 8c1.500 1 3.500 1 5 0l5.500 5.500c2 1 5 1 7 2.300.8.600 1 1.700.9 2.700H2.600C2 15 2.200 11 3 8zM2.600 19.300h18.900v1.500H2.600z";
  const SANDAL =
    "M2.500 17.500h19v2.600h-19zM4 16.700c1-3.400 2.600-5.700 4.400-6.700l2 1.600c-1.700 1-2.800 2.700-3.500 5.100zM12 16.700c.4-2.500 1.600-4.400 3.600-5.600l2.400 1.300c-1.600 1-2.600 2.400-2.900 4.300z";
  /** A pair's picture in its colour (our own constants, never player text). */
  function shoePic(hex, open) {
    const edge = '" stroke="rgba(190,198,215,0.9)" stroke-width="0.7" d="';
    const markup = '<path fill="' + hex + edge + (open ? SANDAL : SHOE) + '"/>';
    const el = U.svgFrom(markup, "kq-wd-pic");
    el.setAttribute("width", "44");
    el.setAttribute("height", "44");
    return el;
  }

  /** An extra's icon. */
  function extraIcon(id) {
    const el = U.svgFrom(EXTRA_ICONS[id] || EXTRA_ICONS.glasses, "kq-wd-pic kq-wd-extra");
    el.setAttribute("width", "44");
    el.setAttribute("height", "44");
    return el;
  }

  G.WardrobePics = { headPic, patternPic, extraIcon, shoePic, cached: () => done.size };
})((window.KQ = window.KQ || {}));
