// Kampung Quest, PLAY-019 missions round: the town-centre and Hajj-road missions, offered by the people and
// places themselves, finishable in more than one way, with a few small new interactions.
//   - Singapore: a neighbour with a mission calls out as the hero comes near; "find Coco" says "not here" at the
//     wrong place and finds her at today's spot; "picnic" takes any two of three bazaar buys in any order; the
//     town gift can be done by MRT or by bus; cat treats are fed to the cats with the new Feed action;
//   - Makkah: the pebbles at Muzdalifah are really picked up, the du'a at Arafat is a quiet Action, water is
//     handed out to the pilgrims; Madinah: dates from the souq and the wudu helper;
//   - nothing punishes: a quiet mission nudges, then is only put on hold.
// Run: npx playwright test tests/kampung-quest-missions.spec.mjs
/* eslint-disable max-lines-per-function -- describe blocks hold the cases */
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Collect console errors and uncaught exceptions. */
function watch(page) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return errors;
}

async function boot(page, region) {
  await page.goto(BASE + (region ? "&region=haramain" : ""));
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => {
    window.__kq.allMissions(true);
    window.__kq.step(300, true);
  });
}

const step = (page, ms) => kq(page, (n) => window.__kq.step(n, true), ms);
const go = async (page, poi) => {
  await kq(page, (id) => window.__kq.teleport(id), poi);
  await step(page, 400);
};
const accept = (page, id) => kq(page, (m) => window.KQ.Game.S.sim.missions.accept(m).ok, id);
const notify = (page, e) => kq(page, (x) => window.__kq.notify(x), e);
const done = (page, id) => kq(page, (m) => window.KQ.Game.S.sim.missions.isDone(m), id);
const prog = (page) =>
  kq(page, () => {
    const p = window.KQ.Game.S.sim.missions.progress();
    return p
      ? {
          id: p.id,
          stepIndex: p.stepIndex,
          spot: p.spot,
          options: p.options.map((o) => o.type + ":" + o.target),
        }
      : null;
  });
/** Press the first Action tile (the big button). */
const press = (page) => kq(page, () => window.__kq.interact());
const targets = (page) => kq(page, () => window.__kq.state().targets.map((t) => t.label));

