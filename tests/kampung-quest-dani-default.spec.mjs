// Kampung Quest PLAY-027: Dani is the default hero, in one body for every outfit; Iqbal is gone.
//   AC-1  he has ankles: each leg narrows between the calf and the foot;
//   AC-2  the run lifts the heel behind and never puts a foot far into the ground;
//   AC-3  a new game starts with Dani chosen; an old save with Iqbal opens as Dani;
//   AC-4  every outfit he can wear is drawn on his own body, with the extras fitted;
//   AC-6  on the bicycle: hips over the saddle, palms on the grips, feet on the pedals, all the way round;
//   AC-7  the phone wardrobe: the hero is in clear view, the tiles scroll, Save stays on the screen.
// Run: PW_PORT=5627 npx playwright test tests/kampung-quest-dani-default.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { bootKq } from "./kq-seating-probe.mjs";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
test.describe.configure({ timeout: 300_000 });

/** The left leg of the standing body, cut at some heights: the width of each cut (triangle edges, metres). */
function legWidths(heights) {
  const F = window.KQ.Figures;
  const P = window.KQ.Game.S.player;
  const rig = P.rig;
  P.group.position.set(0, 0, 0);
  P.group.rotation.set(0, 0, 0);
  F.pose(rig, "idle", 0, 1);
  rig.group.updateMatrixWorld(true);
  const body = rig.daniBody;
  body.skeleton.update();
  const pos = body.geometry.attributes.position;
  const at = Array.from({ length: pos.count }, (_, i) =>
    body.boneTransform(i, new window.THREE.Vector3().fromBufferAttribute(pos, i)),
  );
  const idx = Array.from(body.geometry.index.array);
  const cut = (y) => {
    const xs = [];
    idx.forEach((a, k) => {
      const p = at[a];
      const q = at[idx[k % 3 === 2 ? k - 2 : k + 1]];
      if ((p.y - y) * (q.y - y) >= 0) return;
      const x = p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y);
      if (x > 0 && x < 0.35) xs.push(x);
    });
    return Math.max(...xs) - Math.min(...xs);
  };
  return heights.map(cut);
}

test("AC-1 the leg has an ankle: clearly narrower than the calf above and the foot below", async ({
  page,
}) => {
  await bootKq(page, BASE + "&hero=dani");
  const [foot, ankle, calf] = await page.evaluate(legWidths, [0.04, 0.12, 0.22]);
  // before PLAY-027 the ankle was 0.81 of the calf, which read as "no ankles"
  expect(ankle / calf).toBeLessThan(0.72);
  expect(ankle / foot).toBeLessThan(0.5);
});

test("AC-2 the run: the knee folds behind and is never straight in front, feet stay out of the ground", async ({
  page,
}) => {
  await bootKq(page, BASE + "&hero=dani");
  const run = await page.evaluate(() => {
    const F = window.KQ.Figures;
    const P = window.KQ.Game.S.player;
    const rig = P.rig;
    const body = rig.daniBody;
    const v = new window.THREE.Vector3();
    const pos = body.geometry.attributes.position;
    const out = [];
    for (let q = 0; q < 16; q += 1) {
      F.pose(rig, "run", q / 16, 1);
      rig.group.updateMatrixWorld(true);
      body.skeleton.update();
      let low = Infinity;
      for (let i = 0; i < pos.count; i += 1)
        low = Math.min(low, body.boneTransform(i, v.fromBufferAttribute(pos, i)).y);
      const legs = ["L", "R"].map((n) => [rig["leg" + n].rotation.x, rig["knee" + n].rotation.x]);
      out.push({ low, legs });
    }
    return out;
  });
  run.forEach((f, i) => expect(f.low, "frame " + i).toBeGreaterThan(-0.025));
  for (const side of [0, 1]) {
    const bends = run.map((f) => f.legs[side][1]);
    expect(Math.max(...bends), "the knee folds in the swing").toBeGreaterThan(1.1);
    // the old run threw a dead-straight leg out in front (knee 0.03)
    const ahead = run.filter((f) => f.legs[side][0] < -0.5).map((f) => f.legs[side][1]);
    expect(ahead.length).toBeGreaterThan(0);
    expect(Math.min(...ahead), "the leg in front is bent").toBeGreaterThan(0.25);
  }
});

