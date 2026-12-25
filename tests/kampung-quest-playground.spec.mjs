// Kampung Quest, PLAY-033 (playgrounds you can use), in Singapore as Dani and as the girl, in Makkah as the boy:
//   - every piece of equipment offers its button, takes the hero on, moves, answers a push and lets the hero off on free
//     ground; the slide goes up and comes down, the dome is climbed;
//   - children of the crowd play too, and never on the seat the hero has;
//   - low tier: 400 draw calls or fewer while riding.
// Feature record: features/kampung-quest-environment/. Run:
//   PW_PORT=5863 npx playwright test tests/kampung-quest-playground.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Open the game and start playing at ten in the morning. Args: page; query; errors, a list this fills. */
async function boot(page, query, errors) {
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(GAME + query);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.setMinute(600));
}

/** Page side: walk up to a piece of equipment, press its button, and ride it for a while. */
function tryRide(id) {
  const k = window.__kq;
  const G = window.KQ.Game;
  const { world, player } = G.S;
  const it = world.interactables.find((i) => i.id === id);
  k.place(it.pos.x, it.pos.z, 0, true);
  const button = G.Interact.find().find((t) => t.id === id);
  const out = { id, offered: Boolean(button), top: 0, angles: [], buttons: [], calls: 0 };
  if (!button) return out;
  G.Interact.activate(button);
  const look = () => {
    const d = G.PlayRide.debug();
    out.top = Math.max(out.top, player.pos.y);
    if (d.phase === "on") out.angles.push(d.angle);
    return d;
  };
  for (let i = 0; i < 200 && !G.PlayRide.riding() && G.PlayRide.busy(); i += 1) {
    k.step(100, true);
    look();
  }
  if (!G.PlayRide.riding()) return Object.assign(out, rest());
  out.buttons = G.Interact.find().map((t) => t.label);
  const before = look().lively;
  for (let i = 0; i < 3; i += 1) G.Interact.activate(G.Interact.find()[0]);
  for (let i = 0; i < 30; i += 1) {
    k.step(100, true);
    look();
  }
  out.livelier = G.PlayRide.debug().lively > before;
  k.step(33);
  out.calls = k.stats().calls;
  G.Interact.activate(G.Interact.find()[1]);
  for (let i = 0; i < 40 && G.PlayRide.busy(); i += 1) k.step(100, true);
  return Object.assign(out, rest());

  /** Where the ride leaves the hero. */
  function rest() {
    const { x, y, z } = player.pos;
    const inside = Boolean(G.Collide.blockedAt(world.colliders, x, z, 0.28));
    return { end: { busy: G.PlayRide.busy(), locked: player.locked, inside, y: +y.toFixed(2) } };
  }
}

/** Page side: children of the crowd on the equipment now, and whether one shares the hero's seat. */
function kidsPlaying() {
  const k = window.__kq;
  const G = window.KQ.Game;
  const at = G.S.world.interactables.find((i) => i.id === "play_slide").pos;
  k.setMinute(1050); // half past five, when the children are out
  k.place(at.x + 5, at.z + 5, 0, true);
  let most = 0;
  let shared = false;
  for (let i = 0; i < 120; i += 1) {
    k.step(250, true);
    const kids = [...G.S.crowd.members].filter((m) => m.slot && m.slot.ride && !m.leaving);
    most = Math.max(most, kids.length);
    const { x, z } = G.S.player.pos;
    shared = shared || kids.some((m) => Math.hypot(m.x - x, m.z - z) < 0.3);
  }
  return { most, shared };
}

const SEATS = { play_swing: "Higher", play_seesaw: "Bounce", play_wheel: "Faster", play_duck: "Bounce", play_boat: "Bounce" }; // prettier-ignore

/** One ride went as it should. */
function rideIsFine(r) {
  const say = JSON.stringify(r);
  expect(r.offered, r.id + " has its button: " + say).toBe(true);
  expect(r.end, say).toMatchObject({ busy: false, locked: false, inside: false });
  if (!SEATS[r.id]) return expect(r.top, r.id + " goes up: " + say).toBeGreaterThan(1);
  expect(r.buttons).toEqual([SEATS[r.id], "Get off"]);
  const swing = Math.max(...r.angles) - Math.min(...r.angles);
  expect(swing, r.id + " moves: " + say).toBeGreaterThan(0.1);
  expect(r.livelier, r.id + " answers a push").toBe(true);
  return expect(r.calls, r.id + " draw calls").toBeLessThanOrEqual(400);
}

const GARDEN = ["play_slide", "play_swing", "play_wheel", "play_duck", "play_boat"]; // in the Hijaz quarter
const KAMPUNG = GARDEN.concat("play_seesaw", "play_dome");
const RUNS = [
  { name: "Singapore, Dani", query: "&hero=dani", rides: KAMPUNG },
  { name: "Singapore, the girl", query: "&hero=girl", rides: KAMPUNG },
  { name: "Makkah, the boy", query: "&hero=boy&region=haramain", rides: GARDEN },
];

RUNS.forEach(({ name, query, rides }) =>
  test(name + ": every piece of equipment can be used", async ({ page }) => {
    test.setTimeout(240_000);
    const errors = [];
    await boot(page, query, errors);
    const ids = await kq(page, () =>
      window.KQ.Game.S.world.interactables
        .filter((i) => /^play_/.test(i.id) && i.pos.x < 480) // Pasir Ris has its own spec
        .map((i) => i.id),
    );
    expect([...new Set(ids)].sort()).toEqual([...rides].sort());
    for (const id of ids) rideIsFine(await kq(page, tryRide, id));
    const kids = await kq(page, kidsPlaying);
    expect(kids.most, "children play here too").toBeGreaterThan(0);
    expect(kids.shared, "no child sits where the hero stands").toBe(false);
    expect(errors).toEqual([]);
  }),
);
