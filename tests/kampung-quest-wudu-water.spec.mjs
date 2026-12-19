// Kampung Quest hotfix: wudu is only taken at a water point (the mosque's men's / women's taps, a
// home's bathroom sink, the Haram's ablution rows). Away from water the hero is told so and sent to
// the nearest tap; at a tap the Action word is "Wudu", the hero stands at the tap facing it, and a
// stream of water runs while a wash step shows.
//
// Run: npx playwright test tests/kampung-quest-wudu-water.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const state = (page) => kq(page, () => window.__kq.state());
const step = (page, ms) => kq(page, (t) => window.__kq.step(t, true), ms);

async function boot(page, query = "") {
  const problems = [];
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
  await page.goto(GAME + query);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kq button.primary").first().click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await step(page, 300);
  return problems;
}

const water = (page) => kq(page, () => window.KQ.Game.Water.debug());
const flow = async (page) => (await state(page)).prayer.flow;
const dialog = (page) => page.getByRole("dialog", { name: "Wudu steps" });
const owe = (page) => kq(page, () => window.__kq.forcePrayer("zohor"));

/** Where the hero stands and faces now. */
const pose = (page) =>
  kq(page, () => {
    const P = window.KQ.Game.S.player;
    return { x: P.pos.x, z: P.pos.z, heading: P.heading };
  });

/** Every water point's standing spot is free to stand on (no collider in the way). */
async function spotsFree(page) {
  return kq(page, () => {
    const G = window.KQ.Game;
    return G.Water.points().filter((p) =>
      G.Collide.blockedAt(G.S.world.colliders, p.x, p.z, G.Player.RADIUS),
    );
  });
}

test.describe.configure({ timeout: 240_000 });

test("boy: refused away from water with a go-here target", async ({ page }) => {
  const problems = await boot(page);
  await owe(page);
  await kq(page, () => window.__kq.place(30, 30, 0));
  await step(page, 300);
  await kq(page, () => window.KQ.Game.PrayerFlow.next());
  await step(page, 200);
  await expect(dialog(page)).toBeHidden();
  expect(await flow(page), "no flow starts away from water").toBeNull();
  const target = await kq(page, () => window.KQ.Game.MapTarget.active());
  expect(target.id).toMatch(/^water:wudu_tap_\d$/);
  expect(target.kind).toBe("wudu");
  await expect(page.locator("#kq")).toContainText("Find water for wudu");

  // the hall is not water either
  await kq(page, () => window.__kq.teleport("mosque_hall"));
  await step(page, 300);
  await page.keyboard.press("e");
  await step(page, 200);
  await expect(dialog(page)).toBeHidden();
  expect(await flow(page)).toBeNull();

  expect(problems).toEqual([]);
});

test("boy: at the mosque taps wudu runs, facing the tap, and the stream stops after", async ({
  page,
}) => {
  const problems = await boot(page);
  await owe(page);
  // the taps: one word, Wudu; standing spots are free; a boy gets the men's side only
  expect(await spotsFree(page), "no water point stands inside a collider").toEqual([]);
  await kq(page, () => window.__kq.teleport("mosque_wudu"));
  await step(page, 300);
  expect((await state(page)).target).toMatchObject({ label: "Wudu" });
  await page.keyboard.press("e");
  await expect(dialog(page)).toBeVisible();
  expect(await flow(page)).toMatchObject({ phase: "wudu" });
  const at = await kq(page, () => {
    const G = window.KQ.Game;
    const tap = G.PrayerFlow.state.tap;
    return { tap, hero: { x: G.S.player.pos.x, z: G.S.player.pos.z, h: G.S.player.heading } };
  });
  expect(Math.hypot(at.hero.x - at.tap.x, at.hero.z - at.tap.z), "stands at the tap").toBeLessThan(
    0.05,
  );
  const toTap = Math.atan2(at.tap.spout.x - at.hero.x, at.tap.spout.z - at.hero.z);
  const turn = Math.abs(Math.atan2(Math.sin(toTap - at.hero.h), Math.cos(toTap - at.hero.h)));
  expect(turn, "faces the tap").toBeLessThan(0.3);
  expect(at.tap.id).toMatch(/^wudu_tap_\d$/);
  // niat, then a wash: the stream of water runs
  await page.locator(".kq-wudu-act").click();
  await step(page, 100);
  expect((await water(page)).streamVisible).toBe(true);
  for (let i = 0; i < 60 && (await flow(page))?.phase === "wudu"; i += 1)
    await page.locator(".kq-wudu-act").click();
  expect((await flow(page)).phase).toBe("pray");
  expect((await water(page)).streamVisible, "the water stops with the wudu").toBe(false);
  expect(problems).toEqual([]);
});

