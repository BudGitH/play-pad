// Kampung Quest, PLAY-036: Pasir Ris, the third town of the kampung. One booted page:
//   - a new game begins at Block 483, beside the neighbour with the first mission;
//   - every way of the walk graph is clear of walls, every place, giver and course point is free ground,
//     and everything there is to do can be walked to from the front door, but not the water;
//   - every slide, climb and tower of its playgrounds and of the water park is ridden and let go on free ground;
//   - bowling, the arcade games and the flag can be played to the end and left at any time;
//   - both homes are entered and left by their own lift; bus 21 stops for the bell and jumps to a picked town;
//   - low tier stays at 400 draw calls or fewer.
// Run: PW_PORT=5862 npx playwright test tests/kampung-quest-pasir.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { followArrow } from "./kq-mission-arrow.mjs";
import { reach } from "./kq-reach.mjs";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const MAX_CALLS = 400;
const errors = [];
let page;

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
});

test.afterAll(async () => page.close());

/** Page side: is the hero free, on free ground and in nobody's hands? */
function heroState() {
  const G = window.KQ.Game;
  const p = G.S.player;
  return {
    locked: p.locked,
    blocked: Boolean(G.Collide.blockedAt(G.S.world.colliders, p.pos.x, p.pos.z, 0.3)),
    y: Math.round(p.pos.y * 10) / 10,
  };
}
const FREE = { locked: false, blocked: false };

test("a new game begins at Block 483, next to the first mission", async () => {
  const s = await kq(page, () => {
    const G = window.KQ.Game;
    const lina = G.S.npcs.byId.kak_lina;
    const at = G.S.player.pos;
    const l = lina.pos || lina.rig.group.position;
    return {
      home: Math.hypot(at.x - 817.4, at.z + 64.4),
      lina: Math.hypot(at.x - l.x, at.z - l.z),
      offers: window.KQ.Sim.MISSIONS_FLEX.filter((m) => m.giver === "kak_lina").map((m) => m.id),
    };
  });
  expect(s.home).toBeLessThan(1);
  expect(s.lina).toBeLessThan(6);
  expect(s.offers).toContain("ps_first");
  await kq(page, () => window.__kq.setMinute(600));
});

/** Page side: the places on the ways of Pasir Ris where a wall stands closer than the hero is wide. */
function blockedWays() {
  const G = window.KQ.Game;
  const g = G.S.world.walkGraph;
  const nodes = g.nodes;
  const near = G.S.world.colliders.filter((c) => c.maxX > 470 && !c.traffic);
  const out = [];
  const look = (a, b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.3));
    for (let i = 0; i <= n; i += 1) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const z = a.z + ((b.z - a.z) * i) / n;
      if (G.Collide.blockedAt(near, x, z, 0.33))
        return out.push([x.toFixed(1), z.toFixed(1)].join());
    }
    return 0;
  };
  g.edges.forEach((e) => {
    const [a, b] = [nodes[e[0]], nodes[e[1]]];
    if (a.x > 478 && b.x > 478) look(a, b);
  });
  return [...new Set(out)];
}

test("every way through the town is clear", async () => {
  expect(await kq(page, blockedWays)).toEqual([]);
});

test("every place, giver and course point is free ground", async () => {
  const bad = await kq(page, () => {
    const G = window.KQ.Game;
    const w = G.S.world;
    const hit = (x, z, r) => Boolean(G.Collide.blockedAt(w.colliders, x, z, r));
    const pois = Object.keys(w.pois).filter((id) => w.pois[id].pos.x > 478 && hit(w.pois[id].pos.x, w.pois[id].pos.z, 0.3)); // prettier-ignore
    const courses = ["east_drive", "park_ride", "beach_balloons"].flatMap((id) =>
      window.KQ.Sim.COURSES[id].at.filter(([x, z]) => hit(x, z, 0.4)).map((p) => id + " " + p),
    );
    const givers = ["kak_lina", "ranger_mei", "abang_hafiz", "pakcik_man", "kid_priya"].filter((id) => {
      const n = G.S.npcs.byId[id];
      const q = n && (n.pos || n.rig.group.position);
      return !q || hit(q.x, q.z, 0.25);
    }); // prettier-ignore
    return { pois, courses, givers };
  });
  expect(bad).toEqual({ pois: [], courses: [], givers: [] });
});

