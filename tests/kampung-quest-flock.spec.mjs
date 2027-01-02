// Kampung Quest, the roosters and geese that chase the hero to the prayer of the moment (PLAY-049,
// features/kampung-quest-flock/requirements.md, AC-F1 to F15). The rules of when and where are tested without a browser in
// tests/kampung-quest/flock{,-move}.test.mjs; here the real game runs, with its walls, mosques, lift, heroes and sounds.
// Run: npx playwright test tests/kampung-quest-flock.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low&enter=0";
/** Places where a hero walks to a mosque: inside its ground, outside before the gate, and the way in. */
const MOSQUES = {
  mosque: { in: [-17, -31], out: [-3, -31], h: -Math.PI / 2 },
  gelam: { in: [249.3, 30], out: [257, 30], h: -Math.PI / 2 },
  pasir: { in: [875, -15.6], out: [875, -8], h: Math.PI },
};
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Browser-side helpers. */
function install() {
  const { Game: G } = window.KQ;
  const k = window.__kq;
  /** A prayer falls due now: the call is over, its card small, the models there. */
  window.__due = async (name) => {
    k.forcePrayer(name);
    k.step(100, true);
    G.Audio.stopAzan();
    G.PrayerFlow.state.azanLive = false;
    G.PrayerFlow.collapse();
    await G.FlockStart.load();
  };
  /** They come now: the player's time is up, the staring is over. */
  window.__chase = async (x, z, ms = 9000) => {
    await window.__due("zohor");
    k.place(x, z, 0, true);
    k.flockNow();
    k.step(ms, true);
    return k.flock();
  };
  /** Pray the prayer that is due, from the first wudu step to the last of the prayer. */
  window.__pray = () => {
    const { prayer } = G.S.sim;
    prayer.startFlow(prayer.state().due);
    for (let s = prayer.nextWuduStep(); s; s = prayer.nextWuduStep()) prayer.wuduStep(s.id);
    for (let s = prayer.nextPrayStep(); s; s = prayer.nextPrayStep()) prayer.prayStep(s.id);
  };
}

/** A page with the game started as `query` says, at ten in the morning. */
async function open(browser, query) {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.goto(GAME + query);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await kq(page, () => {
    window.__kq.start(true);
    window.__kq.setMinute(10 * 60);
    window.__kq.step(300, true);
  });
  await kq(page, install);
  return page;
}

test.describe.configure({ mode: "serial" });
let page;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  page = await open(browser, "&hero=boy");
});
test.afterAll(() => page.close());

test("AC-F1, F2, F3, F15: no model before a prayer is due, nobody under the azan, then one stares and the gang comes", async () => {
  const before = await kq(page, () => ({
    file: Boolean(window.KQ.Figures.FlockData || window.KQ.Game.Flock),
    mode: window.__kq.flock().mode,
  }));
  expect(before).toEqual({ file: false, mode: "off" });
  const seen = await kq(page, async () => {
    const k = window.__kq;
    await window.__due("zohor");
    k.place(4, -31, 0, true);
    window.KQ.Game.PrayerFlow.state.azanLive = true;
    k.flockNow();
    k.step(3000, true);
    const azan = k.flock();
    window.KQ.Game.PrayerFlow.state.azanLive = false;
    k.step(1500, true);
    const warn = { ...k.flock(), chip: document.body.innerText.includes("staring") };
    k.step(9000, true);
    const first = k.flock();
    k.step(85_000, true);
    return { azan, warn, first, all: k.flock() };
  });
  expect(seen.azan.mode).toBe("off");
  expect(seen.warn.mode).toBe("warn");
  expect(seen.warn.birds.length).toBe(1);
  expect(seen.warn.near).toBeGreaterThan(5);
  expect(seen.warn.panic).toBe(false);
  expect(seen.warn.chip).toBe(true);
  expect(seen.first.mode).toBe("chase");
  const of = (kind) => seen.all.birds.filter((b) => b.kind === kind).length;
  expect([of("rooster"), of("goose")], "twelve of each in the end").toEqual([12, 12]);
  expect(seen.all.drawn).toBeGreaterThanOrEqual(24);
});

