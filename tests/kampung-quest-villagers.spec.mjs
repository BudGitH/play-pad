// Kampung Quest PLAY-028: the ten villagers (features/kampung-quest-villagers/), measured from the built figures and
// from the running game, never from the constants.
//   AC-1 / AC-2  ten people, 41 looks, no two alike;
//   AC-3         every look: at most 8,100 triangles, one drawn mesh, weights that sum to 255, the person's own height;
//   AC-6         every pose of the game stays finite and in one piece, soles and shins on the ground, six faces;
//   AC-5         in the kampung they walk, talk and pray like the cast; Ling and Veer are never in the holy cities;
//   AC-7         the low tier draws the nearest three only.
// Seats and beds: five of them in kampung-quest-seating.spec.mjs. Rules and days: kampung-quest/villagers.test.mjs.
// Run: PW_PORT=5628 npx playwright test tests/kampung-quest-villagers.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { bootKq } from "./kq-seating-probe.mjs";
import { figureScripts } from "../features/kampung-quest-playability/figures/audit-lib.mjs";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";

/** A blank page with three.js and the figures. */
async function figuresPage(page, baseURL) {
  await page.goto("/games/kampung-quest/assets/audio/azan_license.txt");
  const scripts = figureScripts(baseURL.replace(/\/$/, "")).join("");
  await page.setContent(`<!doctype html><html><body>${scripts}</body></html>`, {
    waitUntil: "load",
  });
}

/** Browser-side: the drawn facts of every look. */
function lookFacts() {
  const F = window.KQ.Figures;
  return Object.keys(F.VILLAGERS).map((id) => {
    const g = F.build(F.VILLAGERS[id]);
    F.mergeRig(g);
    const rig = g.userData.rig;
    const drawn = [];
    g.traverse((o) => o.isMesh && o.visible && o.layers.mask === 1 && drawn.push(o.name));
    const geo = rig.villagerBody.geometry;
    const w = geo.attributes.skinWeight.array;
    let bad = 0;
    for (let i = 0; i < w.length; i += 4)
      if (w[i] + w[i + 1] + w[i + 2] + w[i + 3] !== 255) bad += 1;
    const px = rig.material.map.image.toDataURL();
    return {
      id,
      drawn,
      bad,
      tris: geo.index.count / 3,
      finite: geo.attributes.position.array.every(Number.isFinite),
      print: F.VILLAGERS[id].villager.wear.join() + px.length + px.slice(-400),
    };
  });
}

test("ten people, 41 looks: budget, one draw, sound weights, no two alike", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await figuresPage(page, baseURL);
  const looks = await page.evaluate(lookFacts);
  expect(looks.length).toBe(41);
  expect(new Set(looks.map((l) => l.id.split("_")[0])).size).toBe(10);
  looks.forEach((l) => {
    expect(l.tris, l.id).toBeLessThanOrEqual(8100);
    expect(l.drawn, l.id).toEqual(["villagerBody"]);
    expect(l.bad, l.id + " weights").toBe(0);
    expect(l.finite, l.id).toBe(true);
  });
  expect(new Set(looks.map((l) => l.print)).size).toBe(41);
});

/** Browser-side: the ground line and the reach of the drawn body for every pose and four moments of it. */
function poseFacts(ids) {
  const F = window.KQ.Figures;
  const p = new window.THREE.Vector3();
  const out = [];
  const measure = (rig, name, phase) => {
    F.pose(rig, name, phase, 1);
    rig.group.updateMatrixWorld(true);
    const m = rig.villagerBody;
    m.skeleton.update();
    let [low, high, far] = [Infinity, -Infinity, 0];
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      m.boneTransform(i, p.fromBufferAttribute(pos, i));
      low = Math.min(low, p.y);
      high = Math.max(high, p.y);
      far = Math.max(far, Math.hypot(p.x, p.z));
    }
    return { name, phase, low, high, far };
  };
  ids.forEach((id) => {
    const rig = F.build(F.VILLAGERS[id]).userData.rig;
    Object.keys(F.POSES).forEach((name) =>
      [0, 0.25, 0.5, 0.75].forEach((ph) => out.push({ id, ...measure(rig, name, ph) })),
    );
  });
  return out;
}