test("everything can be walked to from Block 483, and nobody walks on water", async () => {
  const want = await kq(page, () => {
    const w = window.KQ.Game.S.world;
    const out = Object.keys(w.pois).map((id) => [id, w.pois[id].pos.x, w.pois[id].pos.z]);
    w.interactables.forEach((i) => i.pos && out.push([i.id, i.pos.x, i.pos.z]));
    const shops = window.KQ.ShopSpots.list("kampung");
    shops.forEach((s) => {
      const at = Object.values(s.spots)[0];
      out.push([s.id, at.x, at.z]);
    });
    return out.filter(([, x, z]) => x > 480 && x < 890 && z > -262 && z < 28);
  });
  expect(want.length).toBeGreaterThan(80);
  const water = [
    [650, -180], // the canal
    [585, -183], // the lily pond
    [626, -25], // the pond of the town park
    [600, -270], // the sea
  ];
  const box = [478, -275, 892, 30];
  expect(await kq(page, reach, { from: [817.4, -64.4], box, want, water })).toEqual({
    missing: [],
    wet: [],
  });
});

test("people are about in every part of the town", async () => {
  const thin = await kq(page, () => {
    const out = [];
    ["block_483", "pasir_plaza", "pasir_hawker", "downtown_east", "water_park", "pasir_playground"].forEach((id) => {
      window.__kq.teleport(id);
      window.__kq.step(400, true);
      const at = window.KQ.Game.S.player.pos;
      const near = window.KQ.Game.S.crowd.members.filter((m) => Math.hypot(m.x - at.x, m.z - at.z) < 30).length;
      if (near < 6) out.push(id + " " + near);
    });
    return out;
  }); // prettier-ignore
  expect(thin).toEqual([]);
});

/** Page side: do the thing `id` of the playground at [x, z] and step until it is over; what the hero did meanwhile. */
function rideAll(id) {
  const G = window.KQ.Game;
  const play = G.S.world.plays.find((p) => p.use[id] && p.items[0].x > 478);
  const at = play.use[id];
  window.__kq.place(at.x, at.z, 0, true);
  G.PlayRide.press("play_" + id);
  let t = 0;
  let top = 0;
  for (; t < 60 && G.S.player.locked; t += 0.1) {
    window.__kq.step(100, true);
    top = Math.max(top, G.S.player.pos.y);
  }
  return { id, t, top, props: Object.values(play.props).some((m) => m.visible) };
}

test("every slide, climb and tower is ridden and let go on free ground", async () => {
  const ids = await kq(page, () =>
    window.KQ.Game.S.world.plays
      .filter((p) => p.items[0].x > 478)
      .flatMap((p) => Object.keys(p.rides)),
  );
  expect(ids).toEqual(expect.arrayContaining(["slide_purple", "slide_green", "raft", "racer", "birds"])); // prettier-ignore
  for (const id of [...new Set(ids), "slide_green"]) {
    // (the last one a second time)
    const r = await kq(page, rideAll, id);
    expect(r.t, id + " began").toBeGreaterThan(1);
    expect(r.t, id + " ended").toBeLessThan(59);
    expect(r.top, id + " went up").toBeGreaterThan(0.5);
    expect(r.props, id + " leaves nothing behind").toBe(false);
    expect(await kq(page, heroState), id).toMatchObject(FREE);
  }
});

/** Page side: open a game, press its big button whenever there is one, until it is over; then leave. */
function playGame([place, id]) {
  const G = window.KQ.Game;
  window.__kq.teleport(place);
  G.Interact.activate({ kind: "obj", id, enabled: true });
  const now = () => (id === "bowl_play" ? G.Bowling.debug() : G.Arcade.debug());
  const began = now().on;
  for (let i = 0; i < 900 && now().phase !== "end"; i += 1) {
    window.__kq.step(100, true);
    if (["aim", "copy"].includes(now().phase) && i % 7 === 0)
      document.querySelector(".kq-game-acts button:not(:disabled)")?.click();
  }
  const end = now().phase;
  [...document.querySelectorAll(".kq-game button")]
    .find((b) => b.textContent.includes("Done"))
    ?.click();
  window.__kq.step(100, true);
  return { began, end, on: now().on };
}

