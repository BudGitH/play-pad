// Kampung Quest: things to do at home (PLAY-037 H3, H4, H7, H8), in Singapore and in Makkah: every one of the ten does what
// it says and can be seen, a drawing is made with the pointer, all of it is still there after a reload, and a prayer that
// is due comes first.
// Run: PW_PORT=6131 npx playwright test tests/kampung-quest-home-play.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const CITIES = [
  { name: "kampung", url: BASE },
  { name: "makkah", url: BASE + "&region=haramain" },
];
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const play = (page) => kq(page, () => window.__kq.homePlay());

/** Boot, start and stand in the flat at 10:40. */
async function boot(page, url) {
  await page.goto(url);
  await enter(page);
}

/** From the title screen into the flat. */
async function enter(page) {
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.KQ.Game.Home.home().ready());
  await expect
    .poll(() => kq(page, () => window.KQ.Game.Home.home().ready()), { timeout: 60_000 })
    .toBe(true);
  await kq(page, () => {
    window.__kq.setMinute(640);
    window.__kq.goHome({ instant: true });
    window.__kq.step(300, true);
  });
}

/** Seconds of the game, in small steps. */
const wait = (page, s) =>
  kq(page, (n) => { for (let i = 0; i < n * 10; i += 1) window.__kq.step(100, true); }, s); // prettier-ignore

/** Stand at a thing; the ids the Action control offers there. */
function standAt(id) {
  const spot = window.KQ.Game.Home.home().inside.find((i) => i.id === id);
  window.__kq.place(spot.pos.x, spot.pos.z, 0, true);
  window.__kq.step(400, true);
  return window.__kq.state().targets.map((t) => t.id);
}

/** Go to a thing and do it. */
async function act(page, id, seconds) {
  const offered = await kq(page, standAt, id);
  expect(offered, "offered at its place: " + id).toContain(id);
  await kq(page, (x) => window.__kq.homeAct(x), id);
  await wait(page, seconds);
}

/** Plant and fish. */
async function livingThings(page) {
  const before = await play(page);
  await act(page, "home_plant", 6);
  const after = await play(page);
  expect(after.grown).toBe(before.grown + 1);
  expect(after.size).toBeGreaterThan(before.size + 0.02);
  await act(page, "home_plant", 3);
  expect((await play(page)).grown, "once a day").toBe(after.grown);
  await act(page, "home_fish", 1);
  expect((await play(page)).food).toBeGreaterThan(0);
  await wait(page, 8);
}

/** Machine, rack, fold. */
async function laundry(page) {
  await act(page, "home_laundry", 1);
  expect((await play(page)).washing).toBeGreaterThan(0);
  await wait(page, 8);
  await act(page, "home_rack", 5);
  expect((await play(page)).wash).toBe(2);
}

/** Fan, lights, drink, train, shelf. */
async function theRest(page) {
  const was = await play(page);
  await act(page, "home_fan", 3);
  await act(page, "home_lamps", 0.2);
  const now = await play(page);
  expect([now.fan, now.lamps]).toEqual([!was.fan, !was.lamps]);
  await kq(page, () => window.__kq.homeAct("home_lamps"));
  await act(page, "home_drink", 4);
  await act(page, "home_train", 1);
  expect((await play(page)).running).toBeGreaterThan(0);
  await act(page, "home_shelf", 0.2);
  await expect(page.locator(".kq-shelf-sheet")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".kq-shelf-sheet")).toHaveCount(0);
}

/** Sit down and draw a line and a dot with the pointer. */
async function draw(page) {
  await act(page, "home_draw", 6);
  const paper = page.locator(".kq-draw-paper");
  await expect(paper).toBeVisible();
  const r = await paper.boundingBox();
  const to = (x, y) => page.mouse.move(r.x + r.width * x, r.y + r.height * y);
  await to(0.2, 0.7);
  await page.mouse.down();
  for (let i = 1; i <= 10; i += 1) await to(0.2 + i * 0.05, 0.7 - i * 0.03);
  await page.mouse.up();
  await page.getByRole("button", { name: "Yellow" }).click();
  await page.mouse.click(r.x + r.width * 0.8, r.y + r.height * 0.2);
  await page.getByRole("button", { name: "Hang it up" }).click();
  await expect(paper).toHaveCount(0);
  await wait(page, 3);
}