test("every pose of the game: in one piece, and the feet or shins on the ground", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(180_000);
  await figuresPage(page, baseURL);
  const rows = await page.evaluate(poseFacts, [
    "ling_kurung",
    "samad_jacket",
    "tokwan_haram",
    "veer_patka",
    "bakri_vest",
    "suri_haram",
  ]);
  const FLAT = /^(idle|walk|wave|talk|carry|takbir|qiyam|ruku|itidal|sujud|julus|salam_[rl]|doa)$/;
  const off = [];
  rows.forEach((r) => {
    const at = `${r.id} ${r.name}:${r.phase}`;
    if (!(r.far < 1.9 && r.high < 2.2 && r.low > -1))
      off.push(`${at} is torn: ${JSON.stringify(r)}`);
    if (FLAT.test(r.name) && Math.abs(r.low) > 0.032)
      off.push(`${at}: ground ${r.low.toFixed(3)} m`);
  });
  expect(off).toEqual([]);
});

test("six faces on every person, and happy comes back exactly", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  await figuresPage(page, baseURL);
  const r = await page.evaluate(() => {
    const F = window.KQ.Figures;
    return Object.keys(F.VILLAGER_PEOPLE).map((id) => {
      const look = Object.keys(F.VILLAGERS).find((k) => k.startsWith(id + "_"));
      const rig = F.build(F.VILLAGERS[look]).userData.rig;
      const shot = () => rig.material.map.image.toDataURL();
      const first = shot();
      const faces = F.EXPRESSIONS.concat("blink").map((e) => {
        F.setExpression(rig, e);
        return shot();
      });
      F.setExpression(rig, "happy");
      return { id, faces: new Set(faces).size, back: shot() === first };
    });
  });
  r.forEach((x) => expect(x, x.id).toEqual({ id: x.id, faces: 6, back: true }));
});

const all = (page) => page.evaluate(() => window.__kq.villagers());

/** Browser-side: forty seconds in the playground: who moved, who stood in a wall near the hero, how many were drawn. */
function walkAbout() {
  const k = window.__kq;
  const G = window.KQ.Game;
  const stuck = {};
  const moved = {};
  k.teleport("playground");
  let last = k.villagers();
  let shown = 0;
  for (let i = 0; i < 40; i += 1) {
    k.step(1000, true);
    const now = k.villagers();
    shown = Math.max(shown, now.filter((v) => v.shown).length);
    now.forEach((v, j) => {
      moved[v.id] = (moved[v.id] || 0) + Math.hypot(v.x - last[j].x, v.z - last[j].z);
      const sits = v.goal === "sit" || v.goal === "pray";
      const P = G.S.player.pos; // further off than this nobody sees them and walls are not tested
      const near = Math.hypot(v.x - P.x, v.z - P.z) < 65;
      if (near && !v.hidden && !sits && G.Collide.blockedAt(G.S.world.colliders, v.x, v.z, 0.2))
        stuck[v.id] = (stuck[v.id] || 0) + 1;
    });
    last = now;
  }
  return { stuck, moved, shown, poses: last.map((v) => v.pose) };
}

/** Browser-side: at six a neighbour in view keeps their clothes; once behind the camera they have changed. */
function dressAtSix() {
  const k = window.__kq;
  const S = window.KQ.Game.S;
  const A = S.npcs.byId.adi;
  const beside = (yaw) => k.place(A.x, A.z + 4 * Math.cos(yaw), yaw);
  const look = () => A.rig.spec.look;
  beside(Math.PI);
  k.step(1200);
  const P = S.player.pos;
  const far = (v) => Math.hypot(v.x - P.x, v.z - P.z);
  const near = k
    .villagers()
    .filter((v) => !v.hidden)
    .sort((a, b) => far(a) - far(b));
  const nearest = near.slice(0, 3).every((v) => v.shown);
  const drawn = A.group.visible;
  const was = look();
  S.sim.clock.minute = 18 * 60 + 5;
  k.step(1200);
  const inView = look() !== was;
  A.group.visible = false;
  A.hidden = true;
  k.step(1200);
  return { drawn, nearest, inView, away: look() === "melayu" };
}