test("AC-3 a first visit offers three heroes with Dani chosen; an Iqbal save opens as Dani", async ({
  page,
}) => {
  await bootKq(page, BASE);
  const now = () =>
    page.evaluate(() => {
      const P = window.KQ.Game.S.player;
      return { hero: P.gender, v2: window.KQ.Figures.isDaniV2(P.rig) };
    });
  expect(await now()).toEqual({ hero: "dani", v2: true });
  await page.evaluate(() => {
    window.KQ.Game.Loop.save();
    for (const key of ["kampung-quest:v1", "kampung-quest:look"]) {
      const text = localStorage.getItem(key);
      if (text) localStorage.setItem(key, text.replaceAll('"gender":"dani"', '"gender":"iqbal"'));
    }
  });
  expect(await page.evaluate(() => localStorage.getItem("kampung-quest:v1"))).toContain("iqbal");
  await bootKq(page, BASE);
  expect(await now()).toEqual({ hero: "dani", v2: true });
});

test("AC-4 every outfit with every extra is worn on Dani's own body", async ({ page }) => {
  await bootKq(page, BASE + "&hero=dani");
  const rows = await page.evaluate(() => {
    const G = window.KQ.Game;
    const P = G.S.player;
    const rules = window.KQ.Sim.Hero.wardrobeFor("dani");
    const extras = ["glasses", "backpack", "watch", "sling"];
    const plain = { ihram: false, cut: "none" };
    const hero = { ...G.S.sim.hero, gender: "dani" };
    const clothes = () => {
      const m = P.rig.daniClothes;
      return m && m.visible ? m.geometry.index.count / 3 : 0;
    };
    return rules.OUTFITS.map((o) => {
      const look = rules.sanitize({ wear: o.id, tone: o.palette[0].id });
      G.Player.applyOutfit(P, G.S.sim.outfit, plain, look, hero);
      const bare = clothes();
      G.Player.applyOutfit(P, G.S.sim.outfit, plain, rules.sanitize({ ...look, extras }), hero);
      let bad = 0;
      P.group.traverse((m) => {
        if (!m.isMesh || !m.visible || !m.geometry.index) return;
        if (m.geometry.attributes.position.array.some((n) => !Number.isFinite(n))) bad += 1;
      });
      return { id: o.id, v2: window.KQ.Figures.isDaniV2(P.rig), bad, bare, full: clothes() };
    });
  });
  expect(rows.length).toBe(25);
  for (const r of rows) {
    expect(r.v2, r.id).toBe(true);
    expect(r.bad, r.id + ": broken meshes").toBe(0);
    if (r.id === "own") expect(r.bare, "his own clothes are the body itself").toBe(0);
    else expect(r.bare, r.id + ": clothes are drawn").toBeGreaterThan(1000);
    expect(r.full, r.id + ": the extras are drawn").toBeGreaterThan(r.bare + 500);
  }
});

/** Ride a bicycle and measure, at 8 crank angles, how far hands, feet and hips are from where they belong. */
function rideFit() {
  const G = window.KQ.Game;
  const T = window.THREE;
  const K = window.__kq;
  G.Vehicles.spawn({ kind: "bike", x: -14, z: 30, heading: 0, color: 0x2f6fb0 });
  K.place(-14, 31.4, Math.PI, true);
  K.step(300, true);
  K.interact();
  for (let i = 0; i < 20 && !G.Vehicles.debug().mounted; i += 1) K.step(200, true);
  K.step(3000, true);
  const m = G.Vehicles.byId(G.Vehicles.debug().mounted).mesh;
  const rig = G.S.player.rig;
  const local = (o) => m.group.worldToLocal(o.getWorldPosition(new T.Vector3()));
  const rows = [];
  for (let i = 0; i < 8; i += 1) {
    m.rolled = (i * Math.PI) / 4 / 0.55;
    K.step(1, true);
    m.group.updateMatrixWorld(true);
    const grip = (
      side, // the bar ends, on the fork (ride-fit.js GRIP)
    ) => m.group.worldToLocal(m.pivots[0].localToWorld(new T.Vector3(side * 0.26, 0.69, -0.15)));
    const pedal = (
      side,
      a = (i * Math.PI) / 4, // on the short crank (bottom bracket 0.21 m up)
    ) => [0.21 - side * 0.093 * Math.cos(a), -side * 0.093 * Math.sin(a)];
    const off = (foot, side) => Math.hypot(foot.y - pedal(side)[0], foot.z - pedal(side)[1]);
    rows.push({
      toGrip: [local(rig.handL).distanceTo(grip(1)), local(rig.handR).distanceTo(grip(-1))],
      toPedal: [off(local(rig.footL), 1), off(local(rig.footR), -1)],
      hip: local(rig.hips).toArray(),
      feet: [local(rig.footL).toArray(), local(rig.footR).toArray()],
      hands: [local(rig.handL).toArray(), local(rig.handR).toArray()],
      ankle: rig.footL.rotation.x,
    });
  }
  return { scale: m.group.scale.x, rows };
}