test("bowling and the arcade games are played to the end", async () => {
  for (const g of [
    ["east_bowling", "bowl_play"],
    ["east_arcade", "arcade_hoops"],
    ["east_arcade", "arcade_dance"],
    ["east_arcade", "arcade_claw"],
  ]) {
    expect(await kq(page, playGame, g), g[1]).toEqual({ began: true, end: "end", on: false });
    expect(await kq(page, heroState), g[1]).toMatchObject(FREE);
  }
});

test("both homes are entered and left by their own lift", async () => {
  for (const id of ["home_door", "home_door_118"]) {
    const r = await kq(
      page,
      (door) => {
        const G = window.KQ.Game;
        const it = G.S.world.interactables.find((o) => o.id === door);
        const from = { x: it.pos ? it.pos.x : it.x, z: it.pos ? it.pos.z : it.z };
        const run = () => {
          for (let i = 0; i < 700 && G.HomeSeq.busy(); i += 1) window.__kq.step(100, true);
        };
        window.__kq.place(from.x, from.z, 0, true);
        G.Interact.activate({ kind: "obj", id: door, enabled: true });
        run();
        const inside = G.Home.state.inside;
        G.Interact.activate({ kind: "obj", id: "home_leave", enabled: true });
        run();
        if (G.Home.state.inside)
          G.Interact.activate({ kind: "obj", id: "home_lift_down", enabled: true });
        run();
        const p = G.S.player.pos;
        return { inside, out: !G.Home.state.inside, back: Math.hypot(p.x - from.x, p.z - from.z) };
      },
      id,
    );
    expect(r.inside, id + " in").toBe(true);
    expect(r.out, id + " out").toBe(true);
    expect(r.back, id + " back at the same block").toBeLessThan(5);
    expect(await kq(page, heroState), id).toMatchObject(FREE);
  }
});

/** Page side: steps "take the bus / train to X" whose X is no stop (the ride would never count). */
function wrongStops() {
  const { Sim } = window.KQ;
  const stops = window.KQ.WorldParts.LAYOUT.centre;
  const known = stops.busStops.map((s) => s.id).concat(stops.mrt.stations.map((s) => s.id), "bus_stop"); // prettier-ignore
  const flat = (s) => (s.type === "any" ? s.steps.flatMap(flat) : [s]);
  return Sim.MISSIONS_FLEX.filter((m) => m.region !== "haramain")
    .flatMap((m) => m.steps.flatMap(flat).map((s) => [m.id, s.target]))
    .filter(([, t]) => /^(bus|mrt)_/.test(t) && !known.includes(t));
}

test("the arrow leads through every mission of the town to its party", async () => {
  const ids = await kq(page, () => {
    window.__kq.allMissions(true); // not only today's
    return window.KQ.Sim.MISSIONS_FLEX.filter((m) => m.area === "pasir").map((m) => m.id);
  });
  expect(ids.length).toBeGreaterThanOrEqual(8);
  expect(await kq(page, wrongStops), "every stop a mission names is one").toEqual([]);
  for (const id of ids)
    expect(await kq(page, followArrow, id), id).toEqual({ bad: [], over: true, party: id });
});

/** Page side: step until `phase` (or 90 s); returns the ride. */
function untilPhase(phase) {
  for (let i = 0; i < 900 && window.__kq.busRide().phase !== phase; i += 1)
    window.__kq.step(100, true);
  return window.__kq.busRide();
}

/** Get on at Block 483 (whichever way the bus goes) and sit down. */
async function boardAt483() {
  await kq(page, () => {
    const G = window.KQ.Game;
    const at = G.S.world.pois.bus_483.pos;
    window.__kq.place(at.x, at.z, 0, true);
    window.__kq.summonBus(-1);
    for (let i = 0; i < 1800; i += 1) {
      const b = window.__kq.busRide().bus;
      if (b.here === "bus_483" && b.doors > 0.9) break;
      window.__kq.step(100, true);
    }
    G.BusRide.board("bus_483");
  });
  const r = await kq(page, untilPhase, "wait");
  expect(r.phase, JSON.stringify(r)).toBe("wait");
}
const press = (word) => page.locator("button", { hasText: word }).first().click();

