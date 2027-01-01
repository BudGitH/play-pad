/* ============================================================================
 * FILE: holy-city.js
 * PURPOSE: The city around the holy sites (KQ.WorldParts.HolyCity): generic hotel, stone-clad and
 *          apartment blocks with podiums, setback towers, parapets and rooftop tanks / air-conditioners,
 *          (the walls with their windows, sills, balconies and arcades are holy-walls.js), and a
 *          block-filling pass that packs every free lot of a city (taller near the mosque, lower further
 *          out) plus a backdrop ring of taller blocks beyond the play bounds so the horizon is a
 *          skyline, not empty sand.
 * BUSINESS CONTEXT: owner feedback "the area outside the Haram should look like the real
 *   environment". All blocks are generic (no brand, no sign, no lettering) and merge into the
 *   world batch through facade-kit.js.
 * DEPENDENCIES: holy-lots.js (free-lot test), holy-kit.js (solid), geo.js (Batch, rng),
 *   facade-kit.js, holy-walls.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const FLOOR_H = 3.6;
  const STONE = [0xeeddbe, 0xdcc199, 0xf1e8d6, 0xcfae84, 0xe4d2b8, 0xc4a27c, 0xe6cbb0];
  const PAINT = [0xf0e2c6, 0xe2bd8c, 0xd8cdb8, 0xebcfae, 0xcf9f74, 0xeeddc0, 0xc3c8c0];
  const GLASS = [0xf0e8da, 0xcfd0cc, 0xe0c9a4, 0xbca685, 0xebdcc2, 0xab9478, 0xdcd4c4];

  /** A hotel crown on the tallest blocks: a stepped lantern storey with a gold rim and a mast. */
  function crown(B, o, y) {
    const mx = (o.x0 + o.x1) / 2;
    const mz = (o.z0 + o.z1) / 2;
    [
      [5.2, 0, 2.6, 0xe9dcc0],
      [4.4, 2.6, 5.4, 0xf3ead6],
      [3.2, 5.4, 7.4, 0xe9dcc0],
    ].forEach(([w, a, b, c]) => {
      B.aabb("cladding", mx - w, y + a, mz - w, mx + w, y + b, mz + w, c);
      B.aabb("gold", mx - w - 0.3, y + b - 0.4, mz - w - 0.3, mx + w + 0.3, y + b, mz + w + 0.3, 0xd9b04a); // prettier-ignore
    });
    B.cyl("metal", mx, y + 11.5, mz, 0.22, 8.4, 6, 0xaab0b6);
  }

  /** Snap a height to whole floors (at least 3). */
  const floors = (h) => Math.max(3, Math.round(h / FLOOR_H)) * FLOOR_H;

  /** Rooftop clutter: a stair box, white water tanks and grey air-conditioner units. */
  function rooftop(B, o, y, r) {
    const w = o.x1 - o.x0;
    const d = o.z1 - o.z0;
    const cx = o.x0 + w * (0.3 + r() * 0.4);
    const cz = o.z0 + d * (0.3 + r() * 0.4);
    B.aabb("cladding", cx - 2, y, cz - 1.6, cx + 2, y + 2.9, cz + 1.6, 0xe9e0cc);
    B.aabb("cladding", cx - 2.2, y + 2.9, cz - 1.8, cx + 2.2, y + 3.1, cz + 1.8, 0xf6efe0);
    const tank = Math.min(3, 1 + Math.floor(w / 14));
    for (let i = 0; i < tank; i += 1)
      B.cyl("plastic", o.x0 + 3 + i * 3.2, y + 1.2, o.z0 + 3, 1.05, 2.4, 10, 0xf2f2ee);
    for (let i = 0; i < 4; i += 1) {
      const z = o.z0 + 2 + i * 2.2;
      if (z + 1.4 < o.z1 - 0.6)
        B.aabb("metal", o.x1 - 3.5, y, z, o.x1 - 2, y + 1.3, z + 1.4, 0xb8bec2);
    }
  }

  /** The colours of one block: [wall, trim, dark metal, accent, timber, roof] (the names are in I). */
  const I = { wall: 0, trim: 1, dark: 2, accent: 3, wood: 4, roof: 5 };
  const ACCENT = [0xb5482f, 0x2f7f6a, 0x2f5f9a, 0xa8762c, 0x7a3f6a, 0x1f5f4a];
  const WOOD = [0x6d4326, 0x4f2f1c, 0x7c5230, 0x2f5a50, 0x5e3a22, 0x3c5f6a];
  /** The palette of one block, picked by its seed. */
  function coloursOf(o) {
    const list = o.style === "hotel" ? GLASS : o.style === "apartment" ? PAINT : STONE;
    const wall = list[o.seed % list.length];
    const s = o.seed >> 2;
    return [wall, 0xfbf5e6, 0x5a5148, ACCENT[s % 6], WOOD[(s >> 1) % 6], 0xcfc3aa];
  }

  /** The boxes a tower is made of: wide ones step down at the ends, so a street is not a row of bricks. */
  function masses(o, r) {
    const ix = Math.min(3, (o.x1 - o.x0) * 0.12);
    const iz = Math.min(3, (o.z1 - o.z0) * 0.12);
    const box = { x0: o.x0 + ix, z0: o.z0 + iz, x1: o.x1 - ix, z1: o.z1 - iz, n: o.n };
    const [w, d] = [box.x1 - box.x0, box.z1 - box.z0];
    if (o.n < 6 || Math.max(w, d) < 20 || !o.solid) return [box];
    const k = 0.26 + r() * 0.1;
    const low = (f) => Math.max(2, Math.round(o.n * f));
    const [a, b] = [low(0.55 + r() * 0.3), low(0.55 + r() * 0.3)];
    const cut = w >= d ? ["x0", "x1", w, "z0", "z1"] : ["z0", "z1", d, "x0", "x1"];
    const at = (p, q, n, back) => {
      const m = Object.assign({}, box, { n });
      m[cut[0]] = box[cut[0]] + cut[2] * p;
      m[cut[1]] = box[cut[0]] + cut[2] * q;
      m[cut[3]] += back; // the wings stand a little behind the middle
      m[cut[4]] -= back;
      return m;
    };
    return [at(k, 1 - k, o.n, 0), at(0, k, a, 0.9), at(1 - k, 1, b, 0.9)];
  }

  /** How far the piers and sills of a street wall stand out of the block's face. */
  const PROUD = 0.55;

  /**
   * One collider for a block, out to its drawn walls. `flush` lists the sides (0 south, 1 east, 2 north, 3 west)
   * with no proud piers: those with modelled fronts (holy-fronts.js brings its own colliders) or a lobby.
   */
  function solidWalls(c, o, flush) {
    const out = (side) => (flush && flush.includes(side) ? 0 : PROUD);
    K().solid(c.colliders, o.x0 - out(3), o.z0 - out(2), o.x1 + out(1), o.z1 + out(0), "tower");
  }

  /** A forecourt block: podium at the street, the tower's masses over it, roofs and what stands on them. */
  function block(c, o) {
    const { B } = c;
    const F = P.Facade;
    const r = P.rng(o.seed);
    const podium = (o.h > 40 ? 4 : 2) * FLOOR_H;
    const pod = Math.min(o.h, podium);
    const s = F.skins();
    const foot = { x0: o.x0, z0: o.z0, x1: o.x1, z1: o.z1 };
    const n = Math.round((o.h - pod) / FLOOR_H);
    const spec = Object.assign({}, o, { n });
    if (o.solid) for (let side = 0; side < 4; side += 1) P.HolyWalls.street(F.wall(s, foot, side), pod, o, r); // prettier-ignore
    else for (let side = 0; side < 4; side += 1) P.HolyWalls.plain(F.wall(s, foot, side), 0, pod, o, r); // prettier-ignore
    F.roof(s, foot, pod, 0.9, 0.5, I);
    if (n > 0)
      masses(spec, r).forEach((m, i) => {
        const y1 = pod + m.n * FLOOR_H;
        for (let side = 0; side < 4; side += 1)
          P.HolyWalls.tower(F.wall(s, m, side), pod, y1, o, r);
        F.roof(s, m, y1, 1.1, 0.75, I);
        if (!i) rooftop(B, m, y1, r);
      });
    else rooftop(B, foot, pod, r);
    F.commit(B, s, coloursOf(o), foot);
    if (o.h > 70 && r() < 0.5) crown(B, o, o.h);
    if (o.solid) solidWalls(c, o, o.fronts || o.flush);
  }

  /** Limestone forecourt around a block (a walkable pad, so the blocks do not stand straight in sand). */
  function pad(B, o) {
    B.aabb("limestone", o.x0 - 3, 0, o.z0 - 3, o.x1 + 3, 0.12, o.z1 + 3, 0xe4d8bd);
  }

  /** Style from height: tall blocks are glass or stone hotels, mid-rise stone, low-rise apartments. */
  function styleFor(h, r) {
    if (h >= 50) return r() < 0.55 ? "hotel" : "stoneHotel";
    if (h >= 25) return r() < 0.5 ? "stoneHotel" : "apartment";
    return "apartment";
  }

  /** Height for a lot at distance `d` from the mosque: taller close in, lower further out. */
  function heightAt(d, r, cfg) {
    const base = cfg.hBase - d * cfg.hFall;
    return Math.min(cfg.hMax, Math.max(10.8, floors(base * (0.55 + r() * 0.9))));
  }

  /** Try to place a block in cell (cx, cz); returns true when it fits (free lot, clear of the rest). */
  function tryCell(c, cfg, free, r, cx, cz) {
    const w = cfg.cell[0] * (0.45 + r() * 0.3);
    const d = cfg.cell[1] * (0.45 + r() * 0.3);
    const x0 = cx + (cfg.cell[0] - w) * (0.15 + r() * 0.7);
    const z0 = cz + (cfg.cell[1] - d) * (0.15 + r() * 0.7);
    const box = { x0, z0, x1: x0 + w, z1: z0 + d };
    if (!free(box.x0, box.z0, box.x1, box.z1, 3)) return false;
    const dist = Math.hypot(cfg.origin[0] - (x0 + w / 2), cfg.origin[1] - (z0 + d / 2));
    box.h = heightAt(dist, r, cfg);
    box.style = styleFor(box.h, r);
    box.seed = Math.floor(r() * 1e6);
    box.solid = cfg.solid;
    block(c, box);
    if (cfg.pads) pad(c.B, box);
    free.addBuilt(x0 - 3, z0 - 3, x0 + w + 3, z0 + d + 3);
    return true;
  }

  /**
   * Fill the rectangle `area` ({x0, z0, x1, z1}) with blocks on a jittered grid. `keepIf(x, z)`
   * may veto a cell (the backdrop ring stays inside the hills). Returns how many blocks were placed.
   */
  function fill(c, cfg, free, area, keepIf) {
    const r = P.rng(cfg.seed);
    let n = 0;
    for (let x = area.x0; x < area.x1; x += cfg.cell[0]) {
      for (let z = area.z0; z < area.z1; z += cfg.cell[1]) {
        const ok =
          r() < cfg.density && (!keepIf || keepIf(x + cfg.cell[0] / 2, z + cfg.cell[1] / 2));
        if (ok && tryCell(c, cfg, free, r, x, z)) n += 1;
      }
    }
    return n;
  }

  P.HolyCity = { block, solidWalls, fill, pad, floors, FLOOR_H, I };
})((window.KQ = window.KQ || {}));