/**
 * Browser-side: the hero stands beside Suri, on the side away from the other neighbours (the nearest one is
 * offered), the big button talks, and she answers in her own words.
 */
function talkToSuri() {
  const k = window.__kq;
  const agents = window.KQ.Game.S.npcs.agents;
  const A = agents.find((o) => o.id === "suri");
  const others = agents.filter((o) => o !== A && !o.hidden);
  const room = (yaw) =>
    Math.min(
      ...others.map((o) => Math.hypot(o.x - A.x - Math.sin(yaw), o.z - A.z - Math.cos(yaw))),
    );
  const yaw = [0, 1, 2, 3, 4, 5, 6, 7]
    .map((i) => (i * Math.PI) / 4)
    .sort((a, b) => room(b) - room(a))[0];
  k.place(A.x + Math.sin(yaw), A.z + Math.cos(yaw), yaw + Math.PI);
  k.step(300);
  const t = k.state().targets.find((x) => x.id === "suri");
  window.KQ.Game.MissionFlow.talk(A);
  const words = document.body.innerText;
  return {
    target: Boolean(t),
    talking: A.talking,
    said: /pretty flower|cat likes me/.test(words),
  };
}

test("the kampung: ten neighbours who walk, never stand in a wall, talk, and pray", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await bootKq(page, BASE);
  await page.evaluate(() => window.__kq.setMinute(9 * 60));
  const before = await all(page);
  expect(before.length).toBe(10);
  const walk = await page.evaluate(walkAbout);
  expect(walk.stuck).toEqual({});
  expect(Object.values(walk.moved).filter((m) => m > 3).length).toBeGreaterThanOrEqual(8);
  expect(walk.shown).toBe(3);
  expect(await page.evaluate(dressAtSix)).toEqual({
    drawn: true,
    nearest: true,
    inView: false,
    away: true,
  });

  const talk = await page.evaluate(talkToSuri);
  expect(talk).toEqual({ target: true, talking: true, said: true });
  expect(errors).toEqual([]);
});

test("the kampung: Maghrib in long clothes in the rows; Ling and Veer keep their own evening; a new look next day", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE);
  const day1 = await all(page);
  await page.evaluate(() => {
    window.__kq.forcePrayer("maghrib");
    window.KQ.Game.Npcs.snapAll(window.KQ.Game.S.npcs);
    window.__kq.step(6000, true);
  });
  const eve = await all(page);
  eve.forEach((v) => {
    const muslim = v.id !== "ling" && v.id !== "veer";
    expect(v.goal === "pray", v.id).toBe(muslim);
  });
  expect(eve.find((v) => v.id === "bakri").look).toBe("bakri_melayu");
  const day2 = await page.evaluate(() => {
    const S = window.KQ.Game.S;
    S.sim.clock.day += 1;
    window.__kq.setMinute(9 * 60);
    return window.__kq.villagers();
  });
  day2.forEach((v, i) => expect(v.look, v.id).not.toBe(day1[i].look));
});

/** Browser-side: twenty seconds in a holy city: who is in a wall, was on a street, and how far from their place. */
function holyFacts() {
  const G = window.KQ.Game;
  const onRoad = {};
  for (let i = 0; i < 20; i += 1) {
    window.__kq.step(1000, true);
    window.__kq
      .villagers()
      .filter((v) => !v.hidden && G.Villagers.onRoad(v.x, v.z))
      .forEach((v) => (onRoad[v.id] = true));
  }
  return window.__kq.villagers().map((v) => {
    const A = G.S.npcs.byId[v.id];
    const wall = !v.hidden && G.Collide.blockedAt(G.S.world.colliders, v.x, v.z, 0.2) !== null;
    return {
      ...v,
      wall,
      road: Boolean(onRoad[v.id]),
      away: A.base ? Math.hypot(A.x - A.base.x, A.z - A.base.z) : 0,
    };
  });
}