test("AC-6 on the bicycle he sits on the saddle, holds the grips and pushes the pedals", async ({
  page,
}) => {
  await bootKq(page, BASE + "&hero=dani");
  const { scale, rows } = await page.evaluate(rideFit);
  expect(scale, "a bicycle of his size").toBeCloseTo(0.78, 1);
  const spread = (list) => Math.max(...list) - Math.min(...list);
  for (const r of rows) {
    expect(Math.abs(r.hip[0]), "hips over the saddle").toBeLessThan(0.03);
    expect(Math.abs(r.hip[1] - 0.6)).toBeLessThan(0.03);
  }
  for (const side of [0, 1]) {
    for (const r of rows) {
      expect(r.toGrip[side], "wrist to grip: a palm's length").toBeLessThan(0.1);
      expect(r.toPedal[side], "ankle to pedal: the front of a foot").toBeLessThan(0.17);
      expect(r.toPedal[side], "and above it, not through it").toBeGreaterThan(0.08);
    }
    // the ankle goes round with the pedal: as high as it is long, and never still
    const up = spread(rows.map((r) => r.feet[side][1]));
    const along = spread(rows.map((r) => r.feet[side][2]));
    expect(up, "the foot rises and falls").toBeGreaterThan(0.12);
    expect(along, "and goes round").toBeGreaterThan(0.12);
    expect(spread(rows.map((r) => r.hands[side][1])), "the hands stay on the grips").toBeLessThan(
      0.02,
    );
    expect(Math.max(...rows.map((r) => Math.abs(r.feet[side][0])))).toBeLessThan(0.22);
  }
  expect(spread(rows.map((r) => r.ankle)), "the ankle works").toBeGreaterThan(0.2);
});

/** The hero's head and feet are in the picture, and not under the sheet. */
async function heroInView(page, height) {
  const at = await page.evaluate(() => {
    window.__kq.step(1500);
    const S = window.KQ.Game.S;
    S.camera.updateMatrixWorld(true);
    const w = S.renderer.domElement.getBoundingClientRect();
    const see = (y) => {
      const p = S.player.group.position.clone();
      p.y += y;
      p.project(S.camera);
      return [w.x + ((p.x + 1) / 2) * w.width, w.y + ((1 - p.y) / 2) * w.height];
    };
    const box = document.querySelector(".kq-wd").getBoundingClientRect();
    const under = (q) => q[0] > box.left && q[0] < box.right && q[1] > box.top && q[1] < box.bottom;
    const pts = [see(1.2), see(0.05)];
    return pts.map((q) => ({ q, under: under(q) }));
  });
  for (const p of at) {
    expect(p.under, "under the sheet: " + p.q).toBe(false);
    expect(p.q[1]).toBeGreaterThan(0);
    expect(p.q[1]).toBeLessThan(height);
  }
}

for (const [name, viewport] of [
  ["portrait", { width: 412, height: 780 }],
  ["small portrait", { width: 360, height: 640 }],
  ["landscape", { width: 780, height: 380 }],
]) {
  test("AC-7 the wardrobe on a phone, " + name, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await bootKq(page, BASE + "&hero=dani");
    await page.evaluate(() => window.__kq.openWardrobe());
    await page.evaluate(() => window.__kq.step(2000));
    await page.waitForTimeout(600); // the sheet's opening animation
    for (const label of ["Save", "Cancel"]) {
      const box = await page.getByRole("button", { name: label, exact: true }).boundingBox();
      expect(box.y, label).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, label).toBeLessThanOrEqual(viewport.height);
      expect(box.x + box.width, label).toBeLessThanOrEqual(viewport.width);
    }
    await expect(page.locator(".kq-wd-tab").first()).toBeVisible();
    await page.locator('.kq-wd-tab[data-tab="outfit"]').tap();
    const panel = page.locator(".kq-wd-panel");
    const size = await panel.evaluate((e) => [e.clientHeight, e.scrollHeight]);
    expect(size[0], "room for a row of tiles").toBeGreaterThan(80);
    expect(size[1], "more tiles below").toBeGreaterThan(size[0]);
    const last = panel.locator(".kq-wd-tile").last();
    await last.scrollIntoViewIfNeeded();
    const before = await panel.evaluate((e) => e.scrollTop);
    await last.tap();
    expect(await panel.evaluate((e) => e.scrollTop), "a tap keeps the place").toBe(before);
    await heroInView(page, viewport.height);
    await ctx.close();
  });
}