test("the bus stops for the bell, and jumps to a picked town", async () => {
  await boardAt483();
  await kq(page, () => {
    for (let i = 0; i < 80; i += 1) window.__kq.step(100, true); // on the road
  });
  await press("Ring the bell");
  const a = await kq(page, untilPhase, "idle");
  expect(a.phase).toBe("idle");
  expect(a.bus.here).toMatch(/^bus_/);
  expect(await kq(page, heroState)).toMatchObject(FREE);

  await boardAt483();
  await press("Pick a town");
  await page.locator("button", { hasText: "Gelam" }).first().click();
  const b = await kq(page, untilPhase, "idle");
  expect(b.bus.here).toMatch(/^bus_bay/);
  expect(await kq(page, heroState)).toMatchObject(FREE);
});

/** Page side: ride the train from the tapped gate `id`, skipping the window seat. */
function trainFrom(id) {
  const G = window.KQ.Game;
  const it = G.S.world.interactables.find((o) => o.id === id);
  window.__kq.place(it.pos.x, it.pos.z, 0, true);
  G.Interact.activate({ kind: "obj", id, enabled: true });
  const began = window.__kq.mrt();
  for (let i = 0; i < 300 && window.__kq.mrt().phase !== "riding"; i += 1)
    window.__kq.step(100, true);
  G.HomeSeq.skip();
  return { from: began.from, to: began.to, end: window.__kq.mrt().phase };
}

test("the hero may sit through the whole line, and the train goes to Gelam Bay and back", async () => {
  await boardAt483();
  const seen = await kq(page, () => {
    const stops = new Set();
    for (let i = 0; i < 6000 && !stops.has("bus_stop"); i += 1) {
      window.__kq.step(100, true);
      const r = window.__kq.busRide();
      if (r.phase !== "wait") break;
      if (r.bus.here) stops.add(r.bus.here.replace(/_n$/, ""));
    }
    return [...stops];
  });
  expect(seen).toEqual(
    expect.arrayContaining(["bus_483", "bus_pasir", "bus_bay", "bus_town", "bus_stop"]),
  );
  await press("Ring the bell");
  expect((await kq(page, untilPhase, "idle")).phase).toBe("idle");

  expect(await kq(page, trainFrom, "mrt_gate_pasir")).toEqual({
    from: "mrt_pasir",
    to: "mrt_bay",
    end: "idle",
  });
  expect(await kq(page, trainFrom, "mrt_to_bay_pasir")).toEqual({
    from: "mrt_bay",
    to: "mrt_pasir",
    end: "idle",
  });
  expect(await kq(page, heroState)).toMatchObject(FREE);
});

test("nobody waits long: a tap at an empty stop brings the bus round the corner", async () => {
  const r = await kq(page, () => {
    const G = window.KQ.Game;
    window.__kq.summonBus(1); // it starts at the far end of the line, going the other way
    G.Bus.jumpTo("bus_town");
    const it = G.S.world.interactables.find((o) => o.id === "bus_board_bus_483");
    window.__kq.place(it.pos.x, it.pos.z, 0, true);
    const taken = G.BusRide.board("bus_483");
    let secs = 0;
    while (G.Bus.stopInfo().here !== "bus_483" && secs < 60) {
      window.__kq.step(500, true);
      secs += 0.5;
    }
    return { taken, secs };
  });
  expect(r.taken).toBe(false);
  expect(r.secs).toBeLessThan(20);
});

/** Page side: the most draw calls from a few places, four ways each. */
function sweep(ids) {
  const k = window.__kq;
  const { S } = window.KQ.Game;
  let worst = { calls: 0, where: "" };
  const size = S.renderer.getSize(new window.THREE.Vector2());
  S.renderer.setSize(160, 90, false); // calls do not depend on the size, and a software renderer fills the frames one by one
  ids.forEach((id) => {
    k.teleport(id);
    [0, 1.57, 3.14, 4.71].forEach((yaw) => {
      const at = k.state().pos;
      k.place(at.x, at.z, yaw);
      k.step(100);
      S.renderer.info.reset();
      S.renderer.render(S.scene, S.camera);
      const { calls } = S.renderer.info.render;
      if (calls > worst.calls) worst = { calls, where: id + " " + yaw };
    });
  });
  S.renderer.setSize(size.x, size.y, false);
  return worst;
}

