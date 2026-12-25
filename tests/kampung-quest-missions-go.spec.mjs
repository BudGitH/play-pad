// Kampung Quest, PLAY-035: missions on the move and the party at the end.
//   - every checkpoint, runaway way and waiting place is free ground, so no mission can get stuck;
//   - each kind is played from its start to its party: a drive, a race, hide and seek, a chase, a lift, a camel ride;
//   - the way there is right: without the ride a course needs, the arrow points to one;
//   - the party fits a phone held either way, shows the hero, and closes with a tap or Escape;
//   - the missions sheet leads to a giver and starts a done race again; low quality stays under its draw calls.
// Run: npx playwright test tests/kampung-quest-missions-go.spec.mjs
/* eslint-disable max-lines-per-function -- describe blocks hold the cases */
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";

async function boot(page, region) {
  await page.goto(BASE + (region ? "&region=" + region : ""));
  await expect
    .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 120_000 })
    .toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await page.evaluate(installPlayer);
}

/** In the page, as window.__go: accept a mission and do one step at a time the way a player would (by moving). */
function installPlayer() {
  const G = window.KQ.Game;
  const kq = window.__kq;
  const missions = () => G.S.sim.missions;
  const cur = () => G.Vehicles.current() || G.MountRide.current();
  const getOn = function (o) {
    const at = G.MissionFlow.targetPos();
    const all = G.Vehicles.all().concat(G.Mounts.list());
    const v = all.find((x) => Math.hypot(x.sim.x - at.x, x.sim.z - at.z) < 0.1);
    if (!v || !o.ride.includes(v.kind)) throw new Error("the arrow does not point to a ride");
    kq.place(v.sim.x + 1.6, v.sim.z + 1.6, 0, true);
    if (v.rig && G.Mounts.byId(v.id)) G.MountRide.mount(v);
    else {
      G.Vehicles.press("vehicle:" + v.id);
      G.Vehicles.finishScene();
    }
    kq.step(300, true);
  };
  /** Where to go: the arrow's place, or (hide and seek, close by) the hidden child itself. */
  const goal = function (o) {
    const at = G.MissionFlow.targetPos();
    if (at || o.type !== "course") return at;
    const p = window.KQ.Sim.COURSES[o.target].at[G.MissionCourse.debug().left[0]];
    return { x: p[0], z: p[1] };
  };
  const move = function (at, off) {
    const v = cur();
    if (!v) return kq.place(at.x, at.z - off, 0, true);
    Object.assign(v.sim, { x: at.x - off, z: at.z, speed: 0 });
    return kq.step(120, true);
  };
  window.__go = {
    accept: (id) => (G.MissionFlow.accept(window.KQ.Sim.MISSIONS_FLEX.find((m) => m.id === id)), kq.step(100, true)), // prettier-ignore
    /** One move; returns the step type, or null when the mission is over. */
    move() {
      const p = missions().progress();
      if (!p) return null;
      const o = p.options[0];
      if (o.type === "mount") getOn(o);
      else {
        move(goal(o), o.type === "lift" ? 2.5 : o.type === "talk" ? 1.1 : 0);
        if (o.type === "talk") G.MissionFlow.talk(G.S.npcs.byId[o.target]);
        if (o.type === "photo") kq.interact();
      }
      kq.step(200, true);
      return o.type;
    },
    /** Play on until the party is open; returns the types of the steps that were done. */
    finish() {
      const seen = [];
      for (let i = 0; i < 90; i += 1) {
        const type = window.__go.move();
        if (!type) break;
        if (seen[seen.length - 1] !== type) seen.push(type);
      }
      for (let i = 0; i < 4; i += 1) document.querySelector(".kq-bubble-actions .primary")?.click();
      for (let i = 0; i < 8; i += 1) kq.step(100, true);
      return { seen, party: G.Party.debug().open, done: missions().completed() };
    },
    getOff() {
      if (G.Vehicles.mounted()) G.Vehicles.press("");
      G.Vehicles.finishScene();
      if (G.MountRide.current()) G.MountRide.leave();
      for (let i = 0; i < 15; i += 1) kq.step(100, true);
    },
  };
}

/** Play a mission to its party. */
const play = (page, id) =>
  page.evaluate((m) => {
    window.__go.accept(m);
    return window.__go.finish();
  }, id);