test("Makkah and Madinah: the Muslim villagers only, modest, strolling near their place", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE + "&region=haramain");
  const facts = () => page.evaluate(holyFacts);
  const makkah = await facts();
  expect(makkah.map((v) => v.id).sort()).toEqual(
    ["adi", "bakri", "faiz", "hadi", "samad", "suri", "tokwan", "zaki"].sort(),
  );
  makkah.forEach((v) => {
    expect(v.look).toBe(v.id + "_haram");
    expect(v.hidden || v.wall || v.road, v.id).toBe(false);
    expect(v.away, v.id).toBeLessThan(8);
  });
  await page.evaluate(() => {
    const at = window.KQ.Holy.STAND.busStop;
    window.__kq.place(at.x, at.z, at.yaw);
    window.__kq.step(300);
  });
  const madinah = (await facts()).filter((v) => !v.hidden);
  expect(madinah.map((v) => v.id).sort()).toEqual(["bakri", "samad", "suri", "zaki"]);
  madinah.forEach((v) => expect(v.x > 300 && !v.wall && !v.road, v.id).toBe(true));
});

/** Browser-side: two seconds of prayer seen from the gate: how often each drawn figure went to the graphics card. */
function prayerCost() {
  const G = window.KQ.Game;
  G.S.frozen = true;
  window.__kq.forcePrayer("maghrib");
  window.__kq.teleport("mosque_gate");
  window.__kq.step(15000);
  const frame = () => G.Loop.frame(1 / 30, false);
  frame();
  const joints = (A) => A.rig.villagerBody.skeleton.boneTexture; // none yet: never in the picture
  const drawn = G.S.npcs.agents.filter((A) => A.group.visible && joints(A));
  const sent = (A) => joints(A).version;
  drawn.forEach((A) => (A.rig.blinkWait = 0));
  for (let i = 0; i < 8; i += 1) frame(); // everybody has been posed at least once more
  let worked = 0; // figures whose joints the renderer works out
  G.S.npcs.agents.forEach(function (A) {
    const { hips } = A.rig;
    const plain = hips.updateMatrixWorld;
    hips.updateMatrixWorld = function (force) {
      worked += 1;
      return plain.call(hips, force);
    };
  });
  const blinks = drawn.map((A) => A.rig.expression === "blink" || A.rig.blinkWait > 1);
  const before = drawn.map(sent);
  for (let i = 0; i < 60; i += 1) frame();
  const people = G.S.npcs.agents;
  const shown = people.filter((A) => A.group.visible).length;
  const rows = drawn.map(function (A, i) {
    const at = A.group.matrixWorld.elements;
    return {
      id: A.id,
      dist: Math.hypot(A.x - G.S.player.pos.x, A.z - G.S.player.pos.z),
      blinked: blinks[i],
      sent: sent(A) - before[i],
      off: Math.hypot(at[12] - A.x, at[13] - A.y, at[14] - A.z),
    };
  });
  return { rows, shown, all: people.length, worked: worked / 60 };
}

/**
 * Browser-side: draw into a tiny canvas (the same view, a fifth of the size each way), for tests that run many frames and
 * never look at the picture. Without a graphics card the frames queue up, and the next page waits until all are drawn,
 * even after this one has closed (70 full-size frames: 40 s here, over two minutes on a CI runner).
 */
function drawSmall() {
  window.KQ.Game.S.renderer.setPixelRatio(0.2);
}