test("AC-F16: they go mad: dashes, spins, jumps, screams, and never on top of the hero", async () => {
  const r = await kq(page, () => {
    const k = window.__kq;
    k.place(4, -31, 0, true);
    k.step(3000, true);
    const fits = new Set();
    let [top, fast, least] = [0, 0, Infinity];
    for (let i = 0; i < 150; i += 1) {
      k.step(100, true);
      const { birds, near } = k.flock();
      birds.forEach((b) => fits.add(b.fit));
      top = Math.max(top, ...birds.map((b) => b.up));
      fast = Math.max(fast, ...birds.map((b) => b.v));
      least = Math.min(least, near);
    }
    return { fits: [...fits].filter(Boolean).sort(), top, fast, least };
  });
  expect(r.fits).toEqual(expect.arrayContaining(["dash", "hop", "pester", "scream", "spin"]));
  expect(r.top, "off the ground").toBeGreaterThan(0.3);
  expect(r.fast, "faster than they need to be").toBeGreaterThan(5);
  expect(r.least, "nobody runs into the hero").toBeGreaterThan(0.55);
});

/** Browser-side: the hero stands among them, then runs: the ring, the poses, how near they come, how far the hero gets. */
function crowded() {
  const k = window.__kq;
  const { Game: G } = window.KQ;
  const P = G.S.player;
  k.place(-3, -24, 0, true);
  G.Camera.state.yaw = 0;
  k.step(6000, true);
  const ring = k.flock();
  const pose = P.anim.current();
  let least = Infinity;
  const z0 = P.pos.z;
  ["run", "up"].forEach((key) => k.input(key, true));
  for (let i = 0; i < 30; i += 1) {
    k.step(100, true);
    least = Math.min(least, k.flock().near);
  }
  const ran = Math.abs(P.pos.z - z0);
  const running = P.anim.current();
  const after = k.flock();
  ["run", "up"].forEach((key) => k.input(key, false));
  k.step(300, true);
  return { ring, pose, running, least, ran, after };
}

test("AC-F4, F5, F6, F12: they come near but never touch, the hero throws the arms up and can run, the player is told", async () => {
  const r = await kq(page, crowded);
  expect(r.ring.panic).toBe(true);
  const told = await kq(page, () => ({
    icons: document.querySelectorAll('.kq-life-row[data-key="flock"] svg').length,
    arrow: getComputedStyle(document.getElementById("kqPointer")).visibility,
    text: document.body.innerText,
    guide: window.KQ.Game.PrayerFlow.state.guideDest,
  }));
  expect([r.pose, r.running], "the hero really plays them").toEqual(["panic_idle", "panic_run"]);
  expect(r.ring.near).toBeLessThan(3);
  expect(r.least, "nobody runs into the hero").toBeGreaterThan(0.55);
  expect(r.ran, "nothing slows the hero down").toBeGreaterThan(9);
  expect(r.after.birds.filter((b) => b.v > 2.5).length, "they run after the hero").toBeGreaterThan(
    2,
  );
  expect(told.text).toContain("You haven't prayed Zohor yet! Go to the mosque or go home to pray.");
  expect(told.icons, "a mosque and a home, for who does not read yet").toBe(2);
  expect(told.arrow, "nothing lies over the words").toBe("hidden");
  expect(["mosque_wudu", "home_kampung", "home"]).toContain(told.guide);
  const s = r.after.sound;
  expect(s.honk + s.cluck + s.crow).toBeGreaterThan(3);
  expect(s.yelp).toBeGreaterThan(0);
});

test("AC-F12: silent under the azan, during a prayer and when muted; the hero softer than the animals", async () => {
  const r = await kq(page, () => {
    const k = window.__kq;
    const { Game: G } = window.KQ;
    const { prayer } = G.S.sim;
    /** Calls made in six seconds. */
    const calls = () => {
      const sum = () =>
        ["crow", "cluck", "honk", "yelp"].reduce((n, s) => n + k.flock().sound[s], 0);
      const was = sum();
      k.step(6000, true);
      return sum() - was;
    };
    const loud = calls();
    G.PrayerFlow.state.azanLive = true;
    const azan = calls();
    G.PrayerFlow.state.azanLive = false;
    prayer.startFlow("zohor");
    const praying = calls();
    prayer.cancelFlow();
    G.Audio.setMuted(true);
    const muted = calls();
    G.Audio.setMuted(false);
    return { loud, azan, praying, muted, again: calls(), loudness: G.FlockSound.LOUD };
  });
  expect(r.loud).toBeGreaterThan(3);
  expect(r).toMatchObject({ azan: 0, praying: 0, muted: 0 });
  expect(r.again).toBeGreaterThan(3);
  const { yelp, ...animals } = r.loudness;
  expect(yelp).toBeLessThan(Math.min(...Object.values(animals)) / 2);
});

