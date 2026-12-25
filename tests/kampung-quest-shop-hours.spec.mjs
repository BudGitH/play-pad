// Kampung Quest, opening hours in the missions (PLAY-044, features/kampung-quest-town-life/):
//   AC-S1  a shut shop sells nothing, also not what a mission asks for, and says when to come back;
//   AC-S2  the tracker shows that time from the moment the step starts, and the step itself again once the shop is open;
//   AC-S3  walking up to the shut shop says it once, not all the time;
//   AC-S4  the mission waits: it is not put on hold and its bubble clock stands still; every "buy" step of every mission
//          can be done at some hour of the day.
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low&hero=boy";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Browser-side: the clock at `minute`, the mission in hand with its first `skip` steps done, and all the words said. */
function begin({ minute, id }) {
  const G = window.KQ.Game;
  const { missions } = G.S.sim;
  window.__says = [];
  const { toast } = G.UI;
  if (!G.UI.real) {
    G.UI.real = toast;
    G.UI.toast = (text, ...rest) => (window.__says.push(text), toast(text, ...rest));
  }
  window.__kq.setMinute(minute);
  if (missions.active()) missions.cancel?.();
  window.__kq.allMissions(true);
  G.MissionFlow.accept(window.KQ.Sim.MISSIONS.find((m) => m.id === id));
  const first = missions.progress();
  if (first.type === "goto") G.MissionFlow.notify({ type: "goto", target: first.target });
  if (first.type === "talk") G.MissionFlow.notify({ type: "talk", target: first.target });
  window.__kq.step(400, true);
  return missions.progress();
}

/** Browser-side: what the tracker says now, and everything said since. */
const words = () => ({
  chip: document.querySelector("#kqMission")?.textContent || "",
  says: window.__says.splice(0),
});

test.describe.configure({ mode: "serial" });
let page;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(BASE);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await kq(page, () => {
    window.__kq.start(true);
    window.__kq.step(300, true);
  });
});
test.afterAll(() => page.close());

test("a shut mini-mart: come back at 8:00, nothing is sold, the mission waits, and at eight it goes on", async () => {
  const p = await kq(page, begin, { minute: 7 * 60 + 5, id: "groceries_for_atuk" });
  expect(p.type, "the step in hand is to buy").toBe("buy");
  const w = await kq(page, words);
  expect(w.chip).toContain("Come back at 8:00");
  expect(w.says.join(" ")).toMatch(/8:00/);
  const near = await kq(page, () => {
    window.__kq.teleport("minimart");
    for (let i = 0; i < 60; i += 1) window.__kq.step(250, true);
    return window.__says.splice(0).filter((t) => /Come back at 8:00! There is a lot to do/.test(t))
      .length;
  });
  expect(near, "said once at the shutters").toBe(1);
  const tried = await kq(page, () => {
    window.KQ.Game.Services.minimart();
    return { open: window.KQ.Game.UI.modalOpen(), says: window.__says.splice(0) };
  });
  expect(tried.open).toBe(false);
  expect(tried.says).toEqual(["Closed now. Come back at 8:00, your mission waits!"]);
  const held = await kq(page, () => {
    // a quarter of an hour of play before the shutters, by the game's own steps
    for (let i = 0; i < 900; i += 1) window.KQ.Game.MissionSteps.update(1);
    return window.KQ.Game.S.sim.missions.active()?.id;
  });
  expect(held, "not put on the shelf").toBe("groceries_for_atuk");
  const open = await kq(page, () => {
    window.__kq.setMinute(8 * 60 + 1);
    window.__kq.step(600, true);
    window.KQ.Game.Services.minimart();
    return window.KQ.Game.UI.modalOpen();
  });
  expect(open).toBe(true);
  await expect(page.locator(".kq-tile", { hasText: /groceries/i }).first()).toContainText("For");
  await page.keyboard.press("Escape");
  expect((await kq(page, words)).chip).not.toContain("Come back");
});

test("at night the word at the shutters says tomorrow, and sends the hero to bed, where the night goes by", async () => {
  await kq(page, function () {
    window.__kq.teleport("block_c"); // the last test ended in front of the shop
    window.__kq.setMinute(23 * 60 + 55); // going back from here: Isyak counts as prayed (while it is owed, it comes first)
  });
  const p = await kq(page, begin, { minute: 23 * 60, id: "groceries_for_atuk" });
  expect(p.type).toBe("buy");
  const r = await kq(page, () => {
    window.__kq.teleport("minimart");
    window.__says.splice(0);
    for (let i = 0; i < 12; i += 1) window.__kq.step(250, true);
    const G = window.KQ.Game;
    return { says: window.__says.splice(0), sleeps: G.HomeSleep.sleepMinutes(23 * 60) };
  });
  expect(r.says.join(" ")).toMatch(/Come back tomorrow at 8:00! Sleep at home/);
  expect(r.sleeps, "minutes of the game a night's sleep takes").toBeGreaterThan(300);
});

test("a stall at night does not sell to a mission either", async () => {
  const r = await kq(page, () => {
    const G = window.KQ.Game;
    window.__kq.setMinute(23 * 60);
    G.Services.stall("stall_prata");
    return { open: G.UI.modalOpen(), says: window.__says.splice(0) };
  });
  expect(r.open).toBe(false);
  expect(r.says.join(" ")).toMatch(/6:30/);
});

test("everything a mission asks for can be bought at some hour of the day", async () => {
  const never = await kq(page, () => {
    const { Sim, Game: G } = window.KQ;
    const all = Sim.MISSIONS.concat(Sim.MISSIONS_FLEX || []);
    const out = [];
    const steps = (s) => (s.steps ? s.steps.flatMap(steps) : [s]);
    all.forEach((m) =>
      m.steps.flatMap(steps).forEach((s) => {
        if (s.type !== "buy") return;
        let open = 0;
        for (let h = 0; h < 24; h += 1) open += G.ShopHours.opensAt(s.target, h * 60) ? 0 : 1;
        if (open < 10) out.push(m.id + ": " + s.target);
      }),
    );
    return out;
  });
  expect(never).toEqual([]);
});
