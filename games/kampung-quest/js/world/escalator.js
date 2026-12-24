/* Kampung Quest — the station escalators (KQ.WorldParts.Escalator): two units per station (an up lane and a down
   lane), side by side, running east from the concourse (floor 0.12 m) up through an opening in the platform slab to
   the platform (5.65 m) at 30 degrees. Each unit has a steel skirt, glass balustrades, black handrails, an inclined
   truss underside, and a comb plate at each end where the steps slide out of sight.
   Static parts are built into the world Batch (`build`); the steps are ONE InstancedMesh for every lane (`create`),
   moved along the lane's path every frame by `update(dt)`: the only moving escalator part, one draw call.
   Pure numbers (`geom`, `lanes`, `pointAt`, `surfaceY`) are shared with the game side (js/game/escalator-ride.js),
   which carries the hero. Local x is metres east of the station's gate line (S.gate.x). */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const TAN = Math.tan(Math.PI / 6);
  const SIN = 0.5;
  const COS = Math.cos(Math.PI / 6);
  /** Step spacing along the path, tread depth, step width (m), and the tread speed along the path (m/s). */
  const PITCH = 0.4;
  const STEP_D = 0.39;
  const STEP_W = 0.9;
  const SPEED = 1.1;
  /** Flat steps at each end, comb plate length, local x of the first step, the plate start, the incline start. */
  const FLAT = 1.2;
  const PLATE = 0.6;
  const XB = -1.5;
  const XA = XB - PLATE;
  const XI0 = -0.3;
  /** Half the unit's outer width (steps 0.45 + side panel 0.14) and the distance between two lane centres. */
  const HALF_W = 0.59;
  const LANE_GAP = 1.18;
  /** Floor of the concourse, platform height above the viaduct deck, and where the platform slab opening starts. */
  const FLOOR0 = 0.12;
  const PLAT_RISE = 0.65;
  const HOLE_X0 = 3.0;
  /** Steps live on a ring of N x PITCH metres, from this path position on (everything outside the plates is seen). */
  const S_MIN = -0.4;

  /** The numbers of one unit: heights, incline end, flat end, plate end, step path length. */
  function geom(M) {
    const yb = FLOOR0;
    const yt = M.deckY + PLAT_RISE - 0.02;
    const rise = yt - yb;
    const xi1 = XI0 + rise / TAN;
    const xt = xi1 + FLAT;
    return {
      yb,
      yt,
      rise,
      lh: rise / SIN,
      xi1,
      xt,
      xe: xt + PLATE,
      total: FLAT + rise / SIN + FLAT,
    };
  }

  /** The two lanes of a station: the up lane (south) and the down lane (north). */
  function lanes(S, M) {
    const g = geom(M);
    const zn = S.hall.z0 + 0.91;
    return [
      { id: S.id + ":up", dir: 1, cx: S.gate.x, z: zn + LANE_GAP, g, station: S.id },
      { id: S.id + ":down", dir: -1, cx: S.gate.x, z: zn, g, station: S.id },
    ];
  }

  /** Local position {x, y} of the step-top line at path distance `s` from the first step (s < 0 = under the plate). */
  function pointAt(g, s) {
    if (s <= FLAT) return { x: XB + s, y: g.yb };
    if (s <= FLAT + g.lh) {
      const d = s - FLAT;
      return { x: XI0 + d * COS, y: g.yb + d * SIN };
    }
    return { x: g.xi1 + (s - FLAT - g.lh), y: g.yt };
  }

  /** The walking surface height at local x: the plates, the flats and the incline. */
  function surfaceY(g, x) {
    if (x <= XI0) return g.yb + (x < XB ? 0.02 : 0);
    if (x >= g.xi1) return g.yt + (x > g.xt ? 0.02 : 0);
    return g.yb + (x - XI0) * TAN;
  }

  /** The rectangle of concourse floor to leave out under the lower landing (world x / z). */
  function pitRect(S, M) {
    const L = lanes(S, M);
    return {
      x0: S.gate.x + XA,
      x1: S.gate.x + 1.1,
      z0: L[1].z - HALF_W,
      z1: L[0].z + HALF_W,
    };
  }

  /** The opening in the platform slab (world x / z) the escalators rise through. */
  function holeRect(S, M) {
    const L = lanes(S, M);
    const g = geom(M);
    return {
      x0: S.gate.x + HOLE_X0,
      x1: S.gate.x + g.xe,
      z0: L[1].z - HALF_W - 0.02,
      z1: L[0].z + HALF_W + 0.02,
    };
  }

  /* ------------------------------------------------------------------ static parts */

  /** A box along the path segment a -> b: perpendicular offsets h0..h1 from the path, z0..z1 across. */
  function seg(B, cx, key, a, b, o) {
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const len = Math.hypot(b.x - a.x, b.y - a.y) + (o.ext || 0) * 2;
    placeBox(B, cx, key, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, ang, len, o);
  }

  /** A box of `len` at path point v, tilted `ang`, offset along the path normal. */
  function placeBox(B, cx, key, v, ang, len, o) {
    const hm = (o.h0 + o.h1) / 2;
    const x = v.x - Math.sin(ang) * hm;
    const y = v.y + Math.cos(ang) * hm;
    B.box(key, cx + x, y, (o.z0 + o.z1) / 2, len, o.h1 - o.h0, o.z1 - o.z0, o.color, [0, 0, ang]);
  }

  /** The unit's path: bottom plate start, incline start, incline end, top plate end (local x, y). */
  function pathPts(g) {
    return [
      { x: XA, y: g.yb },
      { x: XI0, y: g.yb },
      { x: g.xi1, y: g.yt },
      { x: g.xe, y: g.yt },
    ];
  }

  /** One layer along the whole path (a box per segment plus a filler at each bend so the 30 degree kinks close). */
  function layer(B, cx, key, g, o) {
    const pts = pathPts(g);
    const angs = [];
    for (let i = 0; i < 3; i += 1) {
      seg(B, cx, key, pts[i], pts[i + 1], Object.assign({ ext: 0.02 }, o));
      angs.push(Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x));
    }
    [1, 2].forEach((i) => placeBox(B, cx, key, pts[i], (angs[i - 1] + angs[i]) / 2, 0.5, o));
  }

  /** The glass panel layer (a plane per segment and a filler per bend). */
  function glass(B, cx, g, z, o) {
    const pts = pathPts(g);
    const hm = (o.h0 + o.h1) / 2;
    const put = (v, ang, w) =>
      B.plane("glass", cx + v.x - Math.sin(ang) * hm, v.y + Math.cos(ang) * hm, z, w, o.h1 - o.h0, [
        0,
        0,
        ang,
      ]);
    const angs = [];
    for (let i = 0; i < 3; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      angs.push(ang);
      put({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, ang, Math.hypot(b.x - a.x, b.y - a.y) + 0.04);
    }
    [1, 2].forEach((i) => put(pts[i], (angs[i - 1] + angs[i]) / 2, 0.5));
  }

  /** One side of a unit: steel side panel, glass, handrail housing, black rubber handrail. */
  function side(B, cx, g, zc, s) {
    const a = zc + s * 0.45;
    const b = zc + s * HALF_W;
    const z0 = Math.min(a, b);
    const z1 = Math.max(a, b);
    layer(B, cx, "metal", g, { z0, z1, h0: -0.78, h1: 0.1, color: 0xa7adb3 });
    glass(B, cx, g, zc + s * 0.52, { h0: 0.1, h1: 0.92 });
    layer(B, cx, "metal", g, { z0, z1, h0: 0.92, h1: 1.02, color: 0x3c4045 });
    layer(B, cx, "dark", g, {
      z0: zc + s * 0.52 - 0.04,
      z1: zc + s * 0.52 + 0.04,
      h0: 1.02,
      h1: 1.08,
      color: 0x16171a,
    });
    [XA, g.xe].forEach((x) => {
      const y = x === XA ? g.yb : g.yt;
      B.aabb(
        "metal",
        cx + x - 0.07,
        y - 0.1,
        zc + s * 0.52 - 0.07,
        cx + x + 0.07,
        y + 1.1,
        zc + s * 0.52 + 0.07,
        0xa7adb3,
      );
    });
  }

  /** The comb plates (flush with the floors) with a yellow edge line where the steps come out. */
  function plates(B, cx, g, zc) {
    const z0 = zc - HALF_W;
    const z1 = zc + HALF_W;
    B.aabb("metal", cx + XA, g.yb - 0.1, z0, cx + XB, g.yb + 0.02, z1, 0x8d9399);
    B.aabb(
      "marking",
      cx + XB - 0.07,
      g.yb + 0.02,
      z0 + 0.14,
      cx + XB,
      g.yb + 0.022,
      z1 - 0.14,
      0xf2c230,
    );
    B.aabb("metal", cx + g.xt, g.yt - 0.1, z0, cx + g.xe, g.yt + 0.02, z1, 0x8d9399);
    B.aabb(
      "marking",
      cx + g.xt,
      g.yt + 0.02,
      z0 + 0.14,
      cx + g.xt + 0.07,
      g.yt + 0.022,
      z1 - 0.14,
      0xf2c230,
    );
  }

  /** One complete unit around lane centre `zc`: both sides, the underside, the plates. */
  function unit(B, cx, g, zc) {
    side(B, cx, g, zc, -1);
    side(B, cx, g, zc, 1);
    layer(B, cx, "dark", g, {
      z0: zc - HALF_W,
      z1: zc + HALF_W,
      h0: -0.82,
      h1: -0.72,
      color: 0x4a4f55,
    });
    plates(B, cx, g, zc);
  }

  /** Make a collider box and tag it with the level it belongs to ("low" = concourse, "high" = platform, none = both). */
  function addCol(ctx, x0, x1, z0, z1, lv) {
    const c = { minX: x0, maxX: x1, minZ: z0, maxZ: z1, kind: "rail" };
    if (lv) c.lv = lv;
    ctx.colliders.push(c);
  }

  /** The lane walls (the walker rides between them), the platform's safety rail at the opening, the machine end. */
  function colliders(ctx, S, M) {
    const L = lanes(S, M);
    const g = L[0].g;
    const cx = S.gate.x;
    const zn = L[1].z;
    const zs = L[0].z;
    const rows = [
      [zn - 0.61, zn - 0.55],
      [zn + 0.55, zs - 0.55],
      [zs + 0.55, zs + 0.61],
    ];
    rows.forEach(([a, b]) => {
      addCol(ctx, cx + XA, cx + HOLE_X0, a, b, "low");
      addCol(ctx, cx + HOLE_X0, cx + g.xe, a, b);
    });
    addCol(ctx, cx + HOLE_X0 - 0.1, cx + HOLE_X0, zn - 0.61, zs + 0.61, "high");
    addCol(ctx, cx + g.xe, cx + 11.8, zn - 0.7, zs + 0.7, "low");
  }

  /** Build one station's escalators (static parts and colliders). */
  function build(B, ctx, M, S) {
    const L = lanes(S, M);
    L.forEach((l) => unit(B, S.gate.x, l.g, l.z));
    const pit = pitRect(S, M);
    B.aabb("dark", pit.x0, -0.2, pit.z0, pit.x1, 0.01, pit.z1, 0x2a2c2e);
    colliders(ctx, S, M);
  }

  /* ------------------------------------------------------------------ collider levels */

  const FAR = 1e6;
  /** Park a collider far away (it keeps its box in `away`). */
  function hide(c) {
    if (c.away) return;
    c.away = { minX: c.minX, maxX: c.maxX, minZ: c.minZ, maxZ: c.maxZ };
    c.minX = c.maxX = c.minZ = c.maxZ = FAR;
  }

  /** Put a parked collider back. */
  function show(c) {
    if (!c.away) return;
    Object.assign(c, c.away);
    c.away = null;
  }

  /**
   * Switch the world to one floor: colliders tagged `lv` "low" (the concourse) work only while the hero is
   * down, those tagged "high" (the platform) only while the hero is up; the rest always work.
   */
  function setLevel(colliders, level) {
    colliders.forEach((c) => {
      if (!c.lv) return;
      if (c.lv === level) show(c);
      else hide(c);
    });
  }

  /** Tag the colliders added since index `from` with a level. */
  function tagFrom(list, from, lv) {
    for (let i = from; i < list.length; i += 1) list[i].lv = lv;
  }

  /* ------------------------------------------------------------------ the moving steps */

  /** The six faces of a box: normal and the four corners as [x, y, z] indices into [min, max] (counter-clockwise from outside). */
  const FACES = [
    [
      [1, 0, 0],
      [
        [1, 0, 1],
        [1, 0, 0],
        [1, 1, 0],
        [1, 1, 1],
      ],
    ],
    [
      [-1, 0, 0],
      [
        [0, 0, 0],
        [0, 0, 1],
        [0, 1, 1],
        [0, 1, 0],
      ],
    ],
    [
      [0, 1, 0],
      [
        [0, 1, 1],
        [1, 1, 1],
        [1, 1, 0],
        [0, 1, 0],
      ],
    ],
    [
      [0, -1, 0],
      [
        [0, 0, 0],
        [1, 0, 0],
        [1, 0, 1],
        [0, 0, 1],
      ],
    ],
    [
      [0, 0, 1],
      [
        [0, 0, 1],
        [1, 0, 1],
        [1, 1, 1],
        [0, 1, 1],
      ],
    ],
    [
      [0, 0, -1],
      [
        [1, 0, 0],
        [0, 0, 0],
        [0, 1, 0],
        [1, 1, 0],
      ],
    ],
  ];

  /** Push the six faces of a box [x0, y0, z0, x1, y1, z1] into flat arrays (position, normal, colour). */
  function addBox(out, b, hex) {
    const c = new THREE.Color(hex);
    const at = (q) => [b[q[0] ? 3 : 0], b[q[1] ? 4 : 1], b[q[2] ? 5 : 2]];
    FACES.forEach(([n, q]) =>
      [0, 1, 2, 0, 2, 3].forEach((i) => {
        out.pos.push(...at(q[i]));
        out.nor.push(...n);
        out.col.push(c.r, c.g, c.b);
      }),
    );
  }

  /** One BufferGeometry (position, normal, vertex colour) from a list of [box, hex] pairs. */
  function boxGeometry(list) {
    const out = { pos: [], nor: [], col: [] };
    list.forEach(([b, hex]) => addBox(out, b, hex));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(out.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(out.col, 3));
    return g;
  }

  /** One step: a dark block (its riser faces the lower step), a grey tread with grooves and yellow edges. Origin = tread top, centre. */
  function stepGeometry() {
    const d = STEP_D / 2;
    const w = STEP_W / 2;
    const list = [
      [[-d, -0.3, -w, d, -0.02, w], 0x2e3135],
      [[-d, -0.02, -w, d, 0, w], 0x6b7076],
      [[d - 0.05, 0, -w, d, 0.004, w], 0xf2c230],
      [[-d, 0, -w, d - 0.05, 0.004, -w + 0.04], 0xf2c230],
      [[-d, 0, w - 0.04, d - 0.05, 0.004, w], 0xf2c230],
    ];
    for (let z = -0.375; z < 0.4; z += 0.15)
      list.push([[-d, 0, z - 0.012, d - 0.05, 0.004, z + 0.012], 0x2a2d30]);
    return boxGeometry(list);
  }

  /** Write the translation of instance `k` straight into the matrix array (the rest stays identity). */
  function setPos(arr, k, x, y, z) {
    const o = k * 16;
    arr[o + 12] = x;
    arr[o + 13] = y;
    arr[o + 14] = z;
  }

  /** All steps of all lanes on their paths for the given tread phase (metres moved so far). */
  function placeSteps(mesh, all, N, g, phase) {
    const ring = N * PITCH;
    const arr = mesh.instanceMatrix.array;
    all.forEach((lane, li) => {
      for (let i = 0; i < N; i += 1) {
        const u = (((i * PITCH + lane.dir * phase) % ring) + ring) % ring;
        const p = pointAt(g, S_MIN + u);
        setPos(arr, li * N + i, lane.cx + p.x, p.y, lane.z);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** The steps of a station further away than this many metres are not drawn: 10 000 triangles for a few pixels. */
  const SEEN = 70;

  /**
   * The moving steps for every lane of every station.
   * @returns {object} `{ mesh, lanes, update(dt, at), state(), probe(id) }`; `at` {x, z} = where the hero is
   */
  function create(kit, M) {
    const all = [];
    M.stations.forEach((S) => all.push(...lanes(S, M)));
    const g = geom(M);
    const N = Math.floor((g.total + 0.8) / PITCH);
    const mesh = new THREE.InstancedMesh(stepGeometry(), kit.mats.plastic, all.length * N);
    mesh.name = "escalatorSteps";
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    for (let k = 0; k < all.length * N; k += 1) setPos(mesh.instanceMatrix.array, k, 0, 0, 0);
    [0, 5, 10, 15].forEach((e) => {
      for (let k = 0; k < all.length * N; k += 1) mesh.instanceMatrix.array[k * 16 + e] = 1;
    });
    const T = { phase: 0 };
    const draw = (at) => {
      const near = at ? all.filter((l) => Math.hypot(l.cx - at.x, l.z - at.z) < SEEN) : all;
      mesh.visible = near.length > 0;
      mesh.count = near.length * N;
      placeSteps(mesh, near, N, g, T.phase);
    };
    draw();
    return {
      mesh,
      lanes: all,
      update(dt, at) {
        T.phase = (T.phase + SPEED * dt) % (N * PITCH);
        draw(at);
      },
      state: () => ({ phase: T.phase, speed: SPEED, pitch: PITCH, steps: N, lanes: all.length }),
      probe: (id) => probeStep(all, id, N, g, T.phase),
    };
  }

  /** World position of step 0 of a lane right now (for tests: it moves in the lane's direction of travel). */
  function probeStep(all, id, N, g, phase) {
    const lane = all.find((l) => l.id === id);
    if (!lane) return null;
    const ring = N * PITCH;
    const u = (((lane.dir * phase) % ring) + ring) % ring;
    const p = pointAt(g, S_MIN + u);
    return { x: lane.cx + p.x, y: p.y, z: lane.z, s: S_MIN + u };
  }

  P.Escalator = {
    geom,
    lanes,
    pointAt,
    surfaceY,
    pitRect,
    holeRect,
    build,
    create,
    boxGeometry,
    setLevel,
    tagFrom,
    hide,
    show,
    SPEED,
    PITCH,
    XA,
    XB,
    XI0,
    PLAT_RISE,
    HOLE_X0,
    HALF_W,
  };
})((window.KQ = window.KQ || {}));
