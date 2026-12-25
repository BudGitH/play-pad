// Kampung Quest, PLAY-033 (living shops). One booted page per region:
//   - every furnished shop, cafe, tent and souq niche has its furniture inside its walls, somebody serving, and a till the
//     hero can walk up to;
//   - every room is finished: a floor underfoot, a ceiling overhead, walls on three sides, its pictures all on the sheet;
//   - a counter's round: people order, pay, watch and take their food while the cook cooks; a cafe's guests sit;
//   - the kitchens burn, smoke and steam by day (two draw calls for the whole town) and are cold at night;
//   - the hero is served: a scene at the counter with a Skip button, then the eating steps; a keepsake goes into the bag,
//     a second one costs nothing, a closed shop says when it opens;
//   - low tier: 400 draw calls or fewer inside and in front of the shops.
// Feature record: features/kampung-quest-environment/. Run:
//   PW_PORT=5862 npx playwright test tests/kampung-quest-shops.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const NOON = 720;
const NIGHT = 150;
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Open one region and start playing. Args: browser; url; errors, a list this fills. Returns: the page. */
async function boot(browser, url, errors) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, installHelpers);
  return page;
}

/**
 * Page side: `shops.near(counter id, minute, distance)` puts the hero at a counter and lets its people settle. Nothing is
 * drawn: one picture of a furnished room keeps a slow software renderer busy for seconds, and the page answers no
 * question before it is done.
 */
function installHelpers() {
  const k = window.__kq;
  const G = window.KQ.Game;
  const counter = (id) => window.KQ.Counters.get(id);
  window.shops = {
    counter,
    near(id, minute, d) {
      const c = counter(id);
      const at = G.ServicePlan.at(c, c.t.till, d);
      k.setMinute(minute, true);
      k.place(at.x, at.z, G.ServicePlan.facing(c).in, true);
      for (let i = 0; i < 40; i += 1) k.step(50, true);
      k.place(at.x, at.z, G.ServicePlan.facing(c).in, true);
      return k.state().pos;
    },
    staff: (id) => k.crowdPeople().filter((p) => p.id.startsWith("service:" + id + ":")),
    ids: (re) =>
      window.KQ.Counters.list(window.KQ.region)
        .map((c) => c.id)
        .filter((id) => new RegExp(re).test(id)),
  };
}

/**
 * Page side: what a shop's room lacks. From nine spots in every room: a floor just under the feet (starting 5 cm up, so
 * furniture does not count) and a ceiling overhead; from its middle: something on the three closed sides.
 */
function bareRooms() {
  const { KQ, THREE } = window;
  const meshes = KQ.Game.S.world.group.children.filter((m) => /^batch:shop/.test(m.name));
  meshes.forEach((m) => (m.visible = true));
  const ray = new THREE.Raycaster();
  const hit = (x, y, z, dir, far) => {
    ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(...dir));
    ray.far = far;
    return ray.intersectObjects(meshes, false).length > 0;
  };
  const rooms = KQ.Stores.list(KQ.region).filter((s) => /^(cafe|shophouse|niche)$/.test(s.type));
  const bare = [];
  rooms.forEach(({ id, rect, door }) => {
    const [w, d] = [rect.x1 - rect.x0, rect.z1 - rect.z0];
    const [mx, mz] = [rect.x0 + w / 2, rect.z0 + d / 2];
    const lacks = (what) => bare.push(id + ": " + what);
    [0.25, 0.5, 0.75].forEach((u) =>
      [0.25, 0.5, 0.75].forEach((v) => {
        const [x, z] = [rect.x0 + w * u, rect.z0 + d * v];
        if (!hit(x, 0.18, z, [0, -1, 0], 0.08)) lacks(`no floor at ${u}, ${v}`);
        if (!hit(x, 2.6, z, [0, 1, 0], 0.9)) lacks(`no ceiling at ${u}, ${v}`);
      }),
    );
    const sides = [[1, 0, 0, w], [-1, 0, 0, w], [0, 0, 1, d], [0, 0, -1, d]]; // prettier-ignore
    const open = ([x, , z]) => (door.x - mx) * x + (door.z - mz) * z > 0.4 * (x ? w : d);
    sides.forEach(([x, y, z, far]) => {
      if (!open([x, y, z]) && !hit(mx, 1.6, mz, [x, y, z], far / 2 + 0.25))
        lacks("no wall " + [x, z]);
    });
  });
  return { rooms: rooms.length, bare, sheet: KQ.WorldParts.ShopArt.fullness() };
}

