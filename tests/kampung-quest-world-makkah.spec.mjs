// Kampung Quest PLAY-018 (M1, M2, W1-W4): Makkah's east road. Jamarat, Mina, Muzdalifah and Arafah sit east of the
// Haram in the true order along one road, the old edge wall is gone, the new outer edge stops the hero, the map lists
// the sites, and the draw calls stay under budget at each. Feature record: features/kampung-quest-world/notes-makkah.md.
// Run: npx playwright test tests/kampung-quest-world-makkah.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const HOLY = "/games/kampung-quest/index.html?region=haramain&still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const SITES = ["jamarat", "mina", "muzdalifah", "arafah"];

let page = null;
const errors = [];
test.afterAll(async () => {
  if (page) await page.close();
});
test.describe.configure({ mode: "serial", timeout: 150_000 });

async function shared(browser) {
  if (page) return page;
  page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(HOLY);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 90_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 30_000 }).toBe(true);
  return page;
}

test("M1: the sites are east of the Haram in the true order along one road, and the area is 2x", async ({
  browser,
}) => {
  const p = await shared(browser);
  const r = await kq(p, () => {
    const h = window.KQ.HOLY.hajj;
    const along = (s) => (s.z > -90 ? 315 - 62 + (s.z + 106) : s.x - 62);
    const o = ["jamarat", "mina", "muzdalifah", "arafah"].map((k) => ({
      k,
      x: h[k].x,
      s: along(h[k]),
    }));
    return { o, area: window.KQ.WorldParts.HolyHajj.area() };
  });
  r.o.forEach((s) => expect(s.x).toBeGreaterThan(125));
  expect(r.o[0].s).toBeLessThan(r.o[1].s + 100); // Jamarat sits at Mina's Makkah-side end
  expect(r.o[1].s).toBeLessThan(r.o[2].s);
  expect(r.o[2].s).toBeLessThan(r.o[3].s);
  expect(r.o[3].s).toBeGreaterThan(500); // Arafah is the far end of the road: 500-760 m along it
  expect(r.o[3].s).toBeLessThan(760);
  expect(r.area).toBeGreaterThanOrEqual(2 * 435 * 360);
});

/** Browser-side: the walk-graph route (nodes) between two POIs, by breadth-first search. */
function routeBetween(from, to) {
  const w = window.KQ.Game.S.world;
  const g = w.walkGraph;
  const adj = g.nodes.map(() => []);
  g.edges.forEach((e) => (adj[e[0]].push(e[1]), adj[e[1]].push(e[0])));
  const a = w.pois[from].node;
  const prev = new Map([[a, -1]]);
  const q = [a];
  for (let i = 0; i < q.length; i += 1) {
    adj[q[i]].forEach((n) => !prev.has(n) && (prev.set(n, q[i]), q.push(n)));
  }
  const out = [];
  for (let n = w.pois[to].node; n !== -1 && prev.has(n); n = prev.get(n)) out.unshift(g.nodes[n]);
  return out.map((n) => [n.x, n.z]);
}

test("M1/W2: a walk Haram -> Jamarat -> Mina -> Muzdalifah -> Arafah meets no wall", async ({
  browser,
}) => {
  const p = await shared(browser);
  const stops = ["forecourt", "jamarat", "mina", "muzdalifah", "arafah"];
  const legs = await kq(
    p,
    ([fn, names]) => {
      const route = new Function("return " + fn)();
      return names.slice(1).map((n, i) => route(names[i], n));
    },
    [routeBetween.toString(), stops],
  );
  legs.forEach((l) => expect(l.length).toBeGreaterThan(1));
  const r = await kq(
    p,
    (pts) => {
      const G = window.KQ.Game;
      const bad = [];
      let len = 0;
      pts.forEach((leg) => {
        for (let i = 0; i + 1 < leg.length; i += 1) {
          const [a, b] = [leg[i], leg[i + 1]];
          const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
          len += n;
          for (let k = 0; k <= n; k += 1) {
            const x = a[0] + ((b[0] - a[0]) * k) / n;
            const z = a[1] + ((b[1] - a[1]) * k) / n;
            if (G.Collide.blockedAt(G.S.world.colliders, x, z, 0.33)) bad.push([x, z]);
          }
        }
      });
      return { bad: bad.slice(0, 5), len };
    },
    legs,
  );
  expect(r.bad).toEqual([]);
  expect(r.len).toBeGreaterThan(500);
});