for (const id of Object.keys(MOSQUES))
  test(`AC-F7, F9: ${id}: they stay outside and the hero is calm; who leaves without praying is chased again`, async () => {
    const r = await kq(
      page,
      (m) => {
        const k = window.__kq;
        k.place(...m.out, m.h, true);
        k.step(9000, true);
        const chased = k.flock();
        k.place(...m.in, m.h, true);
        const { box } = window.KQ.Game.PrayerPlaces.mosqueAt({ x: m.in[0], z: m.in[1] });
        let inside = 0;
        for (let i = 0; i < 80; i += 1) {
          k.step(150, true);
          inside += k
            .flock()
            .birds.filter(
              (b) => b.x > box.minX && b.x < box.maxX && b.z > box.minZ && b.z < box.maxZ,
            ).length;
        }
        const safe = k.flock();
        k.place(...m.out, m.h, true);
        k.step(600, true);
        const startled = k.flock();
        k.step(3500, true);
        return { chased, inside, safe, startled, again: k.flock() };
      },
      MOSQUES[id],
    );
    expect(r.chased.mode).toBe("chase");
    expect(r.inside).toBe(0);
    expect(r.safe).toMatchObject({ mode: "wait", panic: false, sheltered: id });
    expect(r.safe.near, "they wait near").toBeLessThan(12);
    expect(r.startled.mode).toBe("wait");
    expect(r.again).toMatchObject({ mode: "chase", panic: true });
  });

test("AC-F8, F9: they crowd at the lift, wait downstairs, and are there when the hero comes down", async () => {
  const r = await kq(page, () => {
    const k = window.__kq;
    const { Game: G } = window.KQ;
    const { call } = G.Home.home().streets.home_door;
    k.place(call.x, call.z, call.heading, true);
    k.step(9000, true);
    const chased = k.flock();
    G.HomeTrip.upFrom("home_door");
    k.step(4000, true);
    const boards = k.flock();
    k.step(40_000, true);
    const before = boards.birds.length;
    const up = { ...k.flock(), before, inside: G.Home.state.inside, text: document.body.innerText };
    G.HomeTrip.down();
    k.step(45_000, true);
    return { chased, boards, up, down: { ...k.flock(), inside: G.Home.state.inside } };
  });
  expect(r.chased.mode).toBe("chase");
  expect(r.boards).toMatchObject({ mode: "wait", sheltered: "home" });
  expect(r.boards.near).toBeLessThan(4);
  expect(r.up).toMatchObject({ mode: "wait", panic: false, inside: true, drawn: 0 });
  expect(r.up.birds.length, "nobody is lost downstairs").toBeGreaterThanOrEqual(r.up.before);
  expect(r.up.text).toContain("They wait at the lift!");
  expect(r.down).toMatchObject({ mode: "chase", inside: false });
});

test("AC-F10: both porches have taps for men and women and a place to pray that the game offers", async () => {
  const r = await kq(page, () => {
    const k = window.__kq;
    const { Game: G } = window.KQ;
    const { S } = G;
    const list = S.world.interactables.filter((o) =>
      /^(prayer_spot|wudu_tap)(_w)?_(gelam|pasir)$/.test(o.id),
    );
    const seen = list.map((o) => {
      k.place(o.pos.x, o.pos.z, 0, true);
      k.step(300, true);
      const p = S.player.pos;
      const moved = Math.hypot(p.x - o.pos.x, p.z - o.pos.z);
      return { id: o.id, moved, target: k.state().target?.id, compound: G.PrayerFlow.inCompound() };
    });
    return seen;
  });
  expect(r.map((o) => o.id).sort()).toEqual(
    ["gelam", "pasir"]
      .flatMap((m) => [`prayer_spot_${m}`, `wudu_tap_${m}`, `wudu_tap_w_${m}`])
      .sort(),
  );
  r.forEach((o) => {
    expect(o.moved, `${o.id} stands free`).toBeLessThan(0.1);
    expect(o.compound, o.id).toBe(true);
    if (!o.id.includes("_w_")) expect(o.target, o.id).toBe(o.id);
  });
});