/** Page side: pairs of furniture that share floor in the rooms of a region ("shop: a x b"). */
function clashes() {
  const { KQ } = window;
  const shared = (a, b, lo, hi) => Math.min(a[hi], b[hi]) - Math.max(a[lo], b[lo]);
  return KQ.Stores.list(KQ.region)
    .filter((s) => s.type === "cafe" || s.type === "shophouse")
    .flatMap((s) =>
      s.pieces.flatMap((a, i) =>
        s.pieces
          .slice(i + 1)
          .filter((b) => shared(a, b, "x0", "x1") > 0.03 && shared(a, b, "z0", "z1") > 0.03)
          .map((b) => s.id + ": " + a.kind + " x " + b.kind),
      ),
    );
}

/** Page side: what is wrong with each counter at noon (an empty list = nothing). */
function auditCounters() {
  const { KQ, shops } = window;
  const G = KQ.Game;
  const wrong = [];
  KQ.Counters.list(KQ.region).forEach((c) => {
    const rec = KQ.Stores.get(c.store || c.id);
    shops.near(c.id, 720, 1.3);
    if (!shops.staff(c.id).length && !G.CrowdService.castAt(c.id)) wrong.push(c.id + ": nobody serves"); // prettier-ignore
    const open = [0, 0.7, -0.7, 1.3, -1.3].some((u) => {
      const q = G.ServicePlan.at(c, c.t.till + u, 0.62);
      return !G.Collide.blockedAt(G.S.world.colliders, q.x, q.z, 0.27);
    });
    if (!open) wrong.push(c.id + ": the till cannot be reached");
    // a tent is one modelled stall with its counter, shelves and awning; a room is filled piece by piece
    if (!rec || rec.pieces.length < (rec.type === "tent" ? 2 : 3))
      wrong.push(c.id + ": hardly any furniture");
    else
      rec.pieces
        .filter(
          (p) =>
            p.x0 < rec.rect.x0 - 0.6 ||
            p.x1 > rec.rect.x1 + 0.6 ||
            p.z0 < rec.rect.z0 - 0.6 ||
            p.z1 > rec.rect.z1 + 0.6,
        ) // prettier-ignore
        .forEach((p) => wrong.push(c.id + ": " + p.kind + " stands outside the shop"));
  });
  return { n: KQ.Counters.list(KQ.region).length, wrong };
}

/** Page side: a whole round at a counter; the poses seen of its customers and its cook. */
function watchRound(id) {
  window.shops.near(id, 720, 3);
  const seen = { cook: new Set(), others: new Set(), sat: 0 };
  for (let i = 0; i < 26 * 8; i += 1) {
    window.__kq.step(250, true);
    window.shops.staff(id).forEach((p) => {
      if (/:cook:/.test(p.id)) seen.cook.add(p.pose);
      else if (!/:till:/.test(p.id)) seen.others.add(p.pose);
    });
  }
  return { cook: [...seen.cook], others: [...seen.others] };
}

/** Page side: the kitchens' fires, smoke and draw calls near a counter at this minute. */
function kitchen([id, minute]) {
  window.shops.near(id, minute, 2.5);
  window.__kq.step(100); // drawn: the fires and the smoke are set with the picture
  const list = window.KQ.Game.S.world.cooking();
  return { lit: list.reduce((n, m) => n + m.lit, 0), calls: list.filter((m) => m.visible).length };
}

/** Page side: the worst low-tier frame (shadows included) at these counters: looking in, and out. */
function sweep(ids) {
  const k = window.__kq;
  const G = window.KQ.Game;
  const r = G.S.renderer;
  const worst = { calls: 0, least: Infinity, where: "" };
  ids.forEach((id) => {
    window.shops.near(id, 720, 2);
    const at = k.state().pos;
    [0, Math.PI].forEach((turn) => {
      k.place(at.x, at.z, G.ServicePlan.facing(window.shops.counter(id)).in + turn);
      r.info.reset();
      r.render(G.S.scene, G.S.camera);
      const { calls } = r.info.render;
      worst.least = Math.min(worst.least, calls);
      if (calls > worst.calls) Object.assign(worst, { calls, where: id + " " + turn.toFixed(1) });
    });
  });
  return worst;
}

const purse = (page, coins) =>
  kq(
    page,
    (n) => {
      const { sim } = window.KQ.Game.S;
      sim.economy.setCoins(n);
      sim.needs.restore({ hunger: 40, energy: 70 });
    },
    coins,
  );
const coinsOf = (page) => kq(page, () => window.KQ.Game.S.sim.economy.coins);

