// Kampung Quest HUD clutter (PLAY-017): cards, messages and sheets stay out of the player's way.
//   For each viewport x state: the centre band (the middle 40 % of the width x the middle 50 % of the height) is
//   free of HUD panels (except a modal sheet or the dialogue strip the player opened), HUD panels do not overlap
//   each other, a phone exploring covers < 25 % of the screen, the message queue shows ONE pill, the dialogue
//   strip is short, and a portrait phone's sheet is a bottom sheet of at most ~62 % of the height.
// Run: PW_PORT=5744 npx playwright test tests/kampung-quest-hud-clutter.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { VIEWPORTS, STATES, setState, measure } from "./kq-hud-probe.mjs";

const URL = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
test.describe.configure({ mode: "serial", timeout: 420_000 });

const isPhone = (n) => n.startsWith("phone");

async function boot(browser, vp, touch) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  await page.goto(URL);
  await expect
    .poll(() => page.evaluate(() => window.__kq?.loaded), { timeout: 150_000 })
    .toBe(true);
  await page.locator("#kq button.primary").first().click();
  await expect.poll(() => page.evaluate(() => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => {
    window.__kq.step(500);
    window.__kq.greetChance(0);
  });
  await page.waitForTimeout(1200);
  return { ctx, page };
}

for (const [vn, vp] of Object.entries(VIEWPORTS)) {
  test(`HUD stays clear on ${vn} ${vp.width}x${vp.height}`, async ({ browser }) => {
    const touch = vn.startsWith("phone") || vn.startsWith("ipad");
    const { ctx, page } = await boot(browser, vp, touch);
    for (const state of STATES) {
      await setState(page, state);
      const m = await measure(page);
      const where = `${vn} / ${state}`;
      const sheetOpen = m.modal || m.items.some((i) => i.n.startsWith(".kq-sheet-box"));
      // the player's own controls (Action tray, joystick, Jump) are not "cards"
      const cards = m.centre.filter((n) => !["#kqAction", "#kqJoy", "#kqJump"].includes(n));
      if (!sheetOpen) expect(cards, `centre band: ${where}`).toEqual([]);
      expect(m.overlaps, `overlaps: ${where}`).toEqual([]);
      if (state === "exploring" && isPhone(vn))
        expect(m.cards, `cards cover %: ${where}`).toBeLessThan(25);
      if (state === "toasts") {
        const pills = await page.locator(".kq-pill:not(.is-out)").count();
        expect(pills, `one pill at a time: ${where}`).toBe(1);
      }
      if (state === "dialogue") {
        const box = m.items.find((i) => i.n.startsWith(".kq-sheet-box"));
        expect(box, "dialogue strip").toBeTruthy();
        expect(box.r[3] / m.vh, `dialogue strip height: ${where}`).toBeLessThan(
          isPhone(vn) ? 0.34 : 0.4,
        );
      }
      if (state === "wardrobe" && vn === "phone-portrait") {
        const box = m.items.find((i) => i.n.startsWith(".kq-sheet-box"));
        expect(box.r[3] / m.vh, `bottom sheet height: ${where}`).toBeLessThan(0.7);
      }
    }
    await ctx.close();
  });
}

/* ---------- PLAY-018 hotfix: a phone held upright (412 x 915) keeps the hero in view ----------
   The owner's phone: the wudu stepper used to cover ~77 % of the screen and the status card was 2.5 rows, so the
   hero's head and hips sat under the cards. Now: the stepper is a strip of at most 30 % of the screen, the status
   card is one row (the prayer times open from the chevron), the radar is a small disc or a "Home" chip, and the
   wardrobe sheet is at most 40 %. The hero's head, chest and hips must be on the 3D scene, not under a HUD card. */
const PHONE = { width: 412, height: 915 };

/** The hero's head, chest and hips (screen px, from __kq.heroScreen) must show the 3D scene, not a HUD card. */
async function heroInView(page, where) {
  const hs = await page.evaluate(() => window.__kq.heroScreen());
  expect(hs, `hero projected: ${where}`).toBeTruthy();
  for (const k of ["head", "chest", "hips"]) {
    const under = await page.evaluate((p) => {
      const e = document.elementFromPoint(p.x, p.y);
      if (!e || !e.closest("#kq") || e.tagName === "CANVAS") return "scene";
      return e.closest("[id^='kq'], [class*='kq-']")?.id || "panel";
    }, hs[k]);
    expect(under, `hero ${k} is not covered: ${where}`).toBe("scene");
  }
}

/** The sheet's and the status card's heights on a phone, in CSS px (-1 when the element is missing). */
const boxHeight = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    return el ? el.getBoundingClientRect().height : -1;
  }, sel);