/** Browser-side: a prayer resumed on a porch, as after a reload: how far (m) from it wudu and the prayer are, and are they open. */
function prayOn(m) {
  const k = window.__kq;
  const { Game: G } = window.KQ;
  const { prayer } = G.S.sim;
  const p = G.S.player.pos;
  const far = () => Math.hypot(p.x - m.in[0], p.z - m.in[1]);
  prayer.cancelFlow();
  k.place(...m.in, m.h, true);
  k.step(300, true);
  prayer.startFlow(prayer.state().due);
  G.PrayerFlow.resume();
  k.step(600, true);
  const wudu = { far: far(), open: Boolean(G.PrayerFlow.screenOpen()) };
  for (let s = prayer.nextWuduStep(); s; s = prayer.nextWuduStep()) prayer.wuduStep(s.id);
  G.UI.closeSheet("done");
  G.PrayerFlow.next();
  k.step(600, true);
  const pray = { far: far(), open: Boolean(G.PrayerFlow.state.pui) };
  G.UI.closeSheet();
  prayer.cancelFlow();
  k.step(600, true);
  return [wudu, pray];
}

for (const id of ["gelam", "pasir"])
  test(`AC-F10: wudu and the prayer stay on the porch of ${id}, also after a reload in the middle`, async () => {
    const r = await kq(page, prayOn, MOSQUES[id]);
    r.forEach((o) => {
      expect(o.open).toBe(true);
      expect(o.far).toBeLessThan(6);
    });
  });

test("AC-F11: after the prayer they go off, each its own way, and the hero is normal", async () => {
  const r = await kq(page, () => {
    const k = window.__kq;
    k.place(4, -31, 0, true);
    k.step(9000, true);
    const chased = k.flock();
    window.__pray();
    k.step(5500, true);
    const going = k.flock();
    k.step(26_000, true);
    return { chased, going, gone: k.flock() };
  });
  expect(r.chased).toMatchObject({ mode: "chase", panic: true });
  expect(r.going).toMatchObject({ mode: "leave", panic: false });
  const ways = r.going.birds.map((b) => b.h);
  expect(Math.max(...ways) - Math.min(...ways), "not all the same way").toBeGreaterThan(0.8);
  expect(r.gone).toMatchObject({ mode: "off", birds: [] });
});

test("AC-F1, F11: a prayer whose time is over ends the chase, and a missed one never starts it", async () => {
  const r = await kq(page, async () => {
    const k = window.__kq;
    await window.__due("maghrib");
    k.place(4, -31, 0, true);
    k.flockNow();
    k.step(12_000, true);
    const chased = k.flock();
    k.forcePrayer("isyak");
    k.step(500, true);
    const { prayer } = window.KQ.Game.S.sim;
    const missed = prayer.state().qada.map((q) => q.name);
    const after = k.flock().mode;
    window.__pray();
    window.KQ.Game.Audio.stopAzan();
    window.KQ.Game.PrayerFlow.state.azanLive = false;
    k.step(30_000, true);
    k.flockNow();
    k.step(5000, true);
    return { chased, missed, after, later: k.flock().mode, still: prayer.state().qada.length };
  });
  expect(r.chased.mode).toBe("chase");
  expect(r.missed).toContain("maghrib");
  expect(r.after).toBe("leave");
  expect(r.still, "the missed prayer can still be made up").toBeGreaterThan(0);
  expect(r.later).toBe("off");
});

/** Browser-side: one bird walks or runs straight on; how its left foot slips (m a frame), sinks (m) and its head nods (rad). */
function gait({ kind, v }) {
  const { FlockPose: Pose, FlockData: D } = window.KQ.Figures;
  const J = D[kind].joints;
  const [foot, head] = ["footL", "head"].map((n) => D.bones.indexOf(n));
  const bones = [];
  /** A point of the model where bone i has brought it: [x, y, z]. */
  const at = (i, p) =>
    [0, 4, 8].map((r) =>
      p.reduce((sum, q, k) => sum + bones[i * 12 + r + k] * q, bones[i * 12 + r + 3]),
    );
  const b = { kind, size: 1, seed: 0.3, v, turn: 0, acc: 0, look: 0, z: 0 };
  const nod = [];
  let [slide, low, last, stood] = [0, Infinity, null, 0];
  for (let i = 0; i < 400; i += 1) {
    b.z += v / 60;
    Pose.animate(b, 1 / 60);
    Pose.pose(b, bones, 0);
    const [, y, z] = at(foot, J[foot]);
    if (i < 120) continue; // the springs come to rest first
    low = Math.min(low, y - J[foot][1]);
    const on = y < J[foot][1] + 0.002;
    if (on && last !== null) slide = Math.max(slide, Math.abs(z + b.z - last));
    last = on ? z + b.z : null;
    stood += on ? 1 / 280 : 0;
    const [nose, back] = [at(head, [J[head][0], J[head][1], J[head][2] + 0.1]), at(head, J[head])];
    nod.push(Math.atan2(nose[1] - back[1], nose[2] - back[2]));
  }
  return { kind, v, slide, low, stood, nod: Math.max(...nod) - Math.min(...nod) };
}

