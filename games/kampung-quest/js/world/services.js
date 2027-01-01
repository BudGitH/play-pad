/* Kampung Quest — the barber's pole and the library (KQ.WorldParts.Services). The insides of the shop row are
   corner-shops.js and clinic.js. */
(function (KQ) {
  "use strict";
  const P = (KQ.WorldParts = KQ.WorldParts || {});

  /** The barber's spinning pole on the arcade (returned for animation); the shop itself is corner-shops.js. */
  function barberPole(B, u, S, group) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.9, 20, 1, true),
      barberMat(),
    );
    pole.position.set(u.x0 + 0.5, 2.2, S.z1 - 0.2);
    pole.name = "barberPole";
    group.add(pole);
    B.geo(
      "glass",
      P.cached("polecap", () => new THREE.SphereGeometry(0.14, 12, 8)),
      P.compose(pole.position.x, 2.72, pole.position.z, 0, 1, 1, 1),
    );
    B.cyl("chrome", pole.position.x, 1.7, pole.position.z, 0.15, 0.1, 12, 0xffffff);
    B.cyl("chrome", pole.position.x, 2.68, pole.position.z, 0.15, 0.06, 12, 0xffffff);
    return pole;
  }
  /** The barber pole's material: the striped texture, a little emissive so it glows. */
  function barberMat() {
    const t = P.Patterns.barber();
    t.repeat.set(1, 2);
    return new THREE.MeshStandardMaterial({
      map: t,
      roughness: 0.25,
      emissiveMap: t,
      emissive: 0xffffff,
      emissiveIntensity: 0.25,
    });
  }

  /** Library: concrete frame, glass front (south), shelves, front desk, sign. */
  function library(B, Lb, ctx) {
    const [x0, x1, z0, z1, h] = [Lb.x0, Lb.x1, Lb.z0, Lb.z1, Lb.h];
    B.aabb("tiles", x0, 0, z0, x1, 0.14, z1, 0xe8e0d2);
    B.aabb("concrete", x0, 0.14, z0, x1, h, z0 + 0.3, 0xd8d4cc);
    B.aabb("concrete", x0, 0.14, z0, x0 + 0.3, h, z1, 0xd8d4cc);
    B.aabb("concrete", x1 - 0.3, 0.14, z0, x1, h, z1, 0xd8d4cc);
    if (Lb.csign) B.aabb("concrete", x0 - 1, h, z0 - 1, x1 + 1, h + 0.6, z1 + 2.5, 0xe8e4dc);
    else P.TownFronts.library(B, Lb, ctx);
    const door = (x0 + x1) / 2;
    for (let x = x0; x <= x1; x += 4) {
      if (Math.abs(x - door) < 1) continue; // no pier in the way in
      B.box("concrete", x, h / 2, z1 + 2.3, 0.4, h, 0.4, 0xd8d4cc);
      P.collide(ctx.colliders, x - 0.2, x + 0.2, z1 + 2.1, z1 + 2.5, "column");
    }
    libFront(B, Lb, door, ctx);
    const sub = Lb.sub || "Kampung Library · Read & Play";
    const uv = (Lb.csign ? ctx.atlas2 : ctx.atlas).sign({
      ppm: Lb.csign ? 72 : undefined,
      w: 8,
      h: 1.0,
      text: Lb.text || "PERPUSTAKAAN",
      sub,
      bg: "#3b4a8a",
      bg2: "#2f3b70",
    });
    B.plane(Lb.csign ? "csign" : "sign", door, h + 0.3, z1 + 2.52, 7, 0.9, 0, uv);
    libShelves(B, Lb, ctx);
    B.aabb("wood", door - 1.8, 0.14, z1 - 4.4, door + 1.8, 1.05, z1 - 3.6, 0x9a6a3e);
    P.collide(ctx.colliders, door - 1.9, door + 1.9, z1 - 4.5, z1 - 3.5, "lib-desk");
    return { desk: { x: door, z: z1 - 2.8, facing: Math.PI } };
  }
  /** Glass shopfront with a framed door opening, and the shell colliders. */
  function libFront(B, Lb, door, ctx) {
    const [x0, x1, z0, z1, h] = [Lb.x0, Lb.x1, Lb.z0, Lb.z1, Lb.h];
    const gw = door - 1.6 - x0;
    B.plane("glass", x0 + gw / 2, h / 2, z1, gw, h, 0);
    B.plane("glass", x1 - gw / 2, h / 2, z1, gw, h, 0);
    B.plane("glass", door, h / 2 + 1.6, z1, 3.2, h - 3.2, 0);
    B.aabb("metal", door - 1.7, 3.1, z1 - 0.1, door + 1.7, 3.25, z1 + 0.05, 0x3a3f44);
    [-1.6, 1.6].forEach((o) =>
      B.aabb("metal", door + o - 0.06, 0.14, z1 - 0.1, door + o + 0.06, 3.1, z1 + 0.05, 0x3a3f44),
    );
    const c = ctx.colliders;
    P.collide(c, x0 - 0.2, x1 + 0.2, z0 - 0.2, z0 + 0.5, "lib");
    P.collide(c, x0 - 0.2, x0 + 0.5, z0, z1, "lib");
    P.collide(c, x1 - 0.5, x1 + 0.2, z0, z1, "lib");
    P.collide(c, x0, door - 1.6, z1 - 0.15, z1 + 0.15, "lib-glass");
    P.collide(c, door + 1.6, x1, z1 - 0.15, z1 + 0.15, "lib-glass");
  }

  /** Build the library's two banks of bookshelves down both sides, with colliders. */
  function libShelves(B, Lb, ctx) {
    for (let z = Lb.z0 + 2; z < Lb.z1 - 7; z += 3) {
      [
        [Lb.x0 + 1.5, Lb.x0 + 8],
        [Lb.x1 - 8, Lb.x1 - 1.5],
      ].forEach(([a, b]) => {
        B.aabb("wood", a, 0.14, z - 0.3, b, 2.1, z + 0.3, 0x6b4a2e);
        B.aabb("books", a + 0.05, 0.2, z + 0.3, b - 0.05, 2.05, z + 0.32, 0xffffff);
        B.aabb("books", a + 0.05, 0.2, z - 0.32, b - 0.05, 2.05, z - 0.3, 0xffffff);
        P.collide(ctx.colliders, a - 0.1, b + 0.1, z - 0.4, z + 0.4, "lib-shelf");
      });
    }
  }

  P.Services = { barberPole, library };
})((window.KQ = window.KQ || {}));
