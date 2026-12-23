/* Kampung Quest — the art atlas of the modelled environment (KQ.WorldParts.EnvArt): one canvas holding every picture a
   Blender asset shows on a card (gate readers, ticket screens, the line map, murals, tiles, clock faces, shop boards).
   Slots are drawn on first use, so each region pays only for what it places. `rect(name)` gives the UV rectangle;
   "label|TEXT|SUB|bg|fg" draws a plain signboard. The pictures themselves are in env-art-sg.js and env-art-holy.js.
   Generic and unbranded; no living beings and no sacred text are drawn as ornament. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const FONT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
  const DRAW = {}; // name -> { w, h, draw(g, w, h) }
  let atlas = null;
  let rects = new Map();

  /** Register pictures: { name: [w, h, (g, w, h) => void] }. */
  function add(table) {
    Object.assign(DRAW, table);
  }

  /** A fresh atlas for one region (2048 x 2048) and its two materials: matt "art" and self-lit "artLit". */
  function create(mats) {
    atlas = new P.Canvas.Atlas(2048, 2048);
    rects = new Map();
    const t = atlas.texture;
    const std = (o) =>
      new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, map: t }, o));
    mats.art = std({ roughness: 0.62, envMapIntensity: 0.5 });
    mats.artLit = std({
      roughness: 0.3,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: 0.5,
    });
    [mats.art, mats.artLit].forEach((m) => {
      m.userData.cast = false;
      m.userData.kqSkip = true;
      Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    });
    return atlas;
  }

  /** The UV rectangle of a picture, drawing it the first time. */
  function rect(name) {
    if (rects.has(name)) return rects.get(name);
    const d = name.startsWith("label|") ? label(name) : DRAW[name];
    if (!d) throw new Error("EnvArt: no picture named " + name);
    const [w, h, draw] = d;
    const s = atlas.alloc(w, h);
    const g = atlas.ctx;
    g.save();
    g.beginPath();
    g.rect(s.x, s.y, w, h);
    g.clip();
    g.translate(s.x, s.y);
    draw(g, w, h);
    g.restore();
    const e = 1.2 / atlas.size; // stay off the slot's rim: no bleeding from the neighbour
    const uv = [s.uv[0] + e, s.uv[1] + e, s.uv[2] - e, s.uv[3] - e];
    rects.set(name, uv);
    atlas.texture.needsUpdate = true;
    return uv;
  }

  /** "label|TEXT|SUB|bg|fg|w|h": a signboard with a title and an optional second line. */
  function label(name) {
    const [, text, sub, bg, fg, w, h] = name.split("|");
    return [
      Number(w) || 384,
      Number(h) || 96,
      (g, W, H) => {
        fill(g, bg || "#1f5fa8", 0, 0, W, H);
        words(
          g,
          text,
          W / 2,
          H * (sub ? 0.4 : 0.54),
          W * 0.92,
          H * (sub ? 0.5 : 0.62),
          fg || "#ffffff",
          900,
        );
        if (sub) words(g, sub, W / 2, H * 0.8, W * 0.9, H * 0.22, fg || "#ffffff", 700);
      },
    ];
  }

  /** A filled rectangle. */
  function fill(g, c, x, y, w, h) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }

  /** A filled rounded rectangle. */
  function round(g, c, x, y, w, h, r) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fill();
  }

  /** Centred text that shrinks to fit `maxW`; align "left" starts at x. */
  function words(g, text, x, y, maxW, px, c, weight, align) {
    let s = px;
    g.fillStyle = c;
    g.textAlign = align || "center";
    g.textBaseline = "middle";
    do {
      g.font = `${weight || 700} ${Math.round(s)}px ${FONT}`;
      s *= 0.92;
    } while (g.measureText(text).width > maxW && s > 6);
    g.fillText(text, x, y);
  }

  /** A filled polygon from [x, y] points. */
  function poly(g, c, pts) {
    g.fillStyle = c;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  }

  /** A stroked polyline. */
  function line(g, c, lw, pts) {
    g.strokeStyle = c;
    g.lineWidth = lw;
    g.lineJoin = g.lineCap = "round";
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }

  /** A filled circle or ellipse. */
  function disc(g, c, x, y, r, ry) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, r, ry || r, 0, 0, Math.PI * 2);
    g.fill();
  }

  P.EnvArt = {
    create,
    add,
    rect,
    kit: { fill, round, words, poly, line, disc },
    atlas: () => atlas,
  };
})((window.KQ = window.KQ || {}));