test("W2: no wall at the old east edge; the new outer edge stops the hero; the old west ground is open desert", async ({
  browser,
}) => {
  const p = await shared(browser);
  const r = await kq(p, () => {
    const G = window.KQ.Game;
    const c = G.S.world.colliders;
    const at = (x, z) => Boolean(G.Collide.blockedAt(c, x, z, 0.33));
    const stop = (x, z) => {
      const pos = { x, z };
      G.Collide.settle(c, pos, 0.33);
      return Math.hypot(pos.x - x, pos.z - z);
    };
    return {
      oldEdge: [-90, -30, 20, 100].map((z) => at(125.5, z) || at(126.5, z)),
      eastWall: at(411.5, -100) && at(411.5, 20),
      southWall: at(300, 451.5),
      westOfLeg: at(188.5, 300),
      pushedBack: stop(411.5, -100) > 0.5,
      oldMinaOpen: [at(-180, -40), at(-260, 40), at(-220, -10)],
    };
  });
  expect(r.oldEdge.filter(Boolean).length).toBeLessThanOrEqual(1); // a hotel may stand there; never a wall along the edge
  expect(r.eastWall).toBe(true);
  expect(r.southWall).toBe(true);
  expect(r.westOfLeg).toBe(true);
  expect(r.pushedBack).toBe(true);
  expect(r.oldMinaOpen).toEqual([false, false, false]);
});

test("W3: the map lists the four sites on the east road", async ({ browser }) => {
  const p = await shared(browser);
  const r = await kq(p, () => {
    const G = window.KQ.Game;
    const list = G.MapPlaces.list(G.S, "makkah");
    return ["jamarat", "mina", "muzdalifah", "arafah"].map((id) => {
      const it = list.find((q) => q.id === id);
      return it ? { id, x: Math.round(it.x), z: Math.round(it.z) } : { id, x: null };
    });
  });
  r.forEach((s) => expect(s.x, s.id).toBeGreaterThan(125));
});

test("W4/Q1: each site loads with < 450 draw calls and no errors; the sites' STAND spots are walkable", async ({
  browser,
}) => {
  const p = await shared(browser);
  for (const k of SITES) {
    const r = await kq(
      p,
      (key) => {
        const st = window.KQ.Holy.STAND[key];
        window.__kq.setMinute(600);
        window.__kq.place(st.x, st.z, st.yaw);
        for (let i = 0; i < 120; i += 1) window.KQ.Game.Loop.frame(1 / 30, i < 119);
        const w = window.KQ.Game.S.world;
        return {
          calls: window.__kq.stats().calls,
          blocked: Boolean(window.KQ.Game.Collide.blockedAt(w.colliders, st.x, st.z, 0.33)),
          city: w.city(),
        };
      },
      k,
    );
    expect(r.blocked, k).toBe(false);
    expect(r.city, k).toBe("makkah");
    expect(r.calls, k).toBeLessThan(450);
  }
  expect(errors).toEqual([]);
});

test("M1: Holy.goTo(site) lands on the site (rituals and the tawaf guide use these keys)", async ({
  browser,
}) => {
  const p = await shared(browser);
  for (const k of SITES) {
    const d = await kq(
      p,
      (key) => {
        window.KQ.Holy.goTo(key, { instant: true });
        for (let i = 0; i < 20; i += 1) window.KQ.Game.Loop.frame(1 / 30, true);
        const h = window.__kq.state().hero || window.__kq.state().pos || {};
        const site = window.KQ.HOLY.hajj[key];
        const pos = window.KQ.Game.S.player ? window.KQ.Game.S.player.pos : h;
        return Math.hypot(pos.x - site.x, pos.z - site.z) - site.r;
      },
      k,
    );
    expect(d, k).toBeLessThan(25);
  }
});

/** Browser-side: ride a trip to its end, noting what was seen on the way (injected into the page as source). */
function runTrip(o) {
  const G = window.KQ.Game;
  const out = {
    seated: false,
    riding: false,
    doorsOpen: false,
    near: 99,
    skipShown: false,
    aboard: 0,
    wheels: [],
  };
  out.ok = G.Shuttle.ride(o.from, o.to);
  for (let i = 0; i < o.max; i += 1) {
    G.Loop.frame(1 / 30, true);
    const d = window.__kq.shuttle();
    if (d.doors > 0.9) out.doorsOpen = true;
    if (d.skip) out.skipShown = true;
    if (d.seated) {
      out.seated = true;
      out.aboard = Math.max(out.aboard, d.aboard);
      const p = G.S.player.pos;
      out.near = Math.min(out.near, Math.hypot(p.x - d.bus.x, p.z - d.bus.z));
    }
    if (d.riding && !out.riding) {
      out.riding = true;
      out.wheels = wheelsOf(G.S.scene);
      if (o.skip) G.HomeSeq.skip();
    }
    if (!d.active && i > 5) break;
  }
  const pos = G.S.player.pos;
  return Object.assign(out, {
    end: window.__kq.shuttle(),
    locked: G.S.player.locked,
    x: pos.x,
    z: pos.z,
  });
}