/** Close the party with its big button and get off whatever the hero rides. */
async function closeParty(page) {
  await page.locator(".kq-party-acts .primary").click();
  await expect(page.locator(".kq-party")).toHaveCount(0);
  await page.evaluate(() => window.__go.getOff());
}

/** What stands in the way of the courses of this region: a list of words, empty when all is free. */
function blockedPlaces() {
  const { Course, COURSES, MISSIONS_FLEX } = window.KQ.Sim;
  const world = window.KQ.Game.S.world;
  const holy = window.KQ.region === "haramain";
  const free = (x, z, r) =>
    !world.colliders.some(
      (o) => x > o.minX - r && x < o.maxX + r && z > o.minZ - r && z < o.maxZ + r,
    );
  const out = [];
  const look = function (what, x, z, r) {
    const at = `${what} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
    if (!free(x, z, r)) out.push(at);
  };
  const zones = window.KQ.Game.VehicleSpots.zones();
  const noRide = (x, z) => window.KQ.Sim.Vehicle.zoneAt(zones, x, z, 0.6);
  Object.values(COURSES)
    .filter((c) => Boolean(c.city) === holy)
    .forEach(function (c) {
      c.at.forEach((p, i) => look(c.id + " point " + i, p[0], p[1], c.ride ? 0.6 : 0.35));
      c.at.forEach((p, i) => {
        const zone = c.ride && noRide(p[0], p[1]);
        if (zone) out.push(`${c.id} point ${i}: a ride may not go there (${zone.say})`);
      });
      if (!c.lead && !c.rival) return;
      for (let d = 0; d < Course.length(c.at); d += 0.4) {
        const p = Course.along(c.at, d);
        look(c.id + " way", p.x, p.z, 0.3);
      }
    });
  MISSIONS_FLEX.filter((m) => (m.region === "haramain") === holy)
    .flatMap((m) => m.steps)
    .filter((s) => s.type === "lift")
    .forEach((s) => look("kerb", s.from[0], s.from[1], 0.35));
  return out;
}

test.describe("PLAY-035 missions on the move: Singapore", () => {
  test.describe.configure({ mode: "serial" });
  let page;
  const errors = [];

  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });
    page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await boot(page);
  });
  test.afterAll(() => page.context().close());

  test("every checkpoint, runaway way and kerb is free ground", async () => {
    expect(await page.evaluate(blockedPlaces)).toEqual([]);
  });

  test("a drive: the arrow leads to a car, the gates count, the party fits a phone on its side", async () => {
    await page.evaluate(() => window.__go.accept("go_drive"));
    const start = await page.evaluate(() => [
      window.__go.move(),
      window.__go.move(),
      window.__go.move(),
    ]);
    expect(start).toEqual(["mount", "course", "course"]);
    const way = await page.evaluate(() => {
      const G = window.KQ.Game;
      const next = window.KQ.Sim.COURSES[G.MissionCourse.debug().id].at[2];
      const to = G.MissionFlow.targetPos();
      return Math.hypot(to.x - next[0], to.z - next[1]);
    });
    expect(way, "two gates done: the arrow is on the third").toBeLessThan(0.1);
    await page.evaluate(() => window.__kq.step(300));
    expect(await page.evaluate(() => window.__kq.lifeChip().run)).toMatch(
      /^0:0\d {3}★★★ until 0:\d\d$/,
    );
    const look = await page.evaluate(() => window.KQ.Game.CourseLook.debug());
    expect(look.gates).toBe(2);
    const calls = await page.evaluate(() => window.KQ.Game.S.renderer.info.render.calls);
    expect(calls, "low quality at the wheel").toBeLessThan(400);
    const res = await page.evaluate(() => window.__go.finish());
    expect(res.party).toBe("go_drive");
    await expect(page.locator(".kq-party-star.is-on")).toHaveCount(3); // the card has long landed by then
    const card = await page.locator(".kq-sheet-party .kq-sheet-box").evaluate((e) => ({
      fits: e.scrollHeight <= e.clientHeight + 1,
      top: e.getBoundingClientRect().top,
      bottom: e.getBoundingClientRect().bottom,
    }));
    expect(card.fits).toBe(true);
    expect(card.top).toBeGreaterThanOrEqual(0);
    expect(card.bottom).toBeLessThanOrEqual(390);
    await closeParty(page);
  });

  test("an obstacle right beside the car does not push the driver out of the seat", async () => {
    const still = await page.evaluate(() => {
      const G = window.KQ.Game;
      const v = G.Vehicles.all().find((x) => x.kind === "car");
      window.__kq.place(v.sim.x + 1.6, v.sim.z + 1.6, 0, true);
      G.Vehicles.press("vehicle:" + v.id);
      G.Vehicles.finishScene();
      window.__kq.step(300, true);
      const { x, z } = G.S.player.pos;
      const box = { minX: x - 0.7, maxX: x + 1.2, minZ: z - 0.8, maxZ: z + 0.8 };
      G.S.world.colliders.push(box);
      window.__kq.step(300, true);
      G.S.world.colliders.splice(G.S.world.colliders.indexOf(box), 1);
      const p = G.S.player.pos;
      return { seated: G.Vehicles.seated(), off: Math.hypot(p.x - v.sim.x, p.z - v.sim.z) };
    });
    expect(still.seated).toBe(true);
    expect(still.off, "still in the car").toBeLessThan(1);
    await page.evaluate(() => window.__go.getOff());
  });

  test("a race: Rafi runs along, the hero is first, and it can be run again at once", async () => {
    await page.evaluate(() => window.__go.accept("go_race"));
    await page.evaluate(() => window.__go.move());
    const ran = await page.evaluate(() => {
      const a = window.KQ.Game.Actors.get("go_rafi");
      const x = a.x;
      for (let i = 0; i < 20; i += 1) window.__kq.step(100, true);
      return a.x - x;
    });
    expect(ran, "metres in two seconds").toBeGreaterThan(3);
    expect((await page.evaluate(() => window.__go.finish())).party).toBe("go_race");
    await expect(page.locator(".kq-party-time")).toContainText("You were first!");
    const gone = await page.evaluate(() => {
      for (let i = 0; i < 20; i += 1) window.__kq.step(100, true);
      return !window.KQ.Game.Actors.get("go_rafi").busy;
    });
    expect(gone, "Rafi has gone home").toBe(true);
    const before = await page.evaluate(() => window.KQ.Game.S.sim.economy.coins);
    await page.getByRole("button", { name: "Again!" }).click();
    await page.evaluate(() => window.__go.finish());
    const after = await page.evaluate(() => window.KQ.Game.S.sim.economy.coins);
    expect(after - before, "a second go on one day is for the time, not the coins").toBeLessThan(8);
    await closeParty(page);
  });

  test("hide and seek, the trolley, the cat and the lift are played to their party", async () => {
    test.setTimeout(150_000);
    expect(await play(page, "go_seek")).toMatchObject({ seen: ["course"], party: "go_seek" });
    await closeParty(page);
    expect(await play(page, "go_trolley")).toMatchObject({ seen: ["chase"], party: "go_trolley" });
    await closeParty(page);
    await page.evaluate(() => window.__go.accept("go_cat"));
    const cat = await page.evaluate(() => {
      const at = () => window.KQ.Game.MissionChase.debug();
      window.__kq.place(60, 60, 0, true);
      const a = at();
      for (let i = 0; i < 20; i += 1) window.__kq.step(100, true);
      return Math.hypot(at().x - a.x, at().z - a.z);
    });
    expect(cat, "she waits for a hero who is far behind").toBeLessThan(0.1);
    await page.evaluate(() => {
      for (let i = 0; i < 400 && window.KQ.Game.MissionChase.debug(); i += 1) window.__go.move();
      for (let i = 0; i < 8; i += 1) window.__kq.step(100, true);
    });
    expect(await page.evaluate(() => window.KQ.Game.Party.debug().open)).toBe("go_cat");
    await closeParty(page);
    await page.evaluate(() => {
      window.__go.accept("go_lift");
      // passing traffic can break off getting in: a player presses again
      for (let i = 0; i < 8 && !window.KQ.Game.MissionLift.debug().aboard; i += 1)
        window.__go.move();
    });
    expect(await page.evaluate(() => window.KQ.Game.MissionLift.debug())).toMatchObject({
      who: "atuk",
      aboard: true,
    });
    const air = await page.evaluate(() => window.KQ.Game.MissionLift.debug().under);
    expect(air, "his cap stays under the roof").toBeGreaterThan(0.02);
    expect(air, "and he is not sunk into the seat").toBeLessThan(0.4);
    expect((await page.evaluate(() => window.__go.finish())).party).toBe("go_lift");
    const atuk = await page.evaluate(() => {
      const a = window.KQ.Game.S.npcs.byId.atuk;
      return { hidden: a.hidden, near: Math.hypot(a.x - 61, a.z + 1) < 14 };
    });
    expect(atuk).toEqual({ hidden: false, near: true });
    await closeParty(page);
  });

  test("My missions: a tap leads to the giver, who offers that one; a done race starts again", async () => {
    await page.evaluate(() => window.KQ.Game.Actions.handle("missions"));
    await page.getByRole("button", { name: /^Bicycle rally\. Irfan/ }).click();
    const st = await page.evaluate(() => ({
      place: window.KQ.Game.MapTarget.active(),
      offer: window.KQ.Game.S.sim.missions.offerFor("kid_irfan").id,
    }));
    expect(st.place.label).toBe("Irfan");
    expect(st.offer).toBe("go_rally");
    await page.evaluate(() => window.KQ.Game.Actions.handle("missions"));
    const again = page.getByRole("button", { name: /Race Rafi to the garden\. Best time/ });
    const next = page.getByRole("button", { name: "Next page" });
    while (!(await again.isVisible()) && (await next.isEnabled())) await next.click(); // done ones are last
    await again.click();
    expect(await page.evaluate(() => window.KQ.Game.S.sim.missions.active().id)).toBe("go_race");
    expect(errors).toEqual([]);
  });
});

test("PLAY-035 upright phone: the party leaves the face in view and Escape closes it", async ({
  browser,
}) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true });
  const page = await ctx.newPage();
  await boot(page);
  expect((await play(page, "go_balloons")).seen).toEqual(["course", "talk"]);
  const settled = (e) => Promise.all(e.getAnimations().map((a) => a.finished)).then(() => true);
  await page.locator(".kq-sheet-party .kq-sheet-box").evaluate(settled);
  const view = await page.evaluate(() => {
    for (let i = 0; i < 25; i += 1) window.__kq.step(100, true);
    window.__kq.step(50);
    const S = window.KQ.Game.S;
    const p = S.player.group.position.clone();
    p.y += 0.85;
    p.project(S.camera);
    const box = document.querySelector(".kq-sheet-party .kq-sheet-box");
    const facing = Math.cos(S.player.heading - Math.atan2(S.camera.position.x - S.player.pos.x, S.camera.position.z - S.player.pos.z)); // prettier-ignore
    const r = box.getBoundingClientRect();
    return { y: ((1 - p.y) / 2) * innerHeight, top: r.top, bottom: r.bottom, fits: box.scrollHeight <= box.clientHeight + 1, facing }; // prettier-ignore
  });
  expect(view.fits).toBe(true);
  expect(view.bottom).toBeLessThanOrEqual(640);
  expect(view.y, "the face is over the card").toBeLessThan(view.top);
  expect(view.y).toBeGreaterThan(0);
  expect(view.facing, "looking at us").toBeGreaterThan(0.8);
  await page.keyboard.press("Escape");
  await expect(page.locator(".kq-party")).toHaveCount(0);
  await ctx.close();
});

test("PLAY-035 Makkah: free ground, and the camel trail from the yard to its party", async ({
  page,
}) => {
  await boot(page, "haramain");
  expect(await page.evaluate(blockedPlaces)).toEqual([]);
  expect(await play(page, "hg_camel")).toMatchObject({
    seen: ["mount", "course"],
    party: "hg_camel",
  });
});

test("PLAY-036 Ta'if: the ride on its own horse, the bicycle, the baskets, the honey round and the labels", async ({
  page,
}) => {
  await boot(page, "haramain");
  await page.evaluate(() => {
    window.__kq.allMissions(true); // not only today's
    window.__kq.place(1181, 56, 0, true);
    window.__kq.step(100); // (with a picture) the world notices the new town
  });
  for (const id of ["tf_horse", "tf_bike", "tf_petals", "tf_honey", "tf_labels"]) {
    const r = await play(page, id);
    expect(r.party, JSON.stringify(r)).toBe(id);
    expect(r.seen).toContain("course");
    await closeParty(page);
  }
});
