/* ============================================================================
 * FILE: holy-haram.js
 * PURPOSE: Masjid al-Haram in Makkah (KQ.WorldParts.HolyHaram): the Kaaba (kiswah with its gold
 *          belt, door and curtain, silver Black Stone frame), Hijr Ismail, the white marble mataf, Maqam
 *          Ibrahim, the Zamzam taps, wudu taps, two-storey arcades, the great gate, Safa / Marwa with the
 *          mas'a lane and its green lights, and the minarets. The parts are Blender models
 *          (env-data-haram.js, features/kampung-quest-environment/models/haram_set.py).
 * BUSINESS CONTEXT: AC-H1. Distances are play-scale (the mas'a is 80 m). No faces, no people:
 *   buildings only. Anchors come from KQ.HOLY (js/data/holy-sites.js).
 * DEPENDENCIES: holy-kit.js, geo.js (Batch), env-kit.js (models).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const HALL_H = 9;
  const put = (c, name, x, y, z, rot, o) => P.Env.put(c.B, name, x, y, z, rot, o);

  /** The complex floor (off-white marble) and the whiter mataf disc with its dark rim. */
  function floors(c) {
    const B = c.B;
    B.aabb("marble", -60, 0, -58, 60, 0.1, 58, 0xcfc8b6);
    const disc = new THREE.CircleGeometry(26, 72).rotateX(-Math.PI / 2);
    B.geo("marble", disc, P.compose(0, 0.12, 0, 0, 1, 1, 1), 0xe6e1d3);
    const rim = new THREE.RingGeometry(25.4, 26.2, 72).rotateX(-Math.PI / 2);
    B.geo("tiles", rim, P.compose(0, 0.135, 0, 0, 1, 1, 1), 0x6d665c);
    const inner = new THREE.RingGeometry(11.6, 11.9, 64).rotateX(-Math.PI / 2);
    B.geo("tiles", inner, P.compose(0, 0.135, 0, 0, 1, 1, 1), 0xb8aa84);
  }

  /** The Kaaba in its kiswah (door wall faces -z, the Black Stone at the +x, -z corner). */
  function kaaba(c) {
    put(c, "kaaba", 0, 0.05, 0);
    K().solid(c.colliders, -5.6, -6.6, 5.6, 6.6, "tower");
  }

  /** Hijr Ismail: a low white semicircular wall on the -x side, centred on the Kaaba's -x wall. */
  function hijr(c) {
    const cx = -5;
    const r = 5.6;
    const n = 14;
    put(c, "hijr_wall", cx, 0.1, 0);
    for (let i = 0; i < n; i += 1) {
      const a0 = Math.PI / 2 + (i / n) * Math.PI;
      const a1 = Math.PI / 2 + ((i + 1) / n) * Math.PI;
      const x0 = cx + Math.cos(a0) * r;
      const z0 = Math.sin(a0) * r;
      const x1 = cx + Math.cos(a1) * r;
      const z1 = Math.sin(a1) * r;
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      K().solid(c.colliders, mx - 0.7, mz - 0.7, mx + 0.7, mz + 0.7, "hijr");
    }
    const floor = new THREE.CircleGeometry(r - 0.7, 24, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
    c.B.geo("tiles", floor, P.compose(cx, 0.14, 0, 0, 1, 1, 1), 0x9fb8a2);
  }

  /** Maqam Ibrahim: a gold-latticed glass lantern on a marble foot under a small gold dome. */
  function maqam(c) {
    const m = KQ.HOLY.makkah.maqamIbrahim;
    put(c, "maqam", m.x, 0.12, m.z);
    K().solid(c.colliders, m.x - 1.2, m.z - 1.2, m.x + 1.2, m.z + 1.2, "maqam");
  }

  /** The Zamzam taps under their canopy (holy-water.js runs the six streams), and water jugs along the west hall. */
  function zamzam(c) {
    const z = KQ.HOLY.makkah.zamzam;
    put(c, "zamzam_station", z.x, 0.1, z.z);
    K().solid(c.colliders, z.x - 3.4, z.z - 1.6, z.x + 3.4, z.z - 0.4, "counter");
    // the canopy's front posts, trimmed on the east where the walkway passes
    [-3.5, 3.25].forEach((d) =>
      K().solid(c.colliders, z.x + d - 0.17, z.z + 0.4, z.x + d + 0.17, z.z + 1, "post"),
    );
    [-33, -11, 11, 33].forEach((at) => {
      put(c, "zamzam_coolers", -58.7, 0.1, at, Math.PI / 2);
      K().solid(c.colliders, -59.2, at - 1.1, -58.3, at + 1.1, "counter");
    });
  }

  /** The ablution rows (men's south-west, women's north-west; the `wudu_tap_N` points sit here). */
  function wudu(c) {
    P.HolyWudu.build(c, "makkah");
  }

  /** The arch models an arcade can use: width, thickness, half-width of the opening. */
  const BAYS = {
    haram_bay: { w: 6.6, t: 1.2 },
    nabawi_bay: { w: 7, t: 1.4 },
    quba_bay: { w: 6, t: 0.8 },
  };

  /**
   * One arched run (an arcade) along x (axis "x", fixed z) or z, `n` bays, with pier colliders.
   * o.bay names the model; o.upper puts a second storey (the gallery) on the bays; the carved front looks to +z (or
   * +x), with o.back to -z (or -x).
   */
  function arcade(c, o) {
    const w = (o.to - o.from) / o.n;
    const hw = 2.4;
    const name = o.bay || "haram_bay";
    const t = BAYS[name].t / 2;
    const s = [w / BAYS[name].w, 1, 1];
    const turn = (o.axis === "x" ? 0 : Math.PI / 2) + (o.back ? Math.PI : 0);
    for (let i = 0; i < o.n; i += 1) {
      const mid = o.from + w * (i + 0.5);
      const x = o.axis === "x" ? mid : o.fixed;
      const z = o.axis === "x" ? o.fixed : mid;
      put(c, name, x, 0, z, turn, { s });
      if (o.upper) put(c, "haram_upper", x, HALL_H, z, turn, { s });
      const lo = [mid - w / 2, mid - hw];
      const hi = [mid + hw, mid + w / 2];
      [lo, hi].forEach((p) => {
        if (o.axis === "x")
          K().solid(c.colliders, p[0], o.fixed - t, p[1], o.fixed + t, "arcade-col");
        else K().solid(c.colliders, o.fixed - t, p[0], o.fixed + t, p[1], "arcade-col");
      });
    }
  }

  /** Slim round columns in a hall (one row) with gilt capitals; they are low colliders. */
  function columnRow(c, o) {
    for (let i = 0; i <= o.n; i += 1) {
      const t = o.from + ((o.to - o.from) * i) / o.n;
      const x = o.axis === "x" ? t : o.fixed;
      const z = o.axis === "x" ? o.fixed : t;
      put(c, "haram_column", x, 0.02, z);
      K().solid(c.colliders, x - 0.6, z - 0.6, x + 0.6, z + 0.6, "holy-col");
    }
  }

  /** Roof slabs and ceiling lamps over the halls and the mas'a lane. */
  function roofs(c) {
    const B = c.B;
    const slabs = [
      [-60, -58, 60, -44],
      [-60, 44, 60, 58],
      [-60, -44, -48, 44],
      [47, -44, 60, 44],
      [38.4, -44, 47, 44],
    ];
    slabs.forEach((s) => {
      B.aabb("whitePlaster", s[0], HALL_H, s[1], s[2], HALL_H + 0.8, s[3], 0xefe8d8);
      B.aabb("paint", s[0], HALL_H + 0.8, s[1], s[2], HALL_H + 1.1, s[3], 0xd8cfb8);
    });
    for (let x = -54; x <= 54; x += 12) {
      [-47.5, 54.5].forEach((z) => put(c, "haram_chandelier", x, HALL_H, z));
    }
  }

  /** Panels of the outer wall from (x0, z0) to (x1, z1) with their faces turned to `rot`; `off` moves them out. */
  function panels(c, x0, z0, x1, z1, rot) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.round(len / 6);
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n;
      put(c, "haram_wall", x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, rot, {
        s: [len / n / 6, 1, 1],
      });
    }
  }

  /** Outer walls with the gate opening on the north side (x -8..8), faced with modelled panels. */
  function outer(c) {
    const wl = (x0, z0, x1, z1) =>
      K().wall(c.B, c, { x0, z0, x1, z1, y1: 14.6, t: 1.6, key: "whitePlaster", free: true });
    // one collider a run, out to the face of the panels
    [
      [-61.2, -59.2, -8, -57.2],
      [8, -59.2, 61.2, -57.2],
      [-61.2, 57.2, 61.2, 59.2],
      [-61.2, -58, -59.2, 58],
      [59.2, -58, 61.2, 58],
    ].forEach(([x0, z0, x1, z1]) => K().solid(c.colliders, x0, z0, x1, z1, "mosque-wall"));
    wl(-60, -58, -8, -58);
    wl(8, -58, 60, -58);
    wl(-60, 58, 60, 58);
    wl(-60, -58, -60, 58);
    wl(60, -58, 60, 58);
    panels(c, -60, -58.8, -8, -58.8, Math.PI);
    panels(c, 8, -58.8, 60, -58.8, Math.PI);
    panels(c, -60, 58.8, 60, 58.8, 0);
    panels(c, -60.8, -58, -60.8, 58, -Math.PI / 2);
    panels(c, 60.8, -58, 60.8, 58, Math.PI / 2);
  }

  /** The great gate: a tall arch of two-coloured stone in a carved front, seen from the plaza and from the court. */
  function gate(c) {
    put(c, "haram_gate", 0, 0.02, -58, Math.PI);
    [-1, 1].forEach((s) => K().solid(c.colliders, s * 4.6, -60.2, s * 8, -55.8, "mosque-wall"));
  }

  /** Safa and Marwa: rocky marble-clad mounds at the two ends of the lane, with arched windows. */
  function hills(c) {
    const B = c.B;
    [-1, 1].forEach((s) => {
      const z = s * 42;
      B.aabb("marble", 39, 0.1, z - 2.4, 46, 0.6, z + 2.4, 0xd8d0c0);
      B.aabb("marble", 40, 0.6, z - 1.8, 45, 1.2, z + 1.8, 0xc9c0ae);
      K().solid(c.colliders, 39, z - 2.4, 46, z + 2.4, "rock"); // clear of the sa'i turn at z = ±39.2
      put(c, "safa_rock", 42.5, 1.15, z + s * 1.0, s > 0 ? Math.PI : 0, { s: [0.85, 1, 0.75] });
      put(c, "haram_bay", 42.7, 0, s * 43.9, 0, { s: [1.27, 1, 0.6] });
      B.cyl("greenLight", 42.7, 3.7, s * 43.45, 0.2, 0.2, 8, 0xffffff);
    });
    B.aabb("whitePlaster", 38.4, 0, -44.6, 47, 9, -43.8, 0xf0ead9);
    B.aabb("whitePlaster", 38.4, 0, 43.8, 47, 9, 44.6, 0xf0ead9);
    K().solid(c.colliders, 38.4, -44.9, 47, -43.5, "mosque-wall");
    K().solid(c.colliders, 38.4, 43.5, 47, 44.9, "mosque-wall");
  }

  /** The mas'a lane: its two arcaded walls, the green light strips (z -8..8) and ceiling lamps. */
  function masa(c) {
    const B = c.B;
    const lane = KQ.HOLY.makkah.masaLane;
    arcade(c, { axis: "z", fixed: 38.4, from: -44, to: 44, n: 14, upper: true, back: true });
    arcade(c, { axis: "z", fixed: 47, from: -44, to: 44, n: 14, back: true });
    const g = KQ.HOLY.makkah.greenLights;
    [37.9, 47.5].forEach((x) =>
      B.box("greenLight", x, 6.2, (g.z0 + g.z1) / 2, 0.12, 0.35, g.z1 - g.z0, 0xffffff),
    );
    B.box(
      "greenLight",
      lane.x + 0.7,
      HALL_H - 0.5,
      (g.z0 + g.z1) / 2,
      0.5,
      0.15,
      g.z1 - g.z0,
      0xffffff,
    );
    for (let z = -36; z <= 36; z += 12) {
      put(c, "haram_chandelier", 42.7, HALL_H, z, 0, { s: 0.8 });
    }
    B.aabb("marble", 38.4, 0.1, -44, 47, 0.14, 44, 0xd9d3c3);
  }

  /** Corner and gate minarets. */
  function towers(c) {
    const list = [
      { x: -57, z: -55, h: 72 },
      { x: 57, z: -55, h: 72 },
      { x: -57, z: 55, h: 72 },
      { x: 57, z: 55, h: 72 },
      { x: -14, z: -62, h: 64 },
      { x: 14, z: -62, h: 64 },
      { x: 62, z: 0, h: 60 },
    ];
    K().minarets(c.B, list, c);
  }

  /** Tall flood lamps around the courtyard (their halos glow at night). */
  function lights(c) {
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const x = Math.cos(a) * 33;
      const z = Math.sin(a) * 36 - (i === 7 ? 0.9 : 0); // that one stands clear of the walk along z = -36
      put(c, "haram_lamp", x, 0.02, z, a);
      K().solid(c.colliders, x - 0.45, z - 0.45, x + 0.45, z + 0.45, "post");
      c.lamps.push({ x, y: 9.8, z });
    }
  }

  /** Build the whole Haram into the context (batch + colliders). */
  function build(c) {
    floors(c);
    kaaba(c);
    hijr(c);
    maqam(c);
    zamzam(c);
    wudu(c);
    outer(c);
    arcade(c, { axis: "x", fixed: -44, from: -48, to: 38.4, n: 13, upper: true });
    arcade(c, { axis: "x", fixed: 44, from: -48, to: 38.4, n: 13, upper: true, back: true });
    arcade(c, { axis: "z", fixed: -48, from: -44, to: 44, n: 14, upper: true });
    [-51, 51].forEach((z) => columnRow(c, { axis: "x", fixed: z, from: -57, to: 57, n: 19 }));
    columnRow(c, { axis: "z", fixed: -54, from: -38, to: 38, n: 12 });
    columnRow(c, { axis: "z", fixed: 53.5, from: -38, to: 38, n: 12 });
    roofs(c);
    gate(c);
    hills(c);
    masa(c);
    towers(c);
    lights(c);
  }

  P.HolyHaram = { build, arcade };
})((window.KQ = window.KQ || {}));