test("low tier: every place stays within the draw budget", async () => {
  const worst = await kq(page, sweep, [
    "block_483",
    "playground_483",
    "pasir_hawker",
    "pasir_plaza",
    "pasir_mall",
    "downtown_east",
    "water_park",
    "pasir_playground",
    "mangrove",
  ]);
  expect(worst.calls, worst.where).toBeLessThanOrEqual(MAX_CALLS);
  expect(errors).toEqual([]);
});

/** Page side: which halves of the trees, stools and pigeons are drawn at a place, by the x they begin at. */
function halvesAt(poi) {
  window.__kq.teleport(poi);
  window.__kq.step(300);
  const halves = window.KQ.Game.S.world.group.children.filter((m) => m.userData.span);
  const drawn = (name) =>
    halves.filter((m) => m.name === name && m.visible).map((m) => m.userData.span.x0 > 430);
  return { trees: drawn("treeTrunks"), stools: drawn("stools"), n: halves.length };
}

test("each side of the world draws only its own trees and stools", async () => {
  const old = await kq(page, halvesAt, "hawker");
  expect(old.n).toBeGreaterThan(6);
  expect(old).toMatchObject({ trees: [false], stools: [false] });
  expect(await kq(page, halvesAt, "downtown_east")).toMatchObject({ trees: [true] });
});

test("no tower of the skyline stands inside a town", async () => {
  const bad = await kq(page, () => {
    const L = window.KQ.WorldParts.LAYOUT;
    const m = new window.THREE.Matrix4();
    const at = [];
    window.KQ.Game.S.scene.traverse((o) => {
      for (let i = 0; o.name === "skyline" && i < o.count; i += 1) {
        o.getMatrixAt(i, m);
        at.push([Math.round(m.elements[12]), Math.round(m.elements[14])]);
      }
    });
    const within = (b) => at.filter(([x, z]) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
    return { n: at.length, inside: within(L.bounds).concat(within(L.pasir.zone)) };
  });
  expect(bad.n).toBeGreaterThan(60);
  expect(bad.inside).toEqual([]);
});

test("the floor under one's feet is found by ground square, the same as by asking every floor", async () => {
  const off = await kq(page, () => {
    const floors = [
      { minX: -10, maxX: 40, minZ: -40, maxZ: 5, y: 0.2 },
      { minX: 30, maxX: 34, minZ: -33, maxZ: -31, y: 1 },
    ];
    const at = window.KQ.World.parts.makeHeightAt(floors);
    const slow = (x, z) =>
      Math.max(
        0,
        ...floors
          .filter((f) => x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ)
          .map((f) => f.y),
      );
    const bad = [];
    const look = () => {
      for (let x = -12; x <= 70; x += 1)
        for (let z = -42; z <= 8; z += 1) if (at(x, z) !== slow(x, z)) bad.push([x, z]);
    };
    look();
    floors.push({ minX: 60, maxX: 66, minZ: 0, maxZ: 4, y: 0.5 }); // the town grows
    look();
    return bad;
  });
  expect(off).toEqual([]);
});

test("a hero saved in Pasir Ris wakes up there", async () => {
  test.setTimeout(240_000); // it boots a second time
  await kq(page, () => {
    window.__kq.teleport("downtown_east");
    window.__kq.step(100, true);
    window.KQ.Game.Loop.save();
  });
  await page.reload();
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  const far = await kq(page, () => {
    const [a, b] = [window.KQ.Game.S.player.pos, window.KQ.Game.S.world.pois.downtown_east.pos];
    return Math.hypot(a.x - b.x, a.z - b.z);
  });
  expect(far).toBeLessThan(6);
  expect(await kq(page, heroState)).toMatchObject(FREE);
  expect(errors).toEqual([]);
});