for (const city of CITIES) {
  test(`${city.name}: every thing to do at home works`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await boot(page, city.url);
    await livingThings(page);
    await laundry(page);
    await theRest(page);
    await draw(page);
    const { art } = await play(page);
    expect(art).toHaveLength(2);
    expect([art[0].length > 10, art[1][0], art[1].length]).toEqual([true, 3, 4]);
    expect((await kq(page, () => window.KQ.Game.Home.debug())).scene).toBeFalsy();
    expect(errors).toEqual([]);
  });
}

/** The things whose place, turn or size is not a number: they would not be drawn. */
function brokenThings() {
  const bad = [];
  window.KQ.Game.Home.home().group.traverse(function (o) {
    o.updateWorldMatrix(true, false);
    if (!o.matrixWorld.elements.every(Number.isFinite)) bad.push(o.name || o.type);
  });
  return bad;
}

test("what was done is still there after a reload, and the keepsakes stand on the shelf", async ({
  page,
}) => {
  await boot(page, BASE);
  await act(page, "home_plant", 3);
  await act(page, "home_laundry", 8);
  await act(page, "home_rack", 4);
  await draw(page);
  await kq(page, () => {
    const goods = window.KQ.Sim.Goods.keepsakes(window.KQ.region).slice(0, 3);
    goods.forEach((g) => window.KQ.Game.S.sim.keepsakes.add(g.id));
  });
  await wait(page, 11); // the game saves by itself every 10 seconds
  const was = await play(page);
  await page.reload();
  await enter(page);
  const now = await play(page);
  expect([now.grown, now.wash, now.art]).toEqual([was.grown, was.wash, was.art]);
  await expect.poll(async () => (await play(page)).shown).toBe(3);
  expect(await kq(page, brokenThings), "everything stands where numbers put it").toEqual([]);
});

test("a hungry hero at home hears of the food at home, not of the hawker centre", async ({
  page,
}) => {
  await boot(page, BASE);
  await wait(page, 25);
  const said = await kq(page, () => window.KQ.Game.S.sim.hints.snapshot());
  expect(said.nudged).toBe(true);
  await expect(page.locator(".kq-toast", { hasText: /food on the table at home/ })).toHaveCount(1);
});

test("a prayer that is due comes first", async ({ page }) => {
  await boot(page, BASE);
  await kq(page, standAt, "home_fish");
  const fed = await kq(page, () => {
    const flow = window.KQ.Game.PrayerFlow;
    const keep = flow.restBlocked;
    flow.restBlocked = () => true;
    try {
      window.__kq.homeAct("home_fish");
      return window.__kq.homePlay().food;
    } finally {
      flow.restBlocked = keep;
    }
  });
  expect(fed).toBe(0);
});

/** The paper and every tool inside the picture; tools at least 48 px. */
function padFit() {
  const all = [...document.querySelectorAll(".kq-draw-paper, .kq-draw button")];
  const bad = all.filter(function (e) {
    const r = e.getBoundingClientRect();
    const inside = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    return !inside || Math.min(r.width, r.height) < 47.5;
  });
  const paper = document.querySelector(".kq-draw-paper").getBoundingClientRect();
  return { tools: all.length, bad: bad.length, paper: Math.round(paper.width) };
}

test("the drawing pad and the shelf fit every screen", async ({ page }) => {
  await boot(page, BASE);
  await act(page, "home_draw", 6);
  for (const [width, height, least] of [
    [1280, 720, 700],
    [820, 1180, 600],
    [844, 390, 400],
    [667, 331, 330],
    [390, 844, 320],
    [360, 640, 290],
  ]) {
    await page.setViewportSize({ width, height });
    const enough = () => kq(page, padFit).then((f) => ({ ...f, paper: f.paper >= least }));
    await expect.poll(enough, `${width} x ${height}`).toEqual({ tools: 15, bad: 0, paper: true });
  }
});

test("inside, the flat stays under 400 draw calls on the low tier", async ({ page }) => {
  await boot(page, BASE);
  const worst = await kq(page, () => {
    const { x, z } = window.KQ.Game.Home.home().origin;
    let most = 0;
    for (const [ax, az] of [[5, -8], [8, -6], [4.5, -4.5], [12, -1.7], [6, -2]]) // prettier-ignore
      for (let a = 0; a < 6.2; a += 1.57) {
        window.__kq.place(x + ax, z + az, a, true);
        window.__kq.step(300);
        most = Math.max(most, window.__kq.stats().calls);
      }
    return most;
  });
  expect(worst).toBeLessThan(400);
});
