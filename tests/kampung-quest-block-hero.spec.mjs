// Kampung Quest, Pudina the block hero (AC-H1..H6, features/kampung-quest-new-rides/requirements.md): he can be picked at
// the start and in the wardrobe, has no clothes to choose, is saved, and moves as a hard toy: every piece keeps its
// shape and its joint, no piece goes into another, his soles stay on the ground, and his hooks reach the bars of every
// vehicle. The measuring is tests/kq-block-probe.mjs (it does not use the shapes the game itself steers by).
// Pure rules: tests/kampung-quest/hero-gender.test.mjs. Seats and beds: tests/kampung-quest-seating.spec.mjs.
// Run: npx playwright test tests/kampung-quest-block-hero.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { installBlockProbe } from "./kq-block-probe.mjs";

const URL = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
/** Deepest one solid piece may be in another (mm): the lap against the body of a toy that sits. */
const CLIP = 14;
/** How far his soles may be off the ground when they carry him (m). */
const SOLE = 0.004;
/** How far the middle of a hook may be from the bar it holds (m): the bar then still lies in the hook, 9 cm across. */
const HOLD = 0.042;
/** Poses in which something else than his feet or shins carries him. */
const CARRIED =
  /^(run|jump|lie|drive|pedal|ride\w*|sit|sit_doa|sittalk|sitphone|eat|sew|swing|seesaw|spin_sit|slide|climb|spring)$/;

const kq = (page, fn, arg) => page.evaluate(fn, arg);
const card = (page, g) => page.locator(`#kqHeroPick .kq-hero-card[data-hero="${g}"]`);

/** Collect console errors and uncaught exceptions. */
function watch(page) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return errors;
}

async function load(page, url = URL) {
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
}

async function start(page) {
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.step(200));
}

const hero = (page) =>
  kq(page, () => {
    const P = window.KQ.Game.S.player;
    return { gender: P.gender, block: window.KQ.Figures.isBlock(P.rig) };
  });

test.describe.configure({ timeout: 240_000 });

for (const [name, view] of Object.entries({
  "phone landscape": { width: 844, height: 390 },
  "phone portrait": { width: 390, height: 844 },
  desktop: { width: 1280, height: 720 },
})) {
  test(`${name}: his card is on the picker, and Start plays him`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize(view);
    await load(page);
    await card(page, "block").scrollIntoViewIfNeeded();
    await expect(card(page, "block")).toHaveText("Pudina");
    await card(page, "block").click();
    await expect(card(page, "block")).toHaveAttribute("aria-checked", "true");
    const [box, go] = [
      await card(page, "block").boundingBox(),
      await page.locator("#kqStart").boundingBox(),
    ];
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(go.y + go.height, "Start is on the screen").toBeLessThanOrEqual(view.height);
    await start(page);
    expect(await hero(page)).toEqual({ gender: "block", block: true });
    expect(errors).toEqual([]);
  });
}

test("the wardrobe offers him, and for him nothing but the hero cards; he survives a reload", async ({
  page,
}) => {
  const errors = watch(page);
  await load(page, URL + "&hero=girl");
  await start(page);
  await kq(page, () => window.__kq.openWardrobe());
  await page.locator('.kq-wd-tab[data-tab="character"]').click();
  await page.locator('.kq-wd-gender[data-hero="block"]').click();
  expect((await hero(page)).block, "tried on at once").toBe(true);
  await expect(page.locator(".kq-wd-tab:visible")).toHaveCount(1);
  await expect(page.locator(".kq-wd-looks")).toBeHidden();
  await expect(page.locator(".kq-wd-gender")).toHaveCount(4);
  await page.locator('.kq-wd-gender[data-hero="girl"]').click();
  expect((await hero(page)).block, "and off again").toBe(false);
  expect(await page.locator(".kq-wd-tab:visible").count()).toBeGreaterThan(3);
  await page.locator('.kq-wd-gender[data-hero="block"]').click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await kq(page, () => window.KQ.Game.Loop.save());
  await load(page);
  await start(page);
  expect(await hero(page)).toEqual({ gender: "block", block: true });
  await kq(page, () => window.__kq.openWardrobe());
  await page.locator('.kq-wd-gender[data-hero="dani"]').click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(await hero(page)).toEqual({ gender: "dani", block: false });
  expect(errors).toEqual([]);
});

test("hard body: in every pose no piece enters another, keeps its shape and joint, and his soles stand", async ({
  page,
}) => {
  await load(page);
  await kq(page, installBlockProbe);
  const bad = await kq(page, (o) => window.__bp.sweep(o), {
    clip: CLIP,
    sole: SOLE,
    carried: CARRIED.source,
  });
  expect(bad).toEqual([]);
});

test("fades between poses are clean too: walk, stop, wave, pray, sit", async ({ page }) => {
  await load(page);
  await kq(page, installBlockProbe);
  const bad = await kq(
    page,
    (CLIP) => {
      const F = window.KQ.Figures;
      const { rig } = window.__bp.build();
      const run = "idle walk run idle wave takbir qiyam ruku itidal sujud julus idle sit".split(
        " ",
      );
      const out = [];
      run.forEach(function (name) {
        for (let i = 0; i < 8; i += 1) {
          F.pose(rig, name, i / 16, 0.35); // as the animator fades: a share of the way each frame
          window.__bp
            .clips(rig)
            .forEach(
              (c) => c.mm > CLIP + 4 && out.push(`into ${name} ${i}: ${c.pair} ${c.mm.toFixed(1)}`),
            );
        }
      });
      return out;
    },
    CLIP,
  );
  expect(bad).toEqual([]);
});

test("he rides everything: both hooks round the bars, soles by the pedals", async ({ page }) => {
  const errors = watch(page);
  await load(page, URL + "&enter=0&hero=block");
  await start(page);
  const rides = await kq(page, () => {
    const G = window.KQ.Game;
    const out = {};
    const seen = {};
    G.Vehicles.debug().list.forEach(function ({ id, kind }) {
      const v = G.Vehicles.byId(id);
      const name = kind + ":" + v.mesh.style;
      if (seen[name]) return;
      seen[name] = true;
      const { x, z, heading } = v.sim;
      window.__kq.place(x + Math.cos(heading) * 1.6, z - Math.sin(heading) * 1.6, heading, true);
      G.Vehicles.press("vehicle:" + id);
      for (let i = 0; i < 50; i += 1) G.Loop.frame(1 / 30, true);
      const fit = kind === "bike" ? G.RideFit.debug() : G.DriveFit.debug();
      const gaps = kind === "bike" ? fit : [fit.L, fit.R];
      out[name] = Math.max(...gaps.map(Math.abs));
      G.Vehicles.returnAll();
    });
    return out;
  });
  expect(Object.keys(rides).sort()).toEqual(
    expect.arrayContaining([
      ...["bike:bike", "bike:mobot", "car:buzz", "car:mpv", "car:sedan"],
      ...["bus:bus", "lorry:lorry", "moto:moto"],
    ]),
  );
  for (const [name, gap] of Object.entries(rides)) expect(gap, name).toBeLessThan(HOLD);
  expect(errors).toEqual([]);
});
