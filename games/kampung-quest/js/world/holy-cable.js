/* Kampung Quest — the cable car between Makkah and Ta'if (KQ.WorldParts.HolyCable), PLAY-036: the two stations, the
   short cable and pylon outside each, the valley where the ride is filmed (far off the map) and the one red cabin, a
   small group of its own that game/cable-ride.js moves. Ta'if's station stands on the mountain edge; Makkah's stands on
   free ground east of the street x = 80. No operator's name or mark. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});
  const K = () => P.HolyKit;
  const PI = Math.PI;
  const FLOOR = 0.12;
  /** The cable hangs this far above the cabin's floor, on two strands this far either side (taif_set.py). */
  const HANG = 4;
  const STRAND = 2.2;

  /** The stations: centre, `out` = the way the cable leaves (+1 east, -1 west), the ground under its pylon. */
  const STATIONS = {
    makkah: { id: "cable_makkah", x: 106, z: 0, out: 1, ground: 0, pylon: 130 },
    taif: { id: "taif_station", x: 1042, z: -14, out: -1, ground: -20, pylon: 1016 },
  };
  /**
   * Places in a station's own axes (the model turns half round in Ta'if): in front of the door, the walk in to the
   * cabin's door, and where the cabin waits.
   */
  const WALK = [[-1.2, 5.6], [-1.2, 3.6], [1, 3.4], [4.4, 3.9], [4.4, 2.2]]; // prettier-ignore
  Object.values(STATIONS).forEach((s) => {
    s.at = (u, v) => ({ x: s.x + s.out * u, z: s.z + s.out * v });
    s.walk = WALK.map(([u, v]) => Object.values(s.at(u, v)));
    s.stand = s.walk[0];
    s.cabin = Object.assign({ y: FLOOR, rot: s.out > 0 ? 0 : PI }, s.at(4.4, STRAND));
  });
  /** The filmed valley: the cable from the low end (x0, y0) to the high end (x1, y1) on the line z. */
  const FILM = { x0: 1320, x1: 1560, y0: 17, y1: 46, z: -620, pylons: [1370, 1440, 1510] };
  /** The cable's height over the valley at x. */
  const heightAt = (x) => FILM.y0 + ((FILM.y1 - FILM.y0) * (x - FILM.x0)) / (FILM.x1 - FILM.x0);

  const has = (name) => Boolean(KQ.EnvData && KQ.EnvData.taif && KQ.EnvData.taif.t[name]);

  /** A straight piece of cable from a to b ({x, y, z}; same z). */
  function cable(B, a, b) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const g = new THREE.CylinderGeometry(0.06, 0.06, len, 6);
    g.rotateZ(Math.atan2(b.y - a.y, b.x - a.x) - PI / 2);
    B.geo("metal", g, P.compose((a.x + b.x) / 2, (a.y + b.y) / 2, a.z, 0, 1, 1, 1), 0x3a3f46);
    g.dispose();
  }

  /** Both strands of the cable from a to b ({x, y}), either side of the line z. */
  function strands(B, a, b, z) {
    [-STRAND, STRAND].forEach((d) => cable(B, { ...a, z: z + d }, { ...b, z: z + d }));
  }

  /** A pylon from the ground at `y` up to the cable at `top`. */
  function pylon(c, x, z, y, top) {
    const h = top - y;
    if (has("tf_pylon")) P.Env.put(c.B, "tf_pylon", x, y, z, 0, { s: [1, h / 12, 1] });
    else {
      c.B.box("metal", x, y + h / 2, z, 0.5, h, 0.5, 0xb9bec4, 0);
      c.B.box("metal", x, top + 0.1, z, 0.3, 0.2, 2.4, 0xb9bec4, 0);
    }
  }

  /** The station's platform and red roof, drawn plainly while the model is missing. */
  function stationStand(c, s) {
    const B = c.B;
    B.aabb("concrete", s.x - 6, 0, s.z - 4.5, s.x + 6, FLOOR, s.z + 4.5, 0xd8cfba);
    [-5.6, 5.6].forEach((dx) =>
      [-4.1, 4.1].forEach((dz) => B.cyl("paint", s.x + dx, 2.3, s.z + dz, 0.16, 4.6, 10, 0xf4efe4)),
    );
    B.box("paint", s.x, 4.85, s.z, 12.8, 0.35, 9.8, 0xc0392b, 0);
    B.box("paint", s.x, 5.2, s.z, 10, 0.35, 7, 0xc0392b, 0);
  }

  /** The station's walls (its own axes: [u0, v0, u1, v1]); the two doorways and the boarding side are open. */
  const WALLS = [[-6, -4.5, 6, -4.15], [-6, -4.5, -5.65, 4.5], [-6, 4.15, -4.5, 4.5], [-2.9, 4.15, -2, 4.5], [-0.4, 4.15, 6, 4.5]]; // prettier-ignore

  /** One station's building and walls. */
  function house(c, s) {
    if (has("tf_cable_station"))
      P.Env.put(c.B, "tf_cable_station", s.x, FLOOR - 0.04, s.z, s.cabin.rot); // prettier-ignore
    else stationStand(c, s);
    WALLS.forEach(([u0, v0, u1, v1]) => {
      const a = s.at(u0, v0);
      const b = s.at(u1, v1);
      K().solid(c.colliders, a.x, a.z, b.x, b.z, "house");
    });
  }

  /** One station with its board, the cable out to the first pylon and a lamp. */
  function station(c, city) {
    const s = STATIONS[city];
    house(c, s);
    const sub = city === "taif" ? "Down to Makkah" : "Up to Ta'if";
    const p = s.at(-4.9, 4.56);
    P.Env.board(c.B, { x: p.x, y: 3.6, z: p.z, w: 2.2, h: 0.55, rot: s.cabin.rot, text: "CABLE CAR", sub, bg: "#8a2a22", fg: "#fbe9c0" }); // prettier-ignore
    const top = FLOOR + HANG;
    const end = { x: s.pylon, y: top + (s.out > 0 ? 3 : 1) };
    strands(c.B, { x: s.x + s.out * 0.5, y: top }, end, s.z);
    pylon(c, s.pylon, s.z, s.ground, end.y);
    K().solid(c.colliders, s.pylon - 0.8, s.z - 0.8, s.pylon + 0.8, s.z + 0.8, "post");
    c.lamps.push({ x: s.x, y: 3.8, z: s.z });
  }

  /** The valley under the filmed ride: ground, rocks, junipers, ridges and the cable on its pylons. */
  function valley(c) {
    const B = c.B;
    const mid = (FILM.x0 + FILM.x1) / 2;
    B.aabb("sand", mid - 260, -1, FILM.z - 200, mid + 260, 0, FILM.z + 200, 0xb3a184);
    const end = (x) => ({ x, y: heightAt(x) });
    strands(B, end(FILM.x0 - 30), end(FILM.x1 + 30), FILM.z);
    FILM.pylons.forEach((x) => pylon(c, x, FILM.z, 0, heightAt(x)));
    for (let i = 0; i < 90; i += 1) scatter(c, i);
    for (let x = FILM.x0 - 30; x <= FILM.x1 + 30; x += 66) {
      if (!has("tf_ridge")) break;
      P.Env.put(B, "tf_ridge", x, -1, FILM.z - 56, 0, { s: 1.6 });
      P.Env.put(B, "tf_ridge", x, -1, FILM.z + 72, PI, { s: 1.6 });
    }
  }

  /** The i-th rock or juniper of the valley, spread the same way every time. */
  function scatter(c, i) {
    const x = FILM.x0 - 30 + ((i * 47) % 300);
    const z = FILM.z - 70 + ((i * 29) % 140);
    const tree = i % 3 === 0;
    const name = tree ? (i % 2 ? "tf_juniper_a" : "tf_juniper_b") : ["tf_rock_a", "tf_rock_b", "tf_rock_c"][i % 3]; // prettier-ignore
    const s = tree ? 1.6 : 2 + (i % 4);
    if (has(name)) P.Env.put(c.B, name, x, -0.1, z, i, { s });
    else if (tree) c.B.cyl("paint", x, 1.6, z, 0.9, 3.4, 8, 0x4f6f4a);
    else c.B.box("paint", x, s * 0.3, z, s * 1.6, s * 0.7, s * 1.2, 0x8a7a68, i % 3);
  }

  /** The stations, pylons and the filmed valley, into the static batch. */
  function build(c) {
    station(c, "makkah");
    station(c, "taif");
    valley(c);
  }

  /** The red cabin drawn plainly (floor, corner posts, waist-high sides, roof and hanger), while the model is missing. */
  function cabinStand(group) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.5 });
    const add = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      group.add(m);
    };
    add(2.8, 0.1, 2, 0, -0.05, 0);
    add(2.9, 0.16, 2.1, 0, 2.35, 0);
    add(0.1, 1.6, 0.1, 0, 3.2, 0);
    [-1, 1].forEach((x) => [-1, 1].forEach((z) => add(0.09, 2.3, 0.09, x * 1.36, 1.15, z * 0.96)));
    add(2.8, 0.75, 0.07, 0, 0.375, -0.98);
    [-1.38, 1.38].forEach((x) => add(0.07, 0.75, 2, x, 0.375, 0));
  }

  /** The cabin group with `park(city)`: it waits at that city's station. */
  function cabin(kit) {
    const group = new THREE.Group();
    group.name = "cableCabin";
    if (has("tf_cabin"))
      P.Env.pieces("tf_cabin").forEach((p) => {
        group.add(new THREE.Mesh(p.geometry, kit.mats[p.key] || kit.mats.paint));
      });
    else cabinStand(group);
    group.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
    const api = {
      group,
      held: false,
      park(city) {
        const s = STATIONS[city] || STATIONS.taif;
        if (api.held) return;
        group.position.set(s.cabin.x, s.cabin.y, s.cabin.z);
        group.rotation.y = s.cabin.rot;
      },
    };
    api.park("makkah");
    return api;
  }

  P.HolyCable = { build, cabin, STATIONS, FILM, heightAt, HANG, STRAND };
})((window.KQ = window.KQ || {}));