/** Browser-side: the visible wheel meshes of the shuttle bus with their widest extent in metres. */
function wheelsOf(scene) {
  const list = [];
  scene.updateMatrixWorld(true); // quiet frames do not render, so refresh the transforms first
  scene.traverse((o) => {
    if (o.name !== "wheel" || !o.isMesh) return;
    let up = o;
    while (up && !(up.userData && up.userData.vehicle)) up = up.parent;
    if (!up || up.userData.vehicle.kind !== "bus") return; // a parked car's or motorcycle's
    up = o;
    while (up && up.visible) up = up.parent;
    if (up) return; // hidden somewhere up the tree
    const box = new THREE.Box3().setFromObject(o);
    const bus = window.__kq.shuttle().bus;
    const near =
      Math.hypot((box.min.x + box.max.x) / 2 - bus.x, (box.min.z + box.max.z) / 2 - bus.z) < 8;
    if (near) list.push({ size: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) });
  });
  return list;
}

/** Start a trip from a stop's stand point and run it to the end in the page; returns what was seen on the way. */
async function trip(p, from, to, skip) {
  const stand = await kq(p, (id) => window.KQ.WorldParts.HolyShuttle.byId(id).stand, from);
  await kq(
    p,
    ([x, z]) => {
      window.__kq.setMinute(660);
      window.__kq.place(x, z, 0);
      window.KQ.Game.Loop.frame(1 / 30, true);
    },
    [stand.x, stand.z],
  );
  return kq(p, ([src, args]) => new Function(src)()(args), [
    wheelsOf.toString() + "\nreturn (" + runTrip.toString() + ");",
    { from, to, skip, max: 2400 },
  ]);
}

test("M3: the shuttle: board at the Haram, sit inside among pilgrims, ride, get off at Mina (stops, doors)", async ({
  browser,
}) => {
  const p = await shared(browser);
  const ids = await kq(p, () =>
    window.KQ.Game.S.world.interactables
      .filter((i) => i.id.indexOf("shuttle_") === 0)
      .map((i) => i.id),
  );
  expect(ids.sort()).toEqual([
    "shuttle_arafah",
    "shuttle_haram",
    "shuttle_mina",
    "shuttle_muzdalifah",
  ]);
  const r = await trip(p, "haram", "mina", false);
  expect(r.ok).toBe(true);
  expect(r.seated).toBe(true);
  expect(r.riding).toBe(true);
  expect(r.doorsOpen).toBe(true);
  expect(r.skipShown).toBe(true);
  expect(r.near).toBeLessThan(3); // the hero rode inside the bus
  expect(r.aboard).toBeGreaterThan(3);
  expect(r.end.active).toBe(false);
  expect(r.end.visible).toBe(false);
  expect(r.locked).toBe(false);
  expect(Math.hypot(r.x - 252, r.z + 98.6)).toBeLessThan(3); // got off at Mina's stop
  expect(errors).toEqual([]);
});

test("M3: the shuttle runs every way, Skip jumps to the stop, and the wheels are real, visible meshes", async ({
  browser,
}) => {
  const p = await shared(browser);
  const legs = [
    ["mina", "arafah", true],
    ["arafah", "muzdalifah", false],
    ["muzdalifah", "haram", true],
  ];
  for (const [from, to, skip] of legs) {
    const r = await trip(p, from, to, skip);
    const at = await kq(p, (id) => window.KQ.WorldParts.HolyShuttle.byId(id).stand, to);
    expect(r.ok, from + " -> " + to).toBe(true);
    expect(r.end.active).toBe(false);
    expect(Math.hypot(r.x - at.x, r.z - at.z), from + " -> " + to).toBeLessThan(3);
    expect(r.wheels.length, "wheels").toBeGreaterThanOrEqual(2);
    r.wheels.forEach((w) => expect(w.size).toBeGreaterThan(0.8)); // the bus's tyres are 0.91 m high
  }
  expect(errors).toEqual([]);
});