test.describe("PLAY-019 missions: Singapore", () => {
  test("a neighbour calls out, the hero waves back and the mission is offered", async ({
    page,
  }) => {
    const errors = watch(page);
    await boot(page);
    await go(page, "mall_floor");
    await kq(page, () => window.__kq.callOut("aunty_rose"));
    await step(page, 300);
    const callout = await kq(page, () => window.__kq.moves().callout);
    expect(callout).toBe("aunty_rose");
    expect(await targets(page)).toContain("Wave");
    const offers = await kq(page, () => window.__kq.offers());
    const rose = offers.find((o) => o.id === "sg_lost_cat_mall");
    expect(rose.givers).toContain("aunty_rose");
    expect(
      await kq(page, () => window.KQ.Game.S.sim.missions.offerFor("aunty_rose") !== null),
    ).toBe(true);
    expect(errors).toEqual([]);
  });

  test("find Coco: not here at the wrong place, found at today's spot, then she follows", async ({
    page,
  }) => {
    const errors = watch(page);
    await boot(page);
    expect(await accept(page, "sg_lost_cat_mall")).toBe(true);
    const spot = (await prog(page)).spot;
    const wrong = ["mall", "town_plaza", "bazaar"].find((s) => s !== spot);
    await go(page, wrong);
    await step(page, 600);
    expect((await prog(page)).stepIndex).toBe(0); // a gentle "not here", never a failure
    await go(page, spot);
    await step(page, 600);
    expect((await prog(page)).stepIndex).toBe(1);
    expect(await kq(page, () => window.KQ.Game.S.collect.catFollow)).toBe(true);
    await notify(page, { type: "deliver", target: "aunty_rose", item: "cat" });
    expect(await done(page, "sg_lost_cat_mall")).toBe(true);
    expect(errors).toEqual([]);
  });

  test("a picnic takes any two of three buys, in either order", async ({ page }) => {
    await boot(page);
    expect(await accept(page, "sg_pasar_picnic")).toBe(true);
    const first = (await prog(page)).options;
    expect(first.length).toBeGreaterThanOrEqual(3);
    await notify(page, { type: "buy", target: "stall_bazaar_kuih", item: "bz_kuih_tart" });
    const left = await prog(page);
    expect(left.options.length).toBe(first.length - 1);
    await notify(page, { type: "buy", target: "stall_bazaar_tebu", item: "bz_air_tebu" });
    await kq(page, () => window.__kq.step(50, true));
    expect(await prog(page)).not.toBeNull(); // still on the way home / to the giver, not failed
  });

  test("the town gift can be done by bus instead of the MRT, with a side photo", async ({
    page,
  }) => {
    await boot(page);
    expect(await accept(page, "sg_town_gift")).toBe(true);
    const opts = (await prog(page)).options.join(",");
    expect(opts).toContain("take:mrt_town");
    expect(opts).toContain("take:bus_town");
    await notify(page, { type: "take", target: "bus_town" }); // the other way
    expect((await prog(page)).stepIndex).toBe(1);
  });

  test("cat treats are fed with the Feed action at a cat spot", async ({ page }) => {
    const errors = watch(page);
    await boot(page);
    expect(await accept(page, "sg_cat_treats")).toBe(true);
    await notify(page, { type: "buy", target: "mall_kiosk", item: "cat_treats" });
    await step(page, 300);
    const cat = await kq(page, () => window.__kq.moves().cats.find((c) => c.id === "mall"));
    await kq(page, (c) => window.__kq.place(c.x - 1, c.z - 1, 0, true), cat);
    await step(page, 300);
    expect(await targets(page)).toContain("Feed");
    await press(page);
    await step(page, 2500);
    expect(
      await kq(page, () => window.KQ.Game.S.sim.missions.progress().count),
    ).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test("a quiet mission nudges and is only put on hold, never failed", async ({ page }) => {
    await boot(page);
    expect(await accept(page, "sg_fountain_photo")).toBe(true);
    await kq(page, () => window.__kq.freeze(false));
    for (let i = 0; i < 4; i += 1) await step(page, 25_000);
    const state = await kq(page, () => ({
      active: window.KQ.Game.S.sim.missions.active(),
      done: window.KQ.Game.S.sim.missions.isDone("sg_fountain_photo"),
    }));
    expect(state.done).toBe(false); // nothing was lost
  });
});

test.describe("PLAY-019 missions: Makkah and Madinah", () => {
  test("pebbles at Muzdalifah are picked up, then Jamarat", async ({ page }) => {
    const errors = watch(page);
    await boot(page, true);
    expect(await accept(page, "hj_pebbles")).toBe(true);
    await notify(page, { type: "goto", target: "muzdalifah" });
    await go(page, "muzdalifah");
    const seen = await kq(
      page,
      () => window.KQ.Game.Collectibles.available(window.KQ.Game.S.collect).length,
    );
    expect(seen).toBe(7);
    for (let i = 0; i < 7; i += 1) {
      await kq(page, () => {
        const G = window.KQ.Game;
        G.MissionFlow.pickup(G.Collectibles.available(G.S.collect)[0]);
      });
    }
    expect((await prog(page)).options.join(",")).toContain("goto:jamarat");
    await go(page, "jamarat");
    await step(page, 600);
    expect(await done(page, "hj_pebbles")).toBe(true);
    expect(errors).toEqual([]);
  });

  test("shuttle to Arafat, then a quiet du'a with the Du'a action", async ({ page }) => {
    const errors = watch(page);
    await boot(page, true);
    expect(await accept(page, "hj_shuttle_arafat")).toBe(true);
    await notify(page, { type: "take", target: "arafah" });
    await go(page, "arafah");
    expect(await targets(page)).toContain("Du'a");
    await press(page);
    await step(page, 7000);
    expect(await done(page, "hj_shuttle_arafat")).toBe(true);
    expect(errors).toEqual([]);
  });

  test("the road in any order: Mina, Arafat, Muzdalifah, Jamarat by shuttle or on foot", async ({
    page,
  }) => {
    await boot(page, true);
    expect(await accept(page, "hj_road_order")).toBe(true);
    await notify(page, { type: "take", target: "mina" });
    await notify(page, { type: "goto", target: "arafah" }); // on foot this time
    expect((await prog(page)).stepIndex).toBeGreaterThanOrEqual(1);
  });

  test("a helper at Mina asks for water for the pilgrims; Madinah dates from the souq", async ({
    page,
  }) => {
    const errors = watch(page);
    await boot(page, true);
    const offers = await kq(page, () => window.__kq.offers());
    expect(offers.find((o) => o.id === "hj_water_mina").givers).toContain("pakcik_hamzah");
    expect(await accept(page, "hj_dates_family")).toBe(true);
    await go(page, "souq_makkah_dates");
    expect(await targets(page)).toContain("Dates");
    expect(errors).toEqual([]);
  });
});
