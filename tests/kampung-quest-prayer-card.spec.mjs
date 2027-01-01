// Kampung Quest: the wudu / prayer step card on a phone. The words of the current step are read without scrolling,
// there is no empty band above the title, and nothing in the top bar lies on anything else.
//
// Run: npx playwright test tests/kampung-quest-prayer-card.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** [width, height, smallest height of the words area]. The sideways sizes have a side panel. */
const SIZES = [
  [412, 840, 110],
  [360, 640, 90],
  [430, 932, 110],
  [840, 412, 110],
  [740, 360, 110],
];

async function open(page) {
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 90_000 }).toBe(true);
  await page.locator("#kq button.primary").first().click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 30_000 }).toBe(true);
  await kq(page, () => window.__kq.setMinute(16 * 60 + 58, true));
}

/** Open wudu at a tap, or the prayer itself with wudu already taken. */
async function begin(page, mode) {
  await kq(
    page,
    (kind) => {
      const G = window.KQ.Game;
      if (G.RitualUI.active) G.RitualUI.active.close("probe");
      const prayer = G.S.sim.prayer;
      if (kind === "wudu") {
        const tap = G.Water.points().find((t) => t.id === "wudu_tap_4");
        window.__kq.place(tap.x, tap.z + 0.2, tap.heading);
      } else {
        window.__kq.place(-43, -33, -1.57);
        prayer.startFlow("asar");
        for (let next = prayer.nextWuduStep(); next; next = prayer.nextWuduStep())
          prayer.wuduStep(next.id);
      }
      G.PrayerFlow.next();
      window.__kq.step(300);
    },
    mode,
  );
  await expect(page.locator(".kq-stepper .kq-word").first()).toBeVisible();
  await page.evaluate(() => new Promise((done) => setTimeout(done, 500))); // the sheet has slid in
}

/** What is measured on the open card, in CSS px. */
function measure(page) {
  return kq(page, () => {
    const one = (sel) => document.querySelector(sel).getBoundingClientRect();
    const box = one(".kq-sheet-box");
    const body = one(".kq-stepper-body");
    const parts = [".kq-word.is-now .kq-w-ar", ".kq-word.is-now .kq-w-tr"].map(one);
    const buttons = [...document.querySelectorAll(".kq-stepper button")]
      .filter((b) => !b.closest(".kq-stepper-body"))
      .map((b) => b.getBoundingClientRect());
    return {
      words: body.height,
      readable: parts.every((r) => r.top >= body.top - 0.5 && r.bottom <= body.bottom + 0.5),
      band: one(".kq-sheet-title").top - box.top,
      share: box.height / window.innerHeight,
      side: Boolean(document.querySelector(".kq-sheet-side")),
      cut: buttons.filter(
        (r) => r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5,
      ).length,
      small: buttons.filter((r) => r.width < 47.5 || r.height < 47.5).length,
    };
  });
}

/** Pairs of top-bar pieces that cover each other, and whether the "Praying ..." note is cut. */
function topBar(page) {
  return kq(page, () => {
    const seen = [
      ".kq-clock",
      ".kq-nextp",
      "#kqCoins",
      ".kq-prayers-toggle",
      ".kq-need.kq-food",
      ".kq-need.kq-energy",
      ".kq-pray-go",
    ]
      .map((sel) => {
        const el = document.querySelector("#kqStatus " + sel);
        const r = el && el.getBoundingClientRect();
        return r && r.width ? { sel, r } : null;
      })
      .filter(Boolean);
    const card = document.getElementById("kqStatus").getBoundingClientRect();
    const covered = [];
    seen.forEach((a, i) => {
      if (a.r.right > card.right + 0.5 || a.r.left < card.left - 0.5) covered.push(a.sel + " out");
      seen.slice(i + 1).forEach((b) => {
        const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (x > 0.5 && y > 0.5) covered.push(a.sel + " on " + b.sel);
      });
    });
    const note = document.querySelector(".kq-nextp");
    return { covered, noteCut: note.scrollWidth > note.clientWidth };
  });
}

test("the step card and the top bar on phones", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 412, height: 840 });
  await open(page);
  for (const mode of ["wudu", "pray"]) {
    await begin(page, mode);
    for (const [width, height, least] of SIZES) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((done) => setTimeout(done, 500)));
      const where = `${mode} ${width}x${height}`;
      const m = await measure(page);
      expect(m.words, `words area ${where}`).toBeGreaterThanOrEqual(least);
      expect(m.readable, `Arabic and transliteration in view ${where}`).toBe(true);
      expect(m.cut, `buttons cut off ${where}`).toBe(0);
      expect(m.small, `buttons under 48 px ${where}`).toBe(0);
      if (m.side) continue;
      expect(m.band, `room above the title ${where}`).toBeLessThan(24);
      expect(m.share, `sheet share ${where}`).toBeLessThanOrEqual(0.5);
      expect(await topBar(page), `top bar ${where}`).toEqual({ covered: [], noteCut: false });
    }
    await page.setViewportSize({ width: 412, height: 840 });
  }
});