/** Stand at a counter and press the big Action button; the sheet of what is sold must open. */
async function openSheet(page, id, prefix) {
  await kq(page, (i) => window.shops.near(i, 720, 1.1), id);
  await kq(page, () => window.__kq.step(100, true));
  const offers = await kq(page, () => window.__kq.state().targets.map((t) => t.id));
  expect(offers, "the till is offered").toContain(prefix + id.replace("stall_", ""));
  await kq(
    page,
    (t) => {
      const { Interact } = window.KQ.Game;
      Interact.activate(Interact.find().find((o) => o.id === t));
    },
    prefix + id.replace("stall_", ""),
  );
  await expect(page.locator(".kq-tile").first()).toBeVisible();
}

/** The scene of being served: the hero orders, pays, waits and takes, and both sides speak. */
async function beServed(page) {
  return kq(page, () => {
    const G = window.KQ.Game;
    const seen = { poses: [], said: [] };
    const note = (list, v) => v && !list.includes(v) && list.push(v);
    for (let i = 0; i < 400 && G.OrderFlow.busy(); i += 1) {
      window.__kq.step(50, true);
      note(seen.poses, G.S.player.forcedPose);
      window.__kq.greetings().showing.forEach((b) => note(seen.said, b.text));
    }
    return Object.assign(seen, { busy: G.OrderFlow.busy() });
  });
}

test.describe.configure({ mode: "serial", timeout: 300_000 });

/** A whole round: the customers order, pay and take; the cook does several things and serves. */
async function roundWorks(page, stall) {
  const r = await kq(page, watchRound, stall);
  ["order", "pay", "take"].forEach((pose) => expect(r.others, r.others.join()).toContain(pose));
  expect(r.cook.length, "the cook does several things: " + r.cook.join()).toBeGreaterThan(2);
  // it hands the dish over, or carries it to the neighbour who keeps the till (Ali at the prata stall)
  expect(r.cook.join(), "the dish reaches the customer").toMatch(/serve|walkplate/);
}

/** Fire and steam by day in at most two draw calls; nothing at night. */
async function kitchensWork(page, id) {
  const day = await kq(page, kitchen, [id, NOON]);
  expect(day.lit, JSON.stringify(day)).toBeGreaterThan(0);
  expect(day.calls, JSON.stringify(day)).toBeLessThanOrEqual(2);
  const night = await kq(page, kitchen, [id, NIGHT]);
  expect(night.lit, JSON.stringify(night)).toBe(0);
}

/** Buy at a stall: paid at once, the scene, then the eating steps. */
async function stallServesHero(page, stall) {
  await openSheet(page, stall, "counter_");
  await purse(page, 20);
  await page.locator(".kq-tile").first().click();
  expect(await coinsOf(page), "paid at once").toBeLessThan(20);
  expect(await kq(page, () => window.KQ.Game.OrderFlow.busy())).toBe(true);
  const r = await beServed(page);
  expect(r.busy).toBe(false);
  ["order", "pay", "peek", "take"].forEach((p) => expect(r.poses, r.poses.join()).toContain(p));
  expect(r.said.join(" | ")).toMatch(/please!.*Here you are/);
  await expect(page.getByRole("dialog", { name: "Eating steps" })).toBeVisible();
  await kq(page, () => window.KQ.Game.UI.closeSheet("test"));
  await expect.poll(() => kq(page, () => window.KQ.Game.S.player.locked)).toBe(false);
}

/** Buy a keepsake with Skip, try to buy it again, and find it in the bag. */
async function keepsakeIsKept(page, { shop, keep }) {
  const id = await kq(page, (re) => window.shops.ids(re)[0], shop);
  await openSheet(page, id, "shop_");
  await purse(page, 20);
  await page.locator(".kq-tile").first().click();
  await page.getByRole("button", { name: "Skip the wait" }).click();
  expect(await kq(page, () => window.KQ.Game.OrderFlow.busy())).toBe(false);
  const left = await coinsOf(page);
  expect(left).toBeLessThan(20);
  expect(await kq(page, () => window.KQ.Game.S.sim.keepsakes.snapshot())).toEqual([keep]);
  await kq(page, () => window.__kq.step(3000, true));
  await openSheet(page, id, "shop_");
  await page.locator(".kq-tile").first().click();
  expect(await coinsOf(page), "the second one is not sold").toBe(left);
  await kq(page, () => window.KQ.Game.UI.closeSheet("test"));
  await page.locator("#kqDock-bag").click();
  await expect(page.locator('.kq-good.is-mine[aria-label$=", keepsake"]')).toHaveCount(1); // PLAY-038: found things first
  await kq(page, () => window.KQ.Game.UI.closeSheet("test"));
}