test("M3: the shuttle chooser offers the other three stops; a trip stays under the draw-call budget", async ({
  browser,
}) => {
  const p = await shared(browser);
  const labels = await kq(p, () => {
    window.__kq.place(252, -98.6, 0);
    window.KQ.Game.Shuttle.press("shuttle_mina");
    return [...document.querySelectorAll(".kq-card button")].map((b) => b.textContent);
  });
  expect(labels).toEqual(expect.arrayContaining(["The Haram", "Muzdalifah", "Arafat", "Not now"]));
  expect(labels).not.toContain("Mina");
  const calls = await kq(p, () => {
    document
      .querySelectorAll(".kq-card button")
      .forEach((b) => b.textContent === "Not now" && b.click());
    window.KQ.Game.Shuttle.ride("mina", "haram");
    let worst = 0;
    for (let i = 0; i < 700; i += 1) {
      window.KQ.Game.Loop.frame(1 / 30, i % 40 !== 0);
      if (i % 40 === 0) worst = Math.max(worst, window.__kq.stats().calls);
    }
    window.KQ.Game.HomeSeq.skip();
    return worst;
  });
  expect(calls).toBeLessThan(450);
});

test("M3: the fountains, the oasis pond and the Zamzam streams flow: time-driven shaders, three draw calls in all", async ({
  browser,
}) => {
  const p = await shared(browser);
  const r = await kq(p, () => {
    const G = window.KQ.Game;
    window.__kq.setMinute(660);
    window.__kq.place(0, -70, Math.PI);
    for (let i = 0; i < 10; i += 1) G.Loop.frame(1 / 30, true);
    const W = window.KQ.WorldParts.HolyWater;
    const parts = ["holyWater", "holyJets", "holyDrops"].map((n) => G.S.scene.getObjectByName(n));
    const t0 = W.uniforms.time.value;
    G.Loop.frame(1 / 30, false);
    const t1 = W.uniforms.time.value;
    const R = G.S.renderer;
    const calls = () => {
      const c0 = R.info.render.calls; // the game resets the counter itself, so take a difference
      R.render(G.S.scene, G.S.camera);
      return R.info.render.calls - c0;
    };
    calls(); // warm-up: the first render after a frame also runs the shadow pass
    const withWater = calls();
    parts.forEach((m) => (m.visible = false));
    const without = calls();
    parts.forEach((m) => (m.visible = true));
    return {
      found: parts.map(Boolean),
      moved: t1 - t0,
      extra: withWater - without,
      fountains: W.FOUNTAINS.length,
    };
  });
  expect(r.found).toEqual([true, true, true]);
  expect(r.moved).toBeGreaterThan(0.01); // the water clock runs with the world
  expect(r.fountains).toBe(3); // the third is on the square of the Hijaz quarter
  expect(r.extra).toBeGreaterThanOrEqual(1);
  expect(r.extra).toBeLessThanOrEqual(3); // water + jets + droplets, for every fountain together
  expect(errors).toEqual([]);
});

/** Browser-side: ride until seated, render, then check the hero is on screen and no bus part is between lens and head. */
function heroInView() {
  const G = window.KQ.Game;
  window.__kq.place(140, -98.6, 0);
  G.Loop.frame(1 / 30, true);
  G.Shuttle.ride("haram", "arafah");
  for (let i = 0; i < 1500 && !window.__kq.shuttle().riding; i += 1) G.Loop.frame(1 / 30, true);
  for (let i = 0; i < 40; i += 1) G.Loop.frame(1 / 30, true);
  G.Loop.frame(1 / 30, false); // renders: the camera is now where the player sees it
  const cam = G.S.camera;
  cam.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(G.S.player.group);
  const head = new THREE.Vector3(
    (box.min.x + box.max.x) / 2,
    box.max.y - 0.25,
    (box.min.z + box.max.z) / 2,
  );
  const ndc = head.clone().project(cam);
  const corners = [box.min.x, box.max.x].flatMap((x) =>
    [box.min.y, box.max.y].flatMap((y) =>
      [box.min.z, box.max.z].map((z) => new THREE.Vector3(x, y, z).project(cam)),
    ),
  );
  const bus = G.S.scene.children.find((o) => o.name === "vehicle-bus" && o.visible);
  const ray = new THREE.Raycaster(
    cam.position.clone(),
    head.clone().sub(cam.position).normalize(),
    0.05,
    cam.position.distanceTo(head),
  );
  const blockers = ray
    .intersectObject(bus, true)
    .filter((h) => h.object.isMesh && h.object.visible);
  return {
    seated: window.__kq.shuttle().seated,
    head: { x: ndc.x, y: ndc.y, z: ndc.z },
    onScreen: corners.every((c) => Math.abs(c.x) <= 1 && Math.abs(c.y) <= 1 && c.z < 1),
    dist: cam.position.distanceTo(head),
    blockers: blockers.map((h) => h.object.name + "@" + h.distance.toFixed(2)),
  };
}