/** The instruction lines that are cut, and whether the current word lies wholly above the buttons. */
function instruction(page) {
  return kq(page, () => {
    const body = document.querySelector(".kq-stepper-body").getBoundingClientRect();
    const foot = document.querySelector(".kq-stepper-foot-host").getBoundingClientRect();
    const word = document.querySelector(".kq-stepper .kq-word.is-now");
    const box = word && word.getBoundingClientRect();
    const first = document.querySelector(".kq-step-how");
    return {
      title: document.querySelector(".kq-step-title").textContent,
      cut: [...document.querySelectorAll(".kq-step-how")]
        .filter((p) => p.scrollWidth > p.clientWidth + 1 || p.scrollHeight > p.clientHeight + 1)
        .map((p) => p.textContent),
      lead: !first || first.getBoundingClientRect().bottom <= body.bottom + 0.5,
      word:
        !box || (box.top >= body.top - 0.5 && box.bottom <= Math.min(body.bottom, foot.top) + 0.5),
    };
  });
}

/** Do the current step and wait for the card of the next one; false when the task is over. */
async function advance(page) {
  const more = await kq(page, () => {
    window.KQ.Game.PrayerFlow.pickTile(0);
    window.__kq.step(300);
    return Boolean(window.KQ.Game.RitualUI.active && document.querySelector(".kq-stepper"));
  });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done())));
  return more;
}

/** Check the card of every step of the open task; returns how many taps were checked. */
async function walkTask(page, dialog, label) {
  let steps = 0;
  do {
    if (!(await page.getByRole("dialog", { name: dialog }).count())) break;
    const seen = await instruction(page);
    const where = `${label} step ${steps + 1} "${seen.title}"`;
    expect(seen.cut, `instruction cut ${where}`).toEqual([]);
    expect(seen.lead, `instruction above the buttons ${where}`).toBe(true);
    expect(seen.word, `current word above the buttons ${where}`).toBe(true);
    steps += 1;
  } while (steps < 60 && (await advance(page)));
  return steps;
}

// one page per size: a prayer that has been prayed cannot be begun again
for (const [width, height] of [
  [412, 840],
  [360, 740],
]) {
  test(`every step shows its instruction whole at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height });
    await open(page);
    for (const [mode, dialog] of [
      ["wudu", "Wudu steps"],
      ["pray", "Prayer steps"],
    ]) {
      await begin(page, mode);
      const steps = await walkTask(page, dialog, `${mode} ${width}x${height}`);
      expect(steps, `${mode} steps walked`).toBeGreaterThan(8);
    }
  });
}

/** The buttons under a rite's card that are cut off, under 48 px, or covered by another one. */
function riteButtons(page) {
  return kq(page, () => {
    const box = document.querySelector(".kq-sheet-box").getBoundingClientRect();
    return [...document.querySelectorAll(".kq-step-foot button")]
      .filter((b) => {
        const r = b.getBoundingClientRect();
        const inside = r.left >= box.left && r.right <= box.right + 0.5 && r.bottom <= innerHeight;
        const ends = [r.left + 6, (r.left + r.right) / 2, r.right - 6];
        const free = ends.every((x) =>
          b.contains(document.elementFromPoint(x, (r.top + r.bottom) / 2)),
        );
        return !inside || !free || r.width < 47.5 || r.height < 47.5;
      })
      .map((b) => b.textContent);
  });
}

for (const [width, height] of [
  [360, 640],
  [412, 840],
  [750, 342],
]) {
  test(`umrah at ${width}x${height}: no button of the card covers another or is cut off`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height });
    await page.goto(GAME + "&region=haramain");
    await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 90_000 }).toBe(true);
    await page.locator("#kq button.primary").first().click();
    await kq(page, () => {
      window.__kq.place(0, -95, 0);
      window.__kq.openRite("umrah");
    });
    await page.evaluate(() => new Promise((done) => setTimeout(done, 500))); // the sheet has slid in
    for (let i = 0; i < 4; i += 1) {
      const step = await page.locator(".kq-stepper .kq-sheet-title").textContent();
      expect(await riteButtons(page), step).toEqual([]);
      if (i < 3) await page.locator(".kq-step-next").click();
    }
    await expect(page.locator(".kq-step-sub > button"), "the tawaf has four").toHaveCount(4);
  });
}