/** At night the till of a shop, and a cooked-food stall, only say when they open. */
async function closedShopSays(page, { shop, stall }) {
  for (const re of [shop, "^" + stall + "$"]) {
    await kq(
      page,
      ([pick, minute]) => {
        const G = window.KQ.Game;
        const [id] = window.shops.ids(pick);
        window.shops.near(id, minute, 1.1);
        G.UI.clearToasts();
        document.getElementById("kqLive").textContent = "";
        if (/^stall_/.test(id)) G.Services.stall(id.replace("stall_", "counter_"));
        else G.ShopBuy.open("shop_" + id);
        window.__kq.step(300, true);
      },
      [re, NIGHT],
    );
    await expect(page.locator("#kqLive"), re).toContainText(/Closed now\. It opens at \d+:\d\d/);
    await expect(page.locator(".kq-tile")).toHaveCount(0);
  }
}

/** Pray pressed while being served: the scene ends first, then the hero is on the way to pray. */
async function prayerWaits(page, stall) {
  await openSheet(page, stall, "counter_");
  await purse(page, 20);
  await page.locator(".kq-tile").first().click();
  const during = await kq(page, () => {
    const G = window.KQ.Game;
    window.__kq.step(600, true);
    window.__kq.forcePrayer("zohor");
    G.PrayerFlow.next();
    window.__kq.step(100, true);
    return { served: G.OrderFlow.busy(), praying: Boolean(G.S.sim.prayer.state().flow) };
  });
  expect(during, "nobody prays with a plate on its way").toEqual({ served: true, praying: false });
  expect((await beServed(page)).busy).toBe(false);
  await kq(page, () => window.KQ.Game.UI.closeSheet("test")); // the eating steps
  const after = await kq(page, () => {
    const G = window.KQ.Game;
    window.__kq.step(500, true);
    return Boolean(G.S.sim.prayer.state().flow || G.PrayerFlow.state.guide || G.MapTarget.active());
  });
  expect(after, "then the prayer that waited goes on").toBe(true);
}

/** The worst low-tier frame at every third counter is inside the budget. */
async function lowTierFits(page) {
  const ids = await kq(page, () => window.shops.ids(".").filter((_, i) => i % 3 === 0));
  expect(ids.length, "counters looked at").toBeGreaterThan(5);
  const worst = await kq(page, sweep, ids);
  console.log("[PLAY-033] worst low-tier frame at a counter:", JSON.stringify(worst));
  expect(worst.least, "every frame drew a town").toBeGreaterThan(40);
  expect(worst.calls, worst.where).toBeLessThanOrEqual(400);
}

/** The tests both regions share. Args: open, a function that returns the page; what: names and counters to use. */
function living(open, what) {
  test("every counter is furnished, staffed and can be reached", async () => {
    const r = await kq(open(), auditCounters);
    expect(r.n).toBeGreaterThanOrEqual(what.counters);
    expect(r.wrong).toEqual([]);
    expect(await kq(open(), clashes), "furniture standing in furniture").toEqual([]);
  });
  test("every shop's room is finished: floor, ceiling, walls, pictures", async () => {
    const r = await kq(open(), bareRooms);
    expect(r.rooms).toBeGreaterThanOrEqual(what.rooms);
    expect(r.bare).toEqual([]);
    expect(r.sheet, "the picture sheet has room for every picture").toMatchObject({
      overflow: false,
    });
  });
  test("a round at the counter: order, pay, watch, take; the cook cooks and serves", () =>
    roundWorks(open(), what.stall));
  test("the kitchens burn and steam by day in two draw calls, and are cold at night", () =>
    kitchensWork(open(), what.fire));
  test("the hero is served at a stall, then eats", () => stallServesHero(open(), what.stall));
  test("a keepsake: bought once, skipped to the end, in the bag, never paid twice", () =>
    keepsakeIsKept(open(), what));
  test("a closed shop says when it opens", () => closedShopSays(open(), what));
  test("Pray pressed while being served waits for the plate", () =>
    prayerWaits(open(), what.stall));
  test("low tier: the shops stay inside the draw-call budget", () => lowTierFits(open()));
}

test.describe("Singapore (one shared page)", () => {
  let page;
  const errors = [];
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    page = await boot(browser, GAME, errors);
  });
  test.afterAll(() => page.close());
  living(() => page, { counters: 40, rooms: 25, stall: "stall_prata", fire: "gelam_satay", shop: "^permainan", keep: "ks_wau" }); // prettier-ignore
  test("no console errors in Singapore", () => expect(errors).toEqual([]));
});

test.describe("Makkah (one shared page)", () => {
  let page;
  const errors = [];
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    page = await boot(browser, GAME + "&region=haramain", errors);
  });
  test.afterAll(() => page.close());
  living(() => page, { counters: 25, rooms: 10, stall: "hijaz_tamees", fire: "hijaz_tamees", shop: "^attar", keep: "ks_oud" }); // prettier-ignore
  test("no console errors in Makkah", () => expect(errors).toEqual([]));
});