test("M3: inside the bus the camera frames the seated hero from the aisle: on screen, nothing in front of him", async ({
  browser,
}) => {
  const p = await shared(browser);
  const r = await kq(p, new Function("return (" + heroInView.toString() + ")")());
  expect(r.seated).toBe(true);
  expect(Math.abs(r.head.x)).toBeLessThan(0.6); // his head is on screen, near the middle
  expect(Math.abs(r.head.y)).toBeLessThan(0.8);
  expect(r.onScreen, "his whole body box is on screen").toBe(true);
  expect(r.dist).toBeGreaterThan(1.2);
  expect(r.dist).toBeLessThan(3.5);
  expect(r.blockers, "no seat back or pole between the lens and his head").toEqual([]);
  await kq(p, () => window.KQ.Game.HomeSeq.skip());
  expect(errors).toEqual([]);
});

/** Browser-side: the blue hero arrow's pixels within 28 view-pixels of where it should be: centroid and count. */
function heroArrowOnCanvas(near) {
  const cv = document.querySelector(".kq-bm-canvas");
  const ctx = cv.getContext("2d");
  const { data, width, height } = ctx.getImageData(0, 0, cv.width, cv.height);
  const k = cv.width / window.__kq.map().size.w;
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (
        data[i] < 90 &&
        data[i + 1] < 130 &&
        data[i + 2] > 200 &&
        Math.hypot(x / k - near.x, y / k - near.y) < 28
      ) {
        sx += x;
        sy += y;
        n += 1;
      }
    }
  }
  return n ? { x: sx / n / k, y: sy / n / k, n } : null;
}

/** Browser-side: face north (-z) and see where a point 12 m east of the hero lands on the 3D screen. */
function eastInThreeD() {
  const G = window.KQ.Game;
  window.__kq.setMinute(660);
  window.__kq.place(140, -98.6, Math.PI); // facing north (-z): east is on the right in the 3D view too
  G.Loop.frame(1 / 30, true);
  G.Loop.frame(1 / 30, false);
  G.S.camera.updateMatrixWorld(true);
  const pos = G.S.player.pos;
  const ndc = (dx) => new THREE.Vector3(pos.x + dx, 1.2, pos.z).project(G.S.camera);
  return { here: ndc(0).x, east: ndc(12).x };
}

/** Browser-side: the big map's own view maths for the hero, points 12 m east / north, the Kaaba and Arafat. */
function mapPoints() {
  const v = window.__kq.map();
  const view = { w: v.size.w, h: v.size.h, cx: v.cx, cz: v.cz, scale: v.scale };
  const to = (x, z) => window.KQ.Sim.MapView.toScreen(view, x, z);
  const place = (id) => v.places.find((q) => q.id === id);
  const hero = window.__kq.state().pos;
  return {
    hero: to(hero.x, hero.z),
    east: to(hero.x + 12, hero.z),
    north: to(hero.x, hero.z - 12),
    kaaba: to(place("kaaba").x, place("kaaba").z),
    arafah: to(place("arafah").x, place("arafah").z),
  };
}

test("M2: the map is a true top view: +x is right, north (-z) is up; Arafat sits below and right of the Haram", async ({
  browser,
}) => {
  const p = await shared(browser);
  const r = await kq(p, eastInThreeD);
  expect(r.east, "in 3D, facing north, +x is to the right").toBeGreaterThan(r.here + 0.01);
  await kq(p, () => window.KQ.Game.BigMap.open());
  await expect.poll(() => kq(p, () => window.__kq.map().open)).toBe(true);
  const m = await kq(p, mapPoints);
  const arrow = await kq(p, heroArrowOnCanvas, m.hero);
  expect(m.east.x, "a point 12 m east is right of the hero's marker").toBeGreaterThan(m.hero.x);
  expect(m.north.y, "a point 12 m north (-z) is above the hero's marker").toBeLessThan(m.hero.y);
  expect(m.arafah.x, "Arafat is right of the Haram").toBeGreaterThan(m.kaaba.x);
  expect(m.arafah.y, "Arafat is below the Haram (south)").toBeGreaterThan(m.kaaba.y);
  expect(arrow?.n ?? 0, "the hero's arrow is drawn where the view maths puts it").toBeGreaterThan(
    60,
  );
  await kq(p, () => window.KQ.Game.BigMap.close());
  expect(errors).toEqual([]);
});
