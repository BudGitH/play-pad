/* ============================================================================
 * FILE: holy-walls.js
 * PURPOSE: The walls of the Haramain city blocks (KQ.WorldParts.HolyWalls): how a hotel, a stone-clad building and an
 *          apartment house divide their walls into bays and floors, and the arcade of shops at their foot. Every
 *          opening is set back behind real piers, sills, fins, balconies and timber bays.
 * BUSINESS CONTEXT: owner feedback "buildings: improve, it is blocky and flat" (PLAY-033). Generic buildings: no
 *   brand, no sign, no lettering; ornament is geometric.
 * DEPENDENCIES: facade-kit.js (the drawing board: panel, bar, archHead, pane), holy-city.js (blocks, colours `I`).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const F = () => P.Facade;
  const I = { wall: 0, trim: 1, dark: 2, accent: 3, wood: 4, roof: 5 };
  const BAY = 3.6;
  const H = 3.6;

  /** The solid ends of a wall: corner piers that also fill the corner between two walls. */
  function corners(w, y0, y1, half, d) {
    const e = w.side % 2 ? 0 : d;
    F().bar(w, -e, half, y0, y1, 0, d, I.wall, e ? "tb" : "tbl");
    F().bar(w, w.len - half, w.len + e, y0, y1, 0, d, I.wall, e ? "tb" : "tbr");
  }

  /** Glass hotels: `look` 0 deep floor edges and fins, 1 tall piers, 2 ribbon windows between solid bands. */
  function hotel(w, y0, y1, o, r) {
    const { bar, baysOf, pane, archHead } = F();
    const look = (o.seed >> 3) % 3;
    const b = baysOf(w.len, BAY);
    const step = look === 1 ? 2 : 3;
    const band = [0.2, 0.12, 0.62][look];
    for (let y = y0; y < y1 - 0.1; y += H) {
      for (let i = 0; i < b.n; i += 1) pane(w, "hotel", i * b.w, (i + 1) * b.w, y, y + H, 0, r);
      bar(
        w,
        0,
        w.len,
        y - band,
        y + band,
        0,
        look ? 0.3 : 0.62,
        look === 2 ? I.wall : I.trim,
        "lr",
      );
    }
    for (let i = 1; i < b.n; i += 1) {
      const major = i % step === 0;
      if (major) bar(w, i * b.w - 0.42, i * b.w + 0.42, y0, y1, 0, 0.8, I.wall, "tb");
      else if (look !== 2) bar(w, i * b.w - 0.08, i * b.w + 0.08, y0, y1, 0, 0.42, I.trim, "tb");
    }
    corners(w, y0, y1, 0.9, 0.8);
    if (look === 2 || y1 - y0 < H * 4) return;
    for (let i = 0; i < b.n; i += step) {
      const [u0, u1] = [i ? i * b.w : 0.5, Math.min(b.n, i + step) * b.w];
      const a = (u1 - u0) / 2 - 0.42;
      if (a > 1.5) archHead(w, (u0 + u1) / 2, a, y1 - 0.4, Math.min(a, H * 1.2), 0.76, I.wall);
    }
  }

  /** Is this bay one of the timber bays (a column of projecting lattice windows) of a stone wall? */
  const timberBay = (i, n, k) => n > 3 && (i + k) % 4 === 1 && i > 0 && i < n - 1;

  /** Stone-clad blocks: windows deep in the wall, arched on the top floor, some bays with timber oriels. */
  function stone(w, y0, y1, o, r) {
    const { bar, baysOf, pane, archHead } = F();
    const b = baysOf(w.len, BAY);
    const k = (o.seed >> 4) % 4;
    const half = b.w * 0.2;
    for (let y = y0; y < y1 - 0.1; y += H) {
      const top = y > y1 - H - 0.1;
      bar(w, 0, w.len, y - 0.42, y + 0.78, 0, 0.42, I.wall, "lr");
      bar(w, 0, w.len, y + 0.78, y + 0.9, 0, 0.56, I.trim, "lr");
      for (let i = 0; i < b.n; i += 1) {
        const [u0, u1] = [i * b.w + half, (i + 1) * b.w - half];
        pane(w, "stone", u0, u1, y + 0.9, y + H - 0.42, 0, r);
        if (top) archHead(w, (u0 + u1) / 2, (u1 - u0) / 2, y1 - 0.4, 1.0, 0.4, I.wall);
        else if (timberBay(i, b.n, k)) oriel(w, u0 - 0.1, u1 + 0.1, y, r);
      }
    }
    for (let i = 1; i < b.n; i += 1)
      bar(w, i * b.w - half, i * b.w + half, y0, y1, 0, 0.44, I.wall, "tb");
    corners(w, y0, y1, half, 0.44);
  }

  /** One floor of a timber oriel: a box of lattice standing 0.95 m out of the wall, with a lip under it. */
  function oriel(w, u0, u1, y, r) {
    const { bar, panel } = F();
    const [a, d] = [0.42, 1.25];
    const v = Math.floor(r() * 3);
    const uv = P.FacadeArt.cell("timber", v);
    bar(w, u0 - 0.1, u1 + 0.1, y + 0.18, y + 0.42, a, d + 0.1, I.wood);
    panel(w, "facade", u0, u1, y + 0.42, y + H - 0.2, d, 0, 1, uv);
    const S = w.skins.facade;
    const side = (u, s) => {
      const c = [[u, d], [u, a]].map(([p, q]) => [w.at(p, y + 0.42, q), w.at(p, y + H - 0.2, q)]); // prettier-ignore
      const q = s > 0 ? [c[0][0], c[1][0], c[1][1], c[0][1]] : [c[1][0], c[0][0], c[0][1], c[1][1]];
      S.quad(q, w.right.map((n) => n * s), 0, s > 0 ? [0.9, 0.5, 0.5, 0.9] : [0.5, 0.9, 0.9, 0.5], uv); // prettier-ignore
    };
    side(u0, -1);
    side(u1, 1);
    bar(w, u0 - 0.1, u1 + 0.1, y + H - 0.2, y + H + 0.02, a, d + 0.14, I.wood);
  }

  /** Apartment houses: painted walls, balconies with solid or barred fronts in pairs of bays, plain windows between. */
  function flats(w, y0, y1, o, r) {
    const { bar, baysOf, pane } = F();
    const b = baysOf(w.len, BAY);
    const k = o.seed % 2;
    for (let y = y0; y < y1 - 0.1; y += H) {
      bar(w, 0, w.len, y - 0.34, y + 0.12, 0, 0.26, I.trim, "lr");
      for (let i = 0; i < b.n; i += 1) {
        const [u0, u1] = [i * b.w + 0.34, (i + 1) * b.w - 0.34];
        if ((i + k) % 3 !== 2 && b.n > 1) {
          pane(w, "flat", u0, u1, y + 0.12, y + H - 0.34, 0, r);
          balcony(w, i * b.w + 0.12, (i + 1) * b.w - 0.12, y, o);
        } else {
          bar(w, u0, u1, y + 0.12, y + 1.0, 0, 0.2, I.wall, "lrb");
          pane(w, "stone", u0, u1, y + 1.0, y + H - 0.34, 0, r);
        }
      }
    }
    for (let i = 1; i < b.n; i += 1)
      bar(w, i * b.w - 0.34, i * b.w + 0.34, y0, y1, 0, 0.28, I.wall, "tb");
    corners(w, y0, y1, 0.5, 0.28);
  }

  /** A balcony: its slab and a front that is a wall or a rail with a coloured band. */
  function balcony(w, u0, u1, y, o) {
    const { bar } = F();
    const solid = (o.seed >> 5) % 2;
    bar(w, u0, u1, y - 0.06, y + 0.14, 0.26, 1.35, I.trim);
    if (solid) return bar(w, u0, u1, y + 0.14, y + 1.05, 1.22, 1.35, I.wall, "b");
    bar(w, u0, u1, y + 0.95, y + 1.05, 1.24, 1.34, I.dark);
    bar(w, u0, u1, y + 0.14, y + 0.95, 1.27, 1.31, I.accent, "tb"); // the panel stands on the slab and carries the rail
    return undefined;
  }

  const TOWER = { hotel, stoneHotel: stone, apartment: flats };

  /** The wall of a tower from y0 to y1 in the block's style. */
  function tower(w, y0, y1, o, r) {
    TOWER[o.style](w, y0, y1, o, r);
  }

  /** The foot of a far block nobody walks past: the tower's own wall down to the ground. */
  function plain(w, y0, y1, o, r) {
    (o.style === "apartment" ? flats : stone)(w, y0, y1, o, r);
  }

  /** One bay of the arcade: a shop window or a door under a sign and an awning, an arched window over it. */
  function arcadeBay(w, u0, u1, i, o, r) {
    const { bar, pane, archHead } = F();
    const um = (u0 + u1) / 2;
    const a = (u1 - u0) / 2;
    const door = i % 5 === 2;
    pane(w, door ? "doors" : "shop", u0, u1, door ? 0.1 : 0.55, 3.2, 0.05, r);
    if (!door) bar(w, u0, u1, 0, 0.55, 0, 0.3, I.dark, "lrb");
    bar(w, u0, u1, 3.2, 3.8, 0, 0.42, door ? I.trim : I.accent, "lr");
    if (!door && (i + o.seed) % 2 === 0) awning(w, u0, u1);
    pane(w, "stone", u0 + 0.15, u1 - 0.15, 4.35, 6.75, 0.02, r);
    bar(w, u0, u1, 4.05, 4.35, 0, 0.5, I.trim, "lr");
    archHead(w, um, a, 6.9, a * 0.8, 0.5, I.wall);
  }

  /** A sloping shop blind with its valance. */
  function awning(w, u0, u1) {
    const S = w.skins.cladding;
    const p = [[u0, 2.62, 1.5], [u1, 2.62, 1.5], [u1, 3.2, 0.42], [u0, 3.2, 0.42]].map((q) => w.at(...q)); // prettier-ignore
    const n = [w.out[0] * 0.47, 0.88, w.out[2] * 0.47];
    S.quad(p, n, I.accent, 1);
    S.quad([p[3], p[2], p[1], p[0]], n.map((v) => -v), I.accent, 0.6); // prettier-ignore
    F().bar(w, u0, u1, 2.4, 2.64, 1.47, 1.51, I.trim, "lr");
  }

  /** The foot of a block on a street: an arcade two floors high, then (tall blocks) stone floors up to `top`. */
  function street(w, top, o, r) {
    const { bar, baysOf, panel } = F();
    const b = baysOf(w.len, BAY);
    if (top > 7.3) stone(w, 7.2, top, o, r);
    if (o.fronts && o.fronts.includes(w.side))
      return panel(w, "cladding", 0, w.len, 0, 7.4, 0, I.wall, 1); // the modelled fronts stand here (holy-fronts.js)
    for (let i = 0; i < b.n; i += 1) arcadeBay(w, i * b.w + 0.42, (i + 1) * b.w - 0.42, i, o, r);
    for (let i = 1; i < b.n; i += 1) {
      bar(w, i * b.w - 0.42, i * b.w + 0.42, 0, 7.2, 0, 0.55, I.wall, "tb");
      bar(w, i * b.w - 0.5, i * b.w + 0.5, 0, 0.5, 0.55, 0.66, I.trim, "b");
    }
    corners(w, 0, 7.2, 0.6, 0.55);
    const e = w.side % 2 ? 0 : 0.85;
    return bar(w, -e, w.len + e, 6.9, 7.3, 0, 0.85, I.trim, e ? "" : "lr");
  }

  P.HolyWalls = { tower, street, plain };
})((window.KQ = window.KQ || {}));
