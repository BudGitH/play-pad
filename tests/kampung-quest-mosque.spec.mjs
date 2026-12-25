// Kampung Quest: the mosque is always open (PLAY-044, features/kampung-quest-town-life, AC-M1..M4). People come in from the
// streets before each prayer, fill the rows, pray in step and walk home; readers are there all night; the two mosques
// with a closed hall stand open and take people in at the door.
// Run: npx playwright test tests/kampung-quest-mosque.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=med&hero=boy";
const kq = (page, fn, arg) => page.evaluate(fn, arg);

/** Browser-side: who is at the mosque now. */
function installCount() {
  window.__mosque = () => {
    const G = window.KQ.Game;
    const all = G.S.crowd.members;
    const rows = all.filter((m) => m.slot.row && m.show > 0.5);
    return {
      rows: rows.length,
      women: rows.filter((m) => m.slot.female).length,
      poses: [...new Set(rows.map((m) => m.pose))],
      readers: all.filter((m) => m.slot.reader !== undefined && m.show > 0.5).length,
      coming: all.filter((m) => m.toMosque).length,
      going: all.filter((m) => m.fromMosque).length,
      heads: [...new Set(rows.map((m) => m.outfit.head))],
      blocked: rows.filter((m) => G.Collide.blockedAt(G.S.world.colliders, m.x, m.z, 0.2)).length,
      off: rows.filter((m) => Math.cos(m.heading + Math.PI / 2) < 0.95).map((m) => m.id),
    };
  };
  window.__run = (seconds) => {
    for (let i = 0; i < seconds * 30; i += 1) window.KQ.Game.Loop.frame(1 / 30, true);
    return window.__mosque();
  };
}

let page;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  page = await browser.newPage();
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await kq(page, () => window.__kq.start(true));
  await kq(page, installCount);
});
test.afterAll(() => page.close());

test("AC-M1: before Maghrib people walk in from the street and the rows fill", async () => {
  test.setTimeout(120_000);
  const before = await kq(page, () => {
    window.__kq.setMinute(1104);
    window.__kq.place(-15.5, -24, -2.2);
    return window.__run(2);
  });
  expect(before.rows, "the rows are empty half an hour before").toBeLessThanOrEqual(2);
  const coming = await kq(page, () => window.__run(20));
  expect(coming.coming, "people on their way to the mosque").toBeGreaterThanOrEqual(5);
  const full = await kq(page, () => window.__run(50));
  expect(full.rows, "people in the rows at the prayer").toBeGreaterThanOrEqual(30);
  expect(full.women, "women in their own part").toBeGreaterThanOrEqual(4);
  expect(full.blocked, "nobody stands in a wall or a pillar").toBe(0);
  const later = await kq(page, () => window.__run(1)); // who has just come in is still turning
  const wrong = full.off.filter((id) => later.off.includes(id));
  expect(wrong, "everybody faces the qibla").toEqual([]);
  expect(full.poses, "they pray together").toHaveLength(1);
  full.heads.forEach((h) => expect(h, "covered heads").toMatch(/songkok|kopiah|tudung/));
});

test("AC-M2: the ones who walk in take a place in the rows under their own face", async () => {
  test.setTimeout(120_000);
  const r = await kq(page, () => {
    const C = window.KQ.Game.S.crowd;
    window.__kq.setMinute(1112);
    window.__kq.place(-34.2, -31.4, -1.9);
    const seen = new Map();
    let settled = 0;
    for (let s = 0; s < 40; s += 1) {
      C.members.forEach((m) => m.place && seen.set(m.place.id, m.outfit));
      window.__run(1);
      C.members.forEach(function (m) {
        if (!m.slot.row || seen.get(m.id) !== m.outfit) return;
        settled += 1;
        seen.delete(m.id);
      });
    }
    return settled;
  });
  expect(r, "walkers who sat down in the rows").toBeGreaterThanOrEqual(3);
});

/** Browser-side: the colours of the hero's school shoes before, on and after the carpet. */
function heroShoes() {
  const G = window.KQ.Game;
  const P = G.S.player;
  /** The colours of what is a shoe on this figure now, or null when there is none. */
  const shoes = function (rig) {
    const mesh = [rig.villagerBody, rig.daniClothes].find((m) => m?.visible);
    const { color } = mesh.geometry.attributes;
    return color.shoes.corners.map((c) => [...color.array.slice(c.i * 3, c.i * 3 + 3)].join());
  };
  const look = window.KQ.Sim.Hero.wardrobeFor("dani").sanitize({ wear: "school" });
  G.Player.applyOutfit(P, G.S.sim.outfit, { cut: "none" }, look, {
    ...G.S.sim.hero,
    gender: "dani",
  });
  window.__kq.setMinute(1136);
  window.__kq.teleport("mosque_gate");
  window.__run(1);
  const out = { n: shoes(P.rig).length, worn: shoes(P.rig).join(";") };
  window.__kq.place(-34.2, -31.4, -1.9);
  window.__run(1);
  out.off = shoes(P.rig).join(";");
  window.__kq.teleport("mosque_gate");
  window.__run(1);
  out.again = shoes(P.rig).join(";");
  return out;
}

