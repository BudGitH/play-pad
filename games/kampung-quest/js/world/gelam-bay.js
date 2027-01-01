/* Kampung Quest — the bay itself (KQ.WorldParts.GelamBay), PLAY-033: the water, the quay and its promenade with a white
   railing, the timber jetty and the boat hut, the road bridge and the MRT line's footings in the water, the moored
   bumboats, the far shore with the three-tower hotel, the petal museum and the big wheel, and the one bumboat the hero
   can ride (its own small group, moved by game/boat-ride.js). The plan is layout-gelam.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.CentreKit;
  const PI = Math.PI;
  const put = (...a) => P.Env.put(...a);

  /** A tileable ripple normal map drawn from a few crossing waves (no asset to load). */
  function rippleNormals() {
    const n = 128;
    const c = P.Canvas.canvas(n, n);
    const g = c.getContext("2d");
    const img = g.createImageData(n, n);
    const WAVES = [
      [3, 1, 1.0],
      [-2, 4, 0.8],
      [5, -3, 0.5],
      [7, 6, 0.32],
      [-9, 5, 0.24],
    ];
    const T = (PI * 2) / n;
    for (let i = 0; i < n * n; i += 1) {
      let dx = 0;
      let dy = 0;
      WAVES.forEach(([a, b, h]) => {
        const s = Math.cos((a * (i % n) + b * Math.floor(i / n)) * T + a) * h;
        dx += s * a;
        dy += s * b;
      });
      const v = new THREE.Vector3(-dx * 0.075, -dy * 0.075, 1).normalize();
      img.data.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(137, 150);
    return t;
  }

  /** The water: one big plane from the quay to the horizon. */
  function water(L) {
    const G = L.gelam;
    const w = 900;
    const map = rippleNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x14606e,
      roughness: 0.2,
      metalness: 0.05,
      normalMap: map,
      normalScale: new THREE.Vector2(0.38, 0.38),
      envMapIntensity: 1.1,
    });
    mat.userData.kqSkip = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 960).rotateX(-PI / 2), mat);
    m.position.set(G.quay + w / 2, G.water, 0);
    m.name = "bayWater";
    m.receiveShadow = true;
    return m;
  }

  /** The quay wall and the promenade: stone paving, a timber strip along the water, the railing with its gaps. */
  function quay(B, ctx, L) {
    const G = L.gelam;
    const q = G.quay;
    const p = G.promenade;
    B.aabb("concrete", q - 0.5, -2, -480, q, 0.1, 480, 0xcfc9bd);
    [
      [L.bounds.z0 + 1, -L.road.walk],
      [L.road.walk, L.bounds.z1 - 1],
    ].forEach(([a, b]) => {
      B.aabb("paving", p.x0, 0, a, q - 4, 0.12, b, 0xefe6d6);
      B.aabb("wood", q - 4, 0, a, q, 0.12, b, 0xc79a68);
      railing(B, ctx, q - 0.25, a, b, [G.jetty.z - 1.9, G.jetty.z + 1.9]);
    });
    for (let z = -64; z < 68; z += 12) {
      if (Math.abs(z) < 9 || Math.abs(z - G.jetty.z) < 4) continue;
      P.Gelam.lampPost(B, ctx, q - 4.6, z);
      if (z > 20 || z < -8) K().bench(B, ctx, q - 3.2, z + 6, -PI / 2);
    }
  }

  /** White railing along z from a to b at x, leaving the gap open. */
  function railing(B, ctx, x, a, b, gap) {
    const runs =
      gap[0] > a && gap[1] < b
        ? [
            [a, gap[0]],
            [gap[1], b],
          ]
        : [[a, b]];
    runs.forEach(([f, t]) => {
      const n = Math.round((t - f) / 3);
      const w = (t - f) / n;
      for (let i = 0; i < n; i += 1)
        put(B, "bay_rail", x, 0.1, f + w * (i + 0.5), PI / 2, { s: [w / 3, 1, 1] });
      K().col(ctx, x - 0.2, x + 0.5, f, t, "rail");
    });
  }

  /** The jetty, the ticket hut and the moored bumboats. */
  function boats(B, ctx, L) {
    const G = L.gelam;
    const j = G.jetty;
    put(B, "bay_jetty", j.x - 0.1, 0.02, j.z, PI / 2);
    B.floors.push({ minX: j.x - 0.5, maxX: j.x + 12, minZ: j.z - 1.8, maxZ: j.z + 1.8, y: 0.12 });
    [
      [j.x, j.x + 12, j.z + 1.6, j.z + 1.85],
      [j.x, j.x + 12, j.z - 1.85, j.z - 1.6],
      [j.x + 11.7, j.x + 12.1, j.z - 1.8, j.z + 1.8],
    ].forEach(([x0, x1, z0, z1]) => K().col(ctx, x0, x1, z0, z1, "rail"));
    put(B, "boat_hut", G.hut.x, 0.12, G.hut.z, PI);
    K().col(ctx, G.hut.x - 1.4, G.hut.x + 1.4, G.hut.z - 1.0, G.hut.z + 1.0, "stalls");
    P.Env.board(B, {
      x: G.hut.x,
      y: 2.78,
      z: G.hut.z - 1.56,
      w: 2.6,
      h: 0.5,
      rot: PI,
      text: "NAIK BOT",
      sub: "Bumboat ride round the bay",
      bg: "#14506a",
    });
    B.box("metal", G.hut.x, 2.78, G.hut.z - 1.52, 2.7, 0.58, 0.05, 0x8a6a45);
    [
      [349, 40, PI / 2 + 0.05, 0x2f6f4a, 0xd9a03a],
      [348.6, 56, PI / 2 - 0.04, 0x7a3a26, 0x2f8f9e],
      [349, -26, PI / 2 + 0.03, 0x24507a, 0xc8453a],
    ].forEach(([x, z, r, hull, roof]) =>
      put(B, "bumboat", x, G.water, z, r, { c: { hull, roof } }),
    );
  }

  /** The road bridge over the bay: a deck under the road, arches of piers, parapet rails on both sides. */
  function bridge(B, ctx, L) {
    const G = L.gelam;
    const w = L.road.walk;
    const end = G.far.x0;
    B.aabb("concrete", G.quay, -1.0, -w - 0.4, end, -0.21, w + 0.4, 0xd6d0c4);
    [-1, 1].forEach((s) => {
      const a = Math.min(s * L.road.half, s * w);
      B.aabb("concrete", G.quay, -0.21, a, end, 0, a + w - L.road.half, 0xd9d4c8); // under the pavement
      for (let x = G.quay + 1.5; x < end; x += 3) put(B, "bay_rail", x, 0.1, s * (w - 0.1), 0);
      K().col(ctx, G.quay, end, s * w - (s < 0 ? 0.3 : 0.1), s * w + (s < 0 ? 0.1 : 0.3), "rail");
    });
    for (let x = G.quay + 14; x < end; x += 22) {
      B.aabb("concrete", x - 1.2, -3, -w - 0.2, x + 1.2, -0.95, w + 0.2, 0xc4beb2);
      B.aabb("concrete", x - 1.8, -3, -w - 1, x + 1.8, -0.7, w + 1, 0xb4aea2);
    }
  }

  /** The footings of the MRT line's piers where they stand in the water. */
  function footings(B, L) {
    const M = L.centre.mrt;
    for (let x = M.x0 + 12; x < M.x1; x += 18)
      if (x > L.gelam.quay && x < L.gelam.far.x0)
        B.aabb(
          "concrete",
          x - 1.6,
          -3,
          (M.z0 + M.z1) / 2 - 2.6,
          x + 1.6,
          0.02,
          (M.z0 + M.z1) / 2 + 2.6,
          0xb4aea2,
        );
  }

  /** The far shore south of Pasir Ris (its ground is pasir-shore.js): the stone edge, the hotel, the museum, the wheel, garden trees. */
  function farShore(B, ctx, L) {
    const F = L.gelam.far;
    const { zone: Z, edge: E } = L.pasir;
    B.aabb("concrete", F.x0 - 1.5, -2, E.north, F.x0, 0.15, 480, 0xcfc9bd);
    B.aabb("paving", F.x0, 0, Z.z1 + 1, F.x0 + 10, 0.1, 180, 0xefe6d6);
    put(B, "bay_hotel", F.x0 + 30, 0, 62, -PI / 2);
    // the feet of two of its towers reach north of the hedge, where people can walk up to them
    K().col(ctx, 491.9, 497.5, 25.7, 28.9, "tower");
    K().col(ctx, 505.5, 510.8, 25.7, 28.9, "tower");
    put(B, "bay_museum", F.x0 + 20, 0, 104, 0.4);
    put(B, "bay_wheel", F.x0 + 16, 0, 148, -PI / 2);
    [176, 186, 195, 206, 218].forEach((z, i) =>
      put(B, "garden_tree", F.x0 + 14 + (i % 2) * 14, 0, z, i, {
        s: 1.5 + (i % 3) * 0.4,
        c: { rod: [0xb0598f, 0x7a4fa8, 0xc86a4a][i % 3] },
      }),
    );
  }

  /** The foam behind the moving boat: a pale V on the water that fades out astern (shown only during a ride). */
  function foam() {
    const pos = [];
    const col = [];
    const tri = (a, b, c) =>
      [a, b, c].forEach(([x, z, k]) => {
        pos.push(x, 0.16, z);
        col.push(1, 1, 1, k);
      });
    [-1, 1].forEach((s) => {
      const p = [
        [3.5, s * 1.2, 0.0],
        [-5, s * 1.5, 0.75],
        [-17, s * 6.5, 0],
        [-6, s * 0.2, 0.5],
      ];
      tri(p[0], p[1], p[3]);
      tri(p[1], p[2], p[3]);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(g, mat);
    m.name = "boatWake";
    m.visible = false;
    return m;
  }

  /** The bumboat that carries passengers: its own small batch in a group, waiting at the jetty's berth. */
  function ferry(kit, L) {
    const B = new P.Batch(P.Materials.UV_SCALES);
    put(B, "bumboat", 0, 0, 0, 0, { c: { hull: 0x8a2f26, roof: 0x2f8f83 } });
    const g = new THREE.Group();
    g.name = "bumboat";
    B.build(kit.mats, g);
    const b = L.gelam.jetty.berth;
    g.position.set(b.x, L.gelam.water, b.z);
    g.rotation.y = PI; // it waits with its bow to the quay
    g.add(foam());
    return g;
  }

  /** Build the waterfront; returns { group, boat, wake(on), update(dt) }. */
  function build(B, ctx, kit) {
    const L = ctx.L;
    quay(B, ctx, L);
    boats(B, ctx, L);
    bridge(B, ctx, L);
    footings(B, L);
    farShore(B, ctx, L);
    const sea = water(L);
    const boat = ferry(kit, L);
    const group = new THREE.Group();
    group.name = "gelamBay";
    group.add(sea, boat);
    let t = 0;
    return {
      group,
      boat,
      wake: (on) => (boat.getObjectByName("boatWake").visible = on),
      update(dt) {
        t += dt;
        sea.material.normalMap.offset.set(t * 0.02, t * 0.034);
        boat.position.y = L.gelam.water + Math.sin(t * 1.1) * 0.05;
        boat.rotation.z = Math.sin(t * 0.8) * 0.007;
      },
    };
  }

  P.GelamBay = { build };
})((window.KQ = window.KQ || {}));
