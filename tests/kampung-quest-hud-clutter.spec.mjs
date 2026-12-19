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