test("girl: the women's room taps only; men's taps offer her nothing", async ({ page }) => {
  const problems = await boot(page, "&hero=girl");
  await owe(page);
  await kq(page, () => window.__kq.teleport("mosque_wudu")); // the men's shelter
  await step(page, 300);
  expect((await state(page)).target?.label ?? null, "no Wudu at the men's taps").not.toBe("Wudu");
  await kq(page, () => window.KQ.Game.PrayerFlow.next());
  await step(page, 200);
  await expect(dialog(page)).toBeHidden();
  const target = await kq(page, () => window.KQ.Game.MapTarget.active());
  expect(target.id, "sent to the women's side").toMatch(/^water:wudu_tap_w\d$/);
  const w = await kq(page, () => window.KQ.Game.Water.points().find((p) => p.side === "women"));
  await kq(page, (p) => window.__kq.place(p.x, p.z + 0.3, p.heading), w);
  await step(page, 300);
  expect((await state(page)).target).toMatchObject({ label: "Wudu" });
  await page.keyboard.press("e");
  await expect(dialog(page)).toBeVisible();
  expect(await kq(page, () => window.KQ.Game.PrayerFlow.state.tap.side)).toBe("women");
  expect(problems).toEqual([]);
});

test("home: the bathroom sink is the water; the flat's other rooms are not", async ({ page }) => {
  const problems = await boot(page);
  await owe(page);
  await kq(page, () => window.__kq.goHome({ instant: true }));
  await step(page, 1500);
  const h = await kq(page, () => window.__kq.home());
  expect(h.inside).toBe(true);
  expect(await spotsFree(page), "the sink's standing spot is free").toEqual([]);
  await kq(page, () => window.KQ.Game.PrayerFlow.next()); // wherever the hero stands: not at the sink
  await step(page, 200);
  await expect(dialog(page)).toBeHidden();
  expect(await flow(page)).toBeNull();
  await expect(page.locator("#kq")).toContainText("Find water for wudu");
  await kq(page, (s) => window.__kq.place(s.x, s.z, s.heading), h.spots.sink);
  await step(page, 300);
  expect((await state(page)).target).toMatchObject({ id: "home_wudu", label: "Wudu" });
  await page.keyboard.press("e");
  await expect(dialog(page)).toBeVisible();
  const p = await pose(page);
  expect(Math.hypot(p.x - h.spots.sink.x, p.z - h.spots.sink.z)).toBeLessThan(0.05);
  await page.locator(".kq-wudu-act").click();
  await page.locator(".kq-wudu-act").click();
  await step(page, 100);
  expect((await water(page)).streamVisible).toBe(true);
  expect(problems).toEqual([]);
});

test("Haram: taps near the outer courtyard (outside the mataf), men's and women's rows", async ({
  page,
}) => {
  const problems = await boot(page, "&region=haramain");
  await owe(page);
  const pts = await kq(page, () => window.KQ.Game.Water.points());
  expect(pts.filter((p) => p.side === "men").length).toBeGreaterThanOrEqual(3);
  expect(pts.filter((p) => p.side === "women").length).toBeGreaterThanOrEqual(3);
  pts.forEach((p) =>
    expect(Math.hypot(p.x, p.z), p.id + " is outside the mataf").toBeGreaterThan(32),
  );
  expect(await spotsFree(page), "no standing spot inside a collider").toEqual([]);
  await kq(page, () => window.__kq.place(0, 60, 0)); // away from the taps
  await step(page, 300);
  await kq(page, () => window.KQ.Game.PrayerFlow.next());
  await step(page, 200);
  await expect(dialog(page)).toBeHidden();
  expect(await kq(page, () => window.KQ.Game.MapTarget.active().id)).toMatch(/^water:wudu_tap_\d$/);
  await kq(page, () => window.__kq.teleport("mosque_wudu"));
  await step(page, 300);
  expect((await state(page)).target).toMatchObject({ label: "Wudu" });
  await page.keyboard.press("e");
  await expect(dialog(page)).toBeVisible();
  expect(problems).toEqual([]);
});