test("people far away who only stand or pray are sent to the graphics card less often, and do not blink", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE);
  await page.evaluate(drawSmall);
  const { rows, shown, all: people, worked } = await page.evaluate(prayerCost);
  expect(shown, "some people are not drawn").toBeLessThan(people - 3);
  expect(worked, "figures whose joints are worked out per frame").toBeLessThan(shown);
  const far = rows.filter((r) => r.dist > 13);
  expect(far.length, "people praying in the distance").toBeGreaterThan(5);
  const mean = far.reduce((sum, r) => sum + r.sent, 0) / far.length;
  expect(mean, "of 60 frames").toBeLessThan(40);
  far.forEach((r) => expect(r.blinked, r.id + " blinks unseen").toBe(false));
  rows
    .filter((r) => r.dist < 11)
    .forEach((r) => expect(r.sent, r.id + " is near: every frame").toBeGreaterThanOrEqual(59));
  rows.forEach((r) => expect(r.off, r.id + " is drawn where they stand (m)").toBeLessThan(0.002));
});

/** Browser-side: how far (m) the farthest drawn vehicle or animal is drawn from where its group stands. */
function vehicleDrift() {
  const S = window.KQ.Game.S;
  const at = new window.THREE.Vector3();
  const list = S.scene.children.filter((o) => /^(vehicle|mount)/.test(o.name));
  const drawn = list.filter((o) => o.visible);
  return {
    drawn: drawn.map((o) => o.uuid),
    resting: list.filter((o) => !o.visible && !o.matrixWorldAutoUpdate).length,
    hidden: list.length - drawn.length,
    off: Math.max(
      ...drawn.map((o) => at.setFromMatrixPosition(o.matrixWorld).distanceTo(o.position)),
    ),
  };
}

test("hidden vehicles rest, and one that comes into view is drawn where it stands", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE);
  const seen = new Set();
  for (const place of ["hawker", "mosque_gate", "hawker"]) {
    await page.evaluate((id) => {
      window.__kq.teleport(id);
      window.KQ.Game.Loop.frame(1 / 30, false);
      window.KQ.Game.Loop.frame(1 / 30, false);
    }, place);
    const v = await page.evaluate(vehicleDrift);
    expect(v.resting, place + ": every hidden one rests").toBe(v.hidden);
    expect(v.off, place + ": drawn where it stands (m)").toBeLessThan(0.01);
    v.drawn.forEach((id) => seen.add(id));
    if (place === "hawker") expect(v.hidden, "some are out of sight").toBeGreaterThan(0);
  }
  expect(seen.size, "vehicles seen on the way").toBeGreaterThan(1);
});

/** Browser-side: new crowd postures worked out in each of the first frames at the hawker centre. */
function newPostures() {
  const G = window.KQ.Game;
  const body = window.KQ.Figures.CrowdBody;
  const plain = body.pose;
  G.S.frozen = true;
  window.__kq.setMinute(720);
  window.__kq.teleport("hawker");
  const known = new Set();
  let extra = 0;
  body.pose = function (id, name, ...rest) {
    if (known.has(id + name)) extra += 1;
    known.add(id + name);
    return plain.call(body, id, name, ...rest);
  };
  const frames = [];
  const { Collide } = G;
  const search = Collide.blockedAt;
  let searches = 0;
  Collide.blockedAt = (...args) => {
    searches += 1;
    return search(...args);
  };
  for (let i = 0; i < 90; i += 1) {
    extra = 0;
    G.Loop.frame(1 / 30, false);
    frames.push(extra);
  }
  body.pose = plain;
  Collide.blockedAt = search;
  return { frames, searches: searches / 90, people: G.S.crowd.members.length };
}

test("arriving at a busy place: one new crowd posture per frame, and no wall search for who stands still", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await bootKq(page, BASE);
  await page.evaluate(drawSmall);
  const { frames, people, searches } = await page.evaluate(newPostures);
  expect(people).toBeGreaterThan(20);
  expect(searches, "searches of every wall per frame: only who moves").toBeLessThan(people / 2);
  expect(Math.max(...frames), "most in one frame").toBeLessThanOrEqual(1);
  expect(Math.max(...frames.slice(0, 60)), "and they do fill in").toBe(1);
});