test("AC-F14: a foot on the ground stays where it is, and the head stays level", async () => {
  const r = [];
  for (const kind of ["rooster", "goose"])
    for (const v of [1, 2.5, 5.5]) r.push(await kq(page, gait, { kind, v }));
  r.forEach((o) => {
    expect(o.slide, JSON.stringify(o)).toBeLessThan(0.012); // m a frame, of a bird 1 m high
    expect(o.stood, JSON.stringify(o)).toBeGreaterThan(0.15); // the share of the time it is down
    expect(o.low, JSON.stringify(o)).toBeGreaterThan(-0.02);
    expect(o.nod, JSON.stringify(o)).toBeLessThan(0.25);
  });
});

test("AC-F15: the whole gang costs at most three draw calls on the low tier", async () => {
  const r = await kq(page, async () => {
    const k = window.__kq;
    await window.__chase(4, -31, 30_000); // an earlier gang goes home first
    k.flockNow(24);
    k.step(14_000, true);
    const flock = window.KQ.Game.S.scene.children.filter((o) => /^flock-/.test(o.name));
    /** The fewest draw calls of a dozen frames (people come and go, and the shadows are drawn only now and then). */
    const calls = (layer) => {
      flock.forEach((m) => m.layers.set(layer));
      const n = Array.from({ length: 12 }, () => (k.step(17, false), k.stats().calls));
      return Math.min(...n);
    };
    return { with: calls(0), without: calls(31), again: calls(0), birds: k.flock().birds.length };
  });
  expect(r.birds).toBe(24);
  const more = Math.min(r.with, r.again) - r.without;
  expect(more, JSON.stringify(r)).toBeGreaterThan(0);
  expect(more, JSON.stringify(r)).toBeLessThanOrEqual(3);
});

/** Browser-side: how far over the shoulders the hands are, at the least, in each panic pose. */
function handsUp() {
  const { Figures: F, Game: G } = window.KQ;
  const { rig } = G.S.player;
  const up = (o) => o.getWorldPosition(new window.THREE.Vector3()).y;
  let least = Infinity;
  Object.values(F.PANIC).forEach((name) => {
    for (let p = 0; p < 1; p += 1 / 16) {
      F.pose(rig, name, p, 1);
      rig.root.updateMatrixWorld(true);
      ["L", "R"].forEach(
        (s) => (least = Math.min(least, up(rig["hand" + s]) - up(rig["arm" + s]))),
      );
    }
  });
  return { least: Number(least.toFixed(3)) };
}

for (const hero of ["dani", "boy", "girl", "block"])
  test(`AC-F5: ${hero} has both hands over the shoulders all the time in a panic`, async ({
    browser,
  }) => {
    test.setTimeout(150_000);
    const other = await open(browser, "&hero=" + hero);
    const r = await kq(other, handsUp);
    await other.close();
    expect(r.least).toBeGreaterThan(0);
  });

test("AC-F13: nobody chases the hero in Makkah", async ({ browser }) => {
  test.setTimeout(150_000);
  const other = await open(browser, "&hero=boy&region=haramain");
  const r = await kq(other, async () => {
    const k = window.__kq;
    k.forcePrayer("zohor");
    k.step(500, true);
    window.KQ.Game.Audio.stopAzan();
    window.KQ.Game.PrayerFlow.state.azanLive = false;
    k.flockNow();
    k.step(12_000, true);
    return { flock: k.flock(), file: Boolean(window.KQ.Figures.FlockData) };
  });
  expect(r.flock).toMatchObject({ mode: "off", birds: [] });
  expect(r.file).toBe(false);
  await other.close();
});