/** In the page, as window.__hands: where a hand of his is, and what is behind it. */
function installHands() {
  const F = window.KQ.Figures;
  const T = window.THREE;
  const { rig } = window.KQ.Game.S.player;
  const inverse = (m) => new T.Matrix4().copy(m).invert();
  /** A hand in the figure's space: where its palm looks, and its box. */
  const hand = function (s) {
    const m = inverse(rig.group.matrixWorld).multiply(rig["hand" + s].matrixWorld);
    const k = F.DaniBodyData.bones.indexOf("hand" + s);
    const palm = new T.Vector3(0, -1, 0) // modelled palm down, as the kit's
      .transformDirection(rig.daniBody.skeleton.boneInverses[k])
      .transformDirection(m);
    const box = new T.Box3();
    const pos = rig["hand" + s].geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1)
      box.expandByPoint(new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m));
    return { palm: palm.toArray(), lo: box.min.toArray(), hi: box.max.toArray() };
  };
  /** The drawn front (z) of the legs behind the left hand. */
  const legFront = function (h) {
    const pts = rig.daniHands.points(rig);
    return ["hips", "torso", "legL", "kneeL"]
      .flatMap((b) => pts[b])
      .filter((q) => q[0] > h.lo[0] && q[0] < h.hi[0] && q[1] > h.lo[1] && q[1] < h.hi[1])
      .reduce((most, q) => Math.max(most, q[2]), -9);
  };
  window.__hands = { hand, legFront };
}

/** In the page: his prayer hands in every outfit and in the ihram: palms, their height, and what they rest on. */
function prayerHands() {
  const G = window.KQ.Game;
  const F = window.KQ.Figures;
  const P = G.S.player;
  const { rig } = P;
  const T = window.THREE;
  const rules = window.KQ.Sim.Hero.wardrobeFor("dani");
  const hero = { ...G.S.sim.hero, gender: "dani" };
  const { hand, legFront } = window.__hands;
  const strike = function (pose) {
    F.pose(rig, pose, 0.3, 1);
    rig.group.updateMatrixWorld(true);
    const [L, R] = [hand("L"), hand("R")];
    const knee = rig.group.worldToLocal(rig.kneeL.getWorldPosition(new T.Vector3())).toArray();
    return { pose, L, R, knee, front: legFront(L) };
  };
  const poses = ["qiyam", "ruku", "sujud", "julus", "salam_r", "salam_l"];
  poses.push("doa", "sit_doa", "dua_stand");
  const looks = rules.OUTFITS.map((o) => [o.id, false]).concat([["ihram", true]]);
  return looks.flatMap(function ([id, ihram]) {
    const look = rules.sanitize({ wear: ihram ? "own" : id });
    G.Player.applyOutfit(P, G.S.sim.outfit, { ihram, cut: "none" }, look, hero);
    return poses.map((pose) => ({ id, ...strike(pose) }));
  });
}

/** The palms of a row, both hands. */
const palmsOf = (r) => [r.L.palm, r.R.palm];

test("PLAY-028 his prayer hands lie on the mat, the knees and the thighs, and cup in doa, in every outfit", async ({
  page,
}) => {
  await bootKq(page, BASE + "&hero=dani");
  await page.evaluate(installHands);
  const rows = await page.evaluate(prayerHands);
  expect(rows.length).toBe(26 * 9);
  for (const r of rows) {
    const what = r.id + " " + r.pose;
    const down = Math.max(...palmsOf(r).map((n) => n[1]));
    if (r.pose === "sujud") {
      expect(down, what + ": palms flat down").toBeLessThan(-0.99);
      expect(Math.abs(r.L.lo[1] - 0.006), what + ": on the mat (m)").toBeLessThan(0.006);
    } else if (/julus|salam/.test(r.pose)) {
      expect(down, what + ": palms down").toBeLessThan(-0.9);
      expect(r.L.lo[1], what + ": on the thighs, not in or over them").toBeLessThan(0.3);
      expect(r.L.lo[1], what + ": on the thighs, not in or over them").toBeGreaterThan(0.25);
    } else if (r.pose === "ruku") {
      const middle = (r.L.lo[1] + r.L.hi[1]) / 2;
      expect(Math.abs(middle - r.knee[1]), what + ": at the knee (m)").toBeLessThan(0.05);
      expect(r.L.lo[2] - r.front, what + ": off the knee (m)").toBeLessThan(0.012);
      expect(r.L.lo[2] - r.front, what + ": in the knee (m)").toBeGreaterThan(-0.025);
    } else if (r.pose === "qiyam") {
      palmsOf(r).forEach((n) => expect(n[2], what + ": palms to the chest").toBeLessThan(-0.95));
    } else {
      palmsOf(r).forEach(function (n) {
        expect(n[1], what + ": palms look up").toBeGreaterThan(0.55);
        expect(n[2], what + ": and to the face").toBeLessThan(-0.45);
      });
    }
  }
});