/** The status card is one row; the prayer times stay shut until the chevron opens them. */
async function checkStatusRow(page) {
  await setState(page, "exploring");
  expect(await boxHeight(page, "#kqStatus"), "status card is one row").toBeLessThan(60);
  expect(await page.locator("#kqStatus .kq-prayers").isVisible(), "prayers shut").toBe(false);
  await page.locator(".kq-prayers-toggle").click();
  expect(await page.locator("#kqStatus .kq-prayers").isVisible(), "chevron opens the prayers").toBe(
    true,
  );
  await page.locator(".kq-prayers-toggle").click();
  await heroInView(page, "street");
}

/** The wudu stepper is a strip of at most ~30 % of the screen, and the hero stays in view above it. */
async function checkWuduStrip(page) {
  await page.evaluate(() => window.__kq.teleport("mosque_wudu"));
  await page.evaluate(() => window.__kq.step(300));
  await page.evaluate(() => window.__kq.interact());
  for (let i = 0; i < 3; i += 1) await page.evaluate(() => window.__kq.step(250));
  await expect(page.getByRole("dialog", { name: "Wudu steps" })).toBeVisible();
  expect(await boxHeight(page, ".kq-sheet-box"), "wudu strip height").toBeLessThan(
    PHONE.height * 0.3,
  );
  await heroInView(page, "wudu");
  await page.evaluate(
    () => window.KQ.Game.RitualUI.active && window.KQ.Game.RitualUI.active.close("probe"),
  );
}

/** Inside the flat the radar is a small "Home" chip, and the hero stays in view. */
async function checkHomeChip(page) {
  await page.evaluate(() => window.__kq.goHome({ instant: true }));
  await page.evaluate(() => window.__kq.skipHome());
  for (let i = 0; i < 3; i += 1) await page.evaluate(() => window.__kq.step(250));
  const w = await page.locator("#kqMap").evaluate((el) => el.getBoundingClientRect().width);
  expect(w, "Home chip").toBeLessThan(120);
  await heroInView(page, "home");
}

/** The wardrobe sheet is half the screen (PLAY-027: two rows of tiles that scroll; it was 40 %), with the hero above it. */
async function checkWardrobe(page) {
  await page.evaluate(() => window.__kq.goHome({ instant: true }));
  await page.evaluate(() => window.__kq.skipHome());
  await setState(page, "exploring");
  await page.evaluate(() => window.__kq.openWardrobe());
  for (let i = 0; i < 6; i += 1) await page.evaluate(() => window.__kq.step(300));
  expect(await boxHeight(page, ".kq-sheet-box"), "wardrobe sheet height").toBeLessThan(
    PHONE.height * 0.51,
  );
  await heroInView(page, "wardrobe");
}

test("phone portrait 412x915: wudu strip, status row, Home chip and wardrobe keep the hero in view", async ({
  browser,
}) => {
  const { ctx, page } = await boot(browser, PHONE, true);
  await checkStatusRow(page);
  await checkWuduStrip(page);
  await checkHomeChip(page);
  await checkWardrobe(page);
  await ctx.close();
});

/**
 * Ritual cameras indoors (PLAY-018 camera): a prayer or wudu shot in the flat's lift corridor pulls the camera in
 * against the flat's walls (they are tall colliders), so the camera never ends inside a wall and the hero's head and
 * chest are on screen. Before this, indoor colliders were off for every camera, so the shot could sit behind a wall.
 */
test("ritual camera in the flat's lift corridor: the camera stays out of walls and the hero is on screen", async ({
  browser,
}) => {
  const { ctx, page } = await boot(browser, PHONE, true);
  await page.evaluate(() => {
    window.__kq.goHome({ instant: true });
    window.__kq.skipHome();
  });
  for (let i = 0; i < 3; i += 1) await page.evaluate(() => window.__kq.step(250));
  await page.evaluate(() => {
    const G = window.KQ.Game;
    const P = G.S.player;
    G.Camera.shot(
      G.Shots.frame("front", { x: P.pos.x, y: P.pos.y, z: P.pos.z, heading: P.heading }, "qiyam"),
    );
  });
  for (let i = 0; i < 6; i += 1) await page.evaluate(() => window.__kq.step(300));
  const cam = await page.evaluate(() => {
    const G = window.KQ.Game;
    const C = G.Camera.state;
    const inside = G.S.world.colliders.filter(
      (c) => G.Collide.TALL.has(c.kind) && G.Collide.blockedAt([c], C.pos.x, C.pos.z, 0.12),
    );
    return { inside: inside.map((c) => c.kind), pos: { x: C.pos.x, z: C.pos.z } };
  });
  expect(cam.inside, "the camera is not inside a wall").toEqual([]);
  const hs = await page.evaluate(() => window.__kq.heroScreen());
  const vw = PHONE.width;
  const vh = PHONE.height;
  for (const k of ["head", "chest"]) {
    expect(hs[k].ok, "hero " + k + " in front of the camera").toBe(true);
    expect(
      hs[k].x >= 0 && hs[k].x <= vw && hs[k].y >= 0 && hs[k].y <= vh,
      "hero " + k + " on screen",
    ).toBe(true);
  }
  await heroInView(page, "lift corridor, praying");
  await ctx.close();
});