/** Browser-side: who stands on the carpet, and who of them in shoes. */
function hallShoes() {
  const { Game: G, Figures: F } = window.KQ;
  const out = {};
  window.__kq.setMinute(1136);
  window.__kq.place(-34.2, -31.4, -1.9);
  window.__run(1);
  const rows = G.S.npcs.agents.filter((A) => A.group.visible && G.Shoes.inHall(A));
  out.rows = rows.length;
  out.shod = rows.filter((A) => !A.rig.villagerBody.geometry.attributes.color.shoes.off).length;
  const add = F.CrowdKit.add;
  const seen = [];
  F.CrowdKit.add = (kit, p) => (
    seen.push([p.x < -32.6 && p.x > -53 && p.z < -19.5 && p.z > -46, p.unshod]), add(kit, p)
  );
  window.__run(1);
  F.CrowdKit.add = add;
  out.crowd = seen.filter((q) => q[0]).length;
  out.wrong = seen.filter((q) => q[0] !== q[1]).length;
  return out;
}

test("AC-M2: shoes come off on the carpet of the mosque, and go on again outside", async () => {
  const r = { ...(await kq(page, heroShoes)), ...(await kq(page, hallShoes)) };
  expect(r.n).toBeGreaterThan(20);
  expect(r.off, "the hero's shoes are off").not.toBe(r.worn);
  expect(r.again, "and on again").toBe(r.worn);
  expect(r.rows, "neighbours in the rows").toBeGreaterThan(1);
  expect(r.shod).toBe(0);
  expect(r.crowd, "people of the crowd in the hall").toBeGreaterThan(5);
  expect(r.wrong).toBe(0);
});

test("nobody strolls through the prayer hall: who is in there came to pray or to read", async () => {
  test.setTimeout(120_000);
  const r = await kq(page, () => {
    const { Game: G } = window.KQ;
    window.__kq.setMinute(1120);
    window.__kq.place(-34.2, -31.4, -1.9);
    const inside = new Set();
    const lost = new Set();
    for (let s = 0; s < 40; s += 1) {
      window.__run(1);
      G.S.crowd.members.filter(G.Shoes.inHall).forEach(function (m) {
        inside.add(m.id);
        if (!m.slot.mosque && !m.toMosque && !m.fromMosque && !m.place) lost.add(m.id);
      });
      G.S.npcs.agents
        .filter(
          (A) => !A.hidden && G.Shoes.inHall(A) && A.goal?.kind === "wander" && !A.path.length,
        )
        .forEach((A) => lost.add(A.id));
    }
    return { inside: inside.size, lost: [...lost] };
  });
  expect(r.inside).toBeGreaterThan(10);
  expect(r.lost).toEqual([]);
});

test("AC-M3: after the prayer they walk home, and all night somebody is there", async () => {
  test.setTimeout(120_000);
  const out = await kq(page, () => {
    window.__kq.setMinute(1152);
    window.__kq.place(-15.5, -24, -2.2);
    window.__run(1);
    return window.__run(24);
  });
  expect(out.going, "people walking home from the mosque").toBeGreaterThanOrEqual(8);
  for (const minute of [60, 180, 1380]) {
    const night = await kq(page, (m) => (window.__kq.setMinute(m), window.__run(3)), minute);
    expect(night.readers, "readers at minute " + minute).toBeGreaterThanOrEqual(2);
    expect(night.rows).toBe(0);
  }
});

test("AC-M4: the mosques of Gelam Bay and Pasir Ris stand open and people go in and come out", async () => {
  test.setTimeout(180_000);
  for (const poi of ["masjid_gelam", "masjid_pasir"]) {
    const r = await kq(
      page,
      function (id) {
        const C = window.KQ.Game.S.crowd;
        window.__kq.setMinute(1181);
        window.__kq.teleport(id);
        const { door } = window.KQ.Game.CrowdMosque.MOSQUES.find((q) => q.poi === id);
        const atDoor = (m) => Math.hypot(m.x - door.x, m.z - door.z) < 3;
        const inside = new Set();
        let near = [];
        let coming = 0;
        for (let s = 0; s < 90 && inside.size < 2; s += 1) {
          if (s === 45) window.__kq.setMinute(1181); // stay in the half hour before the prayer
          coming = Math.max(coming, window.__run(1).coming);
          const here = new Set(C.members.map((m) => m.id));
          near.forEach((x) => here.has(x) || inside.add(x)); // was at the door, has gone in
          near = C.members.filter((m) => m.toMosque && atDoor(m)).map((m) => m.id);
        }
        window.__kq.setMinute(1229);
        const going = window.__run(14).going;
        return { coming, inside: inside.size, going };
      },
      poi,
    );
    expect(r.coming, poi + ": people on their way").toBeGreaterThanOrEqual(4);
    expect(r.inside, poi + ": people who went in").toBeGreaterThanOrEqual(2);
    expect(r.going, poi + ": people who came out").toBeGreaterThanOrEqual(1);
  }
});