test("PLAY-028 a prayer pose blends in from where he stood, also the first time", async ({
  page,
}) => {
  await bootKq(page, BASE + "&hero=dani");
  const moved = await page.evaluate(function () {
    const F = window.KQ.Figures;
    const { rig } = window.KQ.Game.S.player;
    const { JOINTS } = F.POSE_PARTS;
    return ["sujud", "julus", "qiyam", "doa"].map(function (pose) {
      F.pose(rig, "idle", 0, 1);
      const was = JOINTS.map((k) => rig[k].quaternion.clone());
      F.pose(rig, pose, 0.3, 0);
      return Math.max(...JOINTS.map((k, i) => rig[k].quaternion.angleTo(was[i])));
    });
  });
  moved.forEach((a) => expect(a).toBeLessThan(0.001));
});

/** In the page, as window.__toGlass: how far (m) a head is behind the windscreen of a car. */
function installGlass() {
  const T = window.THREE;
  /** The windscreen at a height (z): it bulges out half way up, as roofLine in vehicle-car-shape.js. */
  const glassAt = function (s, y) {
    const [half, top] = [s.belt + (s.roof - s.belt) * 0.56, s.roof - 0.018];
    const mid = (s.A + s.B) / 2;
    if (y < half) return s.A + ((y - s.belt) / (half - s.belt)) * (mid - s.A);
    return mid + ((Math.min(y, top) - half) / (top - half)) * (s.B - mid);
  };
  window.__toGlass = function (style, car, head) {
    const s = window.KQ.Figures.VehicleCarShape.style(style);
    car.updateMatrixWorld(true);
    const m = new T.Matrix4().copy(car.matrixWorld).invert().multiply(head.matrixWorld);
    const pos = head.geometry.attributes.position;
    let gap = Infinity;
    for (let i = 0; i < pos.count; i += 1) {
      const p = new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m);
      if (p.y > s.roof) continue; // above the roof, which fades while he drives
      gap = Math.min(gap, glassAt(s, p.y) - p.z);
    }
    return gap;
  };
}

/** In the page: the hero at the wheel of each car style: how far the head is behind the glass, hands to wheel. */
function atTheWheel() {
  const G = window.KQ.Game;
  const K = window.__kq;
  const T = window.THREE;
  const { rig } = G.S.player;
  const run = (n) => {
    for (let i = 0; i < n; i += 1) G.Loop.frame(1 / 30, true);
  };
  K.step(300, true);
  const cars = () => G.Vehicles.debug().list.filter((v) => v.kind === "car");
  const styles = new Map(
    cars()
      .reverse() // the first of each style
      .map((v) => [v.style, v.id]),
  );
  return [...styles].map(function ([style, id]) {
    G.Vehicles.returnAll();
    const v = cars().find((c) => c.id === id);
    K.place(v.x + Math.cos(v.heading) * 1.3, v.z - Math.sin(v.heading) * 1.3, 0);
    run(1);
    G.Vehicles.press("vehicle:" + id);
    run(20);
    if (G.Vehicles.debug().mounted !== id) return { style, gap: "not in the car" };
    const gap = window.__toGlass(style, G.Vehicles.byId(id).mesh.group, rig.head);
    const at = (o) => o.getWorldPosition(new T.Vector3());
    const hands = !rig.wheel
      ? [9]
      : ["handL", "handR"].map((k) => at(rig[k]).distanceTo(at(rig.wheel)));
    G.Vehicles.press("vehicle:exit");
    run(20);
    return { style, gap, hands };
  });
}

for (const who of ["dani", "boy", "girl"])
  test(`PLAY-028 ${who}: the head stays behind the windscreen of every car, the hands on the wheel`, async ({
    page,
  }) => {
    await bootKq(page, BASE + "&hero=" + who + "&enter=0"); // no walk to the door
    await page.evaluate(installGlass);
    const rows = await page.evaluate(atTheWheel);
    expect(rows.length).toBe(5);
    for (const r of rows) {
      expect(r.gap, r.style + ": head to glass (m)").toBeGreaterThan(0.01);
      r.hands.forEach((d) => expect(d, r.style + ": wrist to wheel (m)").toBeLessThan(0.14));
    }
  });
