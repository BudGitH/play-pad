/* Kampung Quest — the window pictures of the built facades (KQ.WorldParts.FacadeArt), PLAY-033. One sheet per region:
   a row per kind of opening (hotel glass, stone-set windows, apartment windows and balcony doors, timber lattice, shop
   windows, HDB windows ...), eight variants in a row (curtains, blinds, a lamp on), 256 px each. A second, smaller sheet
   holds what glows at night. The openings themselves (reveals, sills, frames in relief) are geometry: facade-kit.js.
   Generic buildings: no brand, no lettering. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const C = 256;
  const N = 8;
  const ROWS = {
    haramain: ["hotel", "stone", "flat", "timber", "shop", "doors"],
    kampung: ["hotel", "stone", "flat", "hdb", "shop", "doors"],
  };
  let rows = ROWS.kampung;

  /** A vertical gradient fill. stops: [[offset, colour], ...]. */
  function grad(g, x, y, w, h, stops) {
    const f = g.createLinearGradient(0, y, 0, y + h);
    stops.forEach(([o, c]) => f.addColorStop(o, c));
    g.fillStyle = f;
    g.fillRect(x, y, w, h);
  }
  const box = (g, c, x, y, w, h) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };

  /** Glass seen from outside by day: sky on top, a dim room below, a slanting reflection. */
  function glass(g, x, y, w, h, tone) {
    const t = [["#a9cbe0", "#4c6f86", "#23323d"], ["#b9d5e2", "#5d8196", "#2b3a44"], ["#95b9d0", "#3f6078", "#1c2a35"]][tone % 3]; // prettier-ignore
    grad(g, x, y, w, h, [[0, t[0]], [0.42, t[1]], [1, t[2]]]); // prettier-ignore
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.globalAlpha = 0.16;
    g.fillStyle = "#ffffff";
    [0.05, 0.5].forEach((o, i) => {
      g.beginPath();
      g.moveTo(x + w * o + h * 0.5, y);
      g.lineTo(x + w * (o + 0.22 - i * 0.12) + h * 0.5, y);
      g.lineTo(x + w * (o + 0.22 - i * 0.12), y + h);
      g.lineTo(x + w * o, y + h);
      g.fill();
    });
    g.restore();
  }

  /** Curtains (folds) hanging at both sides, `k` of the width each. */
  function curtains(g, x, y, w, h, k, c) {
    [x, x + w * (1 - k)].forEach((cx) => {
      box(g, c, cx, y, w * k, h);
      for (let i = 0; i < 5; i += 1) {
        box(g, "rgba(40,30,20,0.18)", cx + (w * k * i) / 5, y, 2, h);
        box(g, "rgba(255,255,255,0.22)", cx + (w * k * (i + 0.5)) / 5, y, 2, h);
      }
    });
  }

  /** A roller blind down to `k` of the height. */
  function blind(g, x, y, w, h, k, c) {
    box(g, c, x, y, w, h * k);
    for (let i = 0; i < h * k; i += 7) box(g, "rgba(0,0,0,0.08)", x, y + i, w, 2);
    box(g, "rgba(0,0,0,0.3)", x, y + h * k, w, 3);
  }

  /** The frame: outer members and `nx` x `ny` lights, each with a light and a dark edge. */
  function frame(g, x, y, w, h, nx, ny, c, t) {
    const bar = (bx, by, bw, bh) => {
      box(g, c, bx, by, bw, bh);
      box(g, "rgba(255,255,255,0.3)", bx, by, bw > bh ? bw : 1.5, bw > bh ? 1.5 : bh);
      box(g, "rgba(0,0,0,0.35)", bx + (bw > bh ? 0 : bw), by + (bw > bh ? bh : 0), bw > bh ? bw : 2, bw > bh ? 2 : bh); // prettier-ignore
    };
    for (let i = 0; i <= nx; i += 1) bar(x + ((w - t) * i) / nx, y, t, h);
    ny.forEach((o) => bar(x, y + (h - t) * o, w, t));
    bar(x, y, w, t);
    bar(x, y + h - t, w, t);
  }

  /** The shade a deep reveal throws on what is set back in it: under the head and down the sides. */
  function reveal(g, x, y, w, h) {
    grad(g, x, y, w, h * 0.3, [[0, "rgba(10,14,20,0.55)"], [1, "rgba(10,14,20,0)"]]); // prettier-ignore
    [0, 1].forEach((s) => {
      const f = g.createLinearGradient(x + (s ? w : 0), 0, x + (s ? w * 0.88 : w * 0.12), 0);
      f.addColorStop(0, "rgba(10,14,20,0.4)");
      f.addColorStop(1, "rgba(10,14,20,0)");
      g.fillStyle = f;
      g.fillRect(x, y, w, h);
    });
  }

  const CURTAIN = ["#e9dfcb", "#d9c39c", "#c9d3d8", "#e6cfc0"];

  /** What is behind the glass: curtains, a blind or nothing, by variant. */
  function dress(g, x, y, w, h, v) {
    if (v % 4 === 1) curtains(g, x, y, w, h, 0.26, CURTAIN[v % 4]);
    else if (v % 4 === 2) blind(g, x, y, w, h, 0.34 + 0.05 * v, "#dcd5c6");
    else if (v % 4 === 3) curtains(g, x, y, w, h, 0.42, CURTAIN[(v >> 1) % 4]);
  }

  const DRAW = {
    /** Floor-to-ceiling hotel glass with a thin bronze frame. */
    hotel(g, v) {
      glass(g, 0, 0, C, C, v);
      dress(g, 8, 8, C - 16, C - 16, v);
      if (v % 4) box(g, "rgba(120,170,205,0.2)", 0, 0, C, C);
      frame(g, 0, 0, C, C, 3, [0.26], "#8d8778", 7);
      reveal(g, 0, 0, C, C);
    },
    /** A window for a stone wall: two leaves and a fanlight in dark metal. */
    stone(g, v) {
      glass(g, 0, 0, C, C, v + 1);
      dress(g, 8, 70, C - 16, C - 78, v);
      frame(g, 0, 0, C, C, 2, [0.27], v % 2 ? "#4a4238" : "#3a464d", 11);
      reveal(g, 0, 0, C, C);
    },
    /** An apartment's sliding balcony door beside a window. */
    flat(g, v) {
      box(g, "#d9cfba", 0, 0, C, C);
      glass(g, 14, 22, 134, C - 26, v);
      dress(g, 20, 28, 122, C - 38, v);
      frame(g, 14, 22, 134, C - 26, 2, [], "#f1efe8", 9);
      glass(g, 172, 40, 72, 104, v + 1);
      if (v % 3 === 0) blind(g, 172, 40, 72, 104, 0.5, "#efe9da");
      frame(g, 172, 40, 72, 104, 1, [0.5], "#f1efe8", 8);
      box(g, "#cfd3d4", 176, 176, 64, 42); // the condenser
      for (let i = 0; i < 7; i += 1) box(g, "#8f989c", 182, 182 + i * 5, 34, 2);
      reveal(g, 0, 0, C, C);
    },
    /** A timber lattice shutter pair over carved panels, in eight wood colours. */
    timber(g, v) {
      const w = [
        "#6d4326",
        "#4f2f1c",
        "#7c5230",
        "#2f5a50",
        "#5e3a22",
        "#3c5f6a",
        "#87603a",
        "#5a3626",
      ][v];
      box(g, w, 0, 0, C, C);
      [8, 132].forEach((x) => {
        box(g, "rgba(0,0,0,0.62)", x, 14, 116, 158);
        for (let i = -8; i < 12; i += 1) lattice(g, w, x, 14, 116, 158, i * 17);
        box(g, "rgba(255,255,255,0.12)", x, 188, 116, 3);
        box(g, "rgba(0,0,0,0.28)", x + 10, 200, 96, 42);
        box(g, w, x + 16, 206, 84, 30);
      });
      frame(g, 0, 0, C, C, 2, [0.7], w, 9);
      reveal(g, 0, 0, C, C);
    },
    /** A lit shop seen through its window: shelves of goods, a lamp, somebody's display in front. */
    shop(g, v) {
      grad(g, 0, 0, C, C, [[0, "#fff0cc"], [0.6, "#e6bd86"], [1, "#9a7048"]]); // prettier-ignore
      const r = P.rng(900 + v * 31);
      const cols = [
        "#b5432f",
        "#2f7f6a",
        "#d9a22b",
        "#2f5f9a",
        "#8a3f6a",
        "#e8d3a4",
        "#5a7f3a",
        "#c86a3a",
      ];
      [70, 118, 166].forEach((y) => {
        for (let x = 12; x < C - 16; ) {
          const w = 9 + r() * 16;
          const h = 16 + r() * 22;
          box(g, cols[Math.floor(r() * 8)], x, y - h, w, h);
          box(g, "rgba(255,255,255,0.25)", x, y - h, 2, h);
          x += w + 2 + r() * 4;
        }
        box(g, "#6a4527", 6, y, C - 12, 6);
      });
      box(g, "#7a5232", 20, 196, C - 40, 60);
      box(g, "#a87a4c", 14, 190, C - 28, 9);
      for (let i = 0; i < 7; i += 1)
        box(g, cols[(i + v) % 8], 28 + i * 29, 170 + (i % 2) * 6, 20, 20);
      box(g, "rgba(150,190,215,0.16)", 0, 0, C, C);
      frame(g, 0, 0, C, C, 2, [], "#5a4a3a", 8);
      reveal(g, 0, 0, C, C);
    },
    /** Glass doors with long handles; every other one a timber pair. */
    doors(g, v) {
      if (v % 2) return DRAW.timber(g, v);
      glass(g, 0, 0, C, C, v);
      box(g, "rgba(255,214,150,0.35)", 0, 60, C, C - 60);
      frame(g, 0, 0, C, C, 2, [0.2], "#8a7345", 11);
      [108, 142].forEach((x) => box(g, "#f2e2b6", x, 96, 6, 96));
      reveal(g, 0, 0, C, C);
    },
    /** An HDB flat's casement windows: white or coloured frames, a grille, plants on the sill. */
    hdb(g, v) {
      glass(g, 0, 0, C, C, v);
      dress(g, 8, 8, C - 16, C - 16, v);
      if (v % 3 === 0)
        for (let i = 1; i < 12; i += 1) box(g, "rgba(240,240,235,0.65)", i * 21, 8, 2, C - 16);
      if (v % 3 === 0) [90, 170].forEach((y) => box(g, "rgba(240,240,235,0.65)", 8, y, C - 16, 3));
      frame(g, 0, 0, C, C, 4, [0.3], v % 4 === 2 ? "#4d5a60" : "#f4f3ee", 9);
      if (v % 4 === 1) for (let i = 0; i < 8; i += 1) box(g, i % 2 ? "#3f8a45" : "#5aa552", 22 + i * 27, 214 + (i % 3) * 5, 22, 34); // prettier-ignore
      reveal(g, 0, 0, C, C);
    },
  };

  /** One pair of crossing laths of the lattice. */
  function lattice(g, c, x, y, w, h, o) {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.strokeStyle = c;
    g.lineWidth = 5;
    [1, -1].forEach((s) => {
      g.beginPath();
      g.moveTo(s > 0 ? x + o : x + w - o, y);
      g.lineTo(s > 0 ? x + o + h : x + w - o - h, y + h);
      g.stroke();
    });
    g.restore();
  }

  const LIT = ["#ffd08a", "#ffc87a", "#ffe0ac", "#cfe0ff"];
  /** What glows at night: all of a shop window, about two in five of the others. */
  function glow(g, kind, v) {
    const on = kind === "shop" || kind === "doors" || [1, 3, 6].includes(v);
    if (!on || kind === "timber") {
      if (kind === "timber" && v % 3 === 0) box(g, "#5a3312", 4, 7, 120, 79);
      return;
    }
    if (kind === "shop") {
      g.save();
      g.scale(0.5, 0.5);
      DRAW.shop(g, v);
      g.restore();
      return;
    }
    grad(g, 5, 6, 118, 116, [[0, LIT[v % 4]], [1, "#b5702f"]]); // prettier-ignore
    box(g, "#1a1008", 62, 0, 5, 128);
    box(g, "#1a1008", 0, 34, 128, 5);
  }

  /** Draw a region's sheet: { map, emissiveMap }. */
  function sheet(region) {
    rows = ROWS[region];
    const a = P.Canvas.canvas(C * N, 2048);
    const b = P.Canvas.canvas((C * N) / 2, 1024);
    const [g, e] = [a.getContext("2d"), b.getContext("2d")];
    box(e, "#000", 0, 0, 1024, 1024);
    rows.forEach((kind, i) => {
      for (let v = 0; v < N; v += 1) {
        [
          [g, 1, () => DRAW[kind](g, v)],
          [e, 0.5, () => glow(e, kind, v)],
        ].forEach(([c, k, draw]) => {
          c.save();
          c.translate(v * C * k, i * C * k);
          c.beginPath();
          c.rect(0, 0, C * k, C * k);
          c.clip();
          draw();
          c.restore();
        });
      }
    });
    return { map: P.Canvas.tex(a, true), emissiveMap: P.Canvas.tex(b, true) };
  }

  /** Neutral wall cladding: fine stone panels in running bond (4 m x 4 m), so the building's own colour tints it. */
  function stonePanels() {
    const S = 512;
    const c = P.Canvas.canvas(S, S);
    const g = c.getContext("2d");
    const r = P.rng(4242);
    box(g, "#f4f2ee", 0, 0, S, S);
    for (let row = 0; row < 8; row += 1)
      for (let i = -1; i < 4; i += 1) {
        const x = i * 128 + (row % 2) * 64;
        const t = 226 + Math.floor(r() * 26);
        box(g, "rgb(" + t + "," + (t - 1) + "," + (t - 4) + ")", x + 1, row * 64 + 1, 126, 62);
        box(g, "rgba(255,255,255,0.5)", x + 1, row * 64 + 1, 126, 1.5);
        box(g, "rgba(90,80,66,0.34)", x, row * 64 + 62.5, 128, 1.5);
        box(g, "rgba(90,80,66,0.26)", x + 127, row * 64, 1.2, 64);
      }
    for (let i = 0; i < 5200; i += 1) {
      const l = r() < 0.5 ? "rgba(255,255,255,0.10)" : "rgba(110,96,78,0.07)";
      box(g, l, r() * S, r() * S, 1 + r() * 5, 1 + r() * 1.5);
    }
    return P.Canvas.tex(c, true);
  }

  /** The two facade materials of a region: the window sheet and the wall the openings are cut in. */
  function materials(region) {
    const art = sheet(region);
    const wall = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: stonePanels(),
      roughness: 0.84,
    });
    wall.map.wrapS = wall.map.wrapT = THREE.RepeatWrapping;
    wall.envMapIntensity = 0.55;
    const facade = new THREE.MeshStandardMaterial(
      Object.assign({ vertexColors: true, roughness: 0.32, metalness: 0.12 }, art),
    );
    facade.emissive.setHex(0xffffff);
    facade.emissiveIntensity = 0;
    facade.envMapIntensity = 0.8;
    facade.userData.cast = false;
    return { facade, cladding: wall };
  }

  /** The UV corners of one picture (anticlockwise from lower left), pulled in a little against bleeding. */
  function cell(kind, v) {
    const i = rows.indexOf(kind);
    if (i < 0) throw new Error("FacadeArt: no row " + kind);
    const e = 2 / 2048;
    const [u0, u1] = [v / N + e, (v + 1) / N - e];
    const [v0, v1] = [1 - (i + 1) / 8 + e, 1 - i / 8 - e];
    return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; // prettier-ignore
  }

  P.FacadeArt = { materials, cell, ROWS };
})((window.KQ = window.KQ || {}));
