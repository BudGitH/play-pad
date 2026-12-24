// Kampung Quest: stores are dressed and staffed. Every store / stall (KQ.Stores register) has furniture
// pieces inside its footprint, a shopkeeper while open, nobody standing in the doorway, shutters and
// no staff at night, and the draw calls stay under budget at each one. Run with `?still=1&autoq=0&q=low`.
// Run: npx playwright test tests/kampung-quest-stores.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
/** The furnished shops, tents and niches of PLAY-033 have a counter of their own: tests/kampung-quest-shops.spec.mjs. */
const WITH_COUNTER = ["cafe", "niche", "shophouse", "tent"];
const MIN_PIECES = { stall: 3, minimart: 4, barber: 4, klinik: 4, tailor: 3, souq: 3, salon: 3 };

async function boot(page, query) {
  await page.goto(GAME + query);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kq button.primary").first().click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
}

/** Browser-side: stand 7 m in front of a store, facing it, at `minute`; report who is where and the calls. */
function visit({ id, minute }) {
  const k = window.__kq;
  const rec = window.KQ.Stores.get(id);
  const r = rec.rect;
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const dx = rec.door.x - cx;
  const dz = rec.door.z - cz;
  const len = Math.hypot(dx, dz) || 1;
  const hx = rec.door.x + (dx / len) * 6;
  const hz = rec.door.z + (dz / len) * 6;
  k.setMinute(minute);
  k.place(hx, hz, Math.atan2(-dx, -dz), true);
  for (let i = 0; i < 360; i += 1) k.step(50, true);
  k.step(50);
  // a stall's cook and till belong to its counter; its queue is looked at in the shops spec
  const own = new RegExp("^(store:" + id + ":|service:" + id + ":(cook|till):)");
  const people = k.crowdPeople().filter((p) => own.test(p.id));
  return { calls: k.stats().calls, people, door: rec.door, rect: r };
}

/** Browser-side: can a point 4 m in front of the store (straight ahead of the keeper) see each keeper's chest and head (no counter or glass in the way)? */
function keeperSight(id) {
  const THREE = window.THREE;
  const rec = window.KQ.Stores.get(id);
  const r = rec.rect;
  const out = Math.sign(rec.door.z - (r.z0 + r.z1) / 2) || 1;
  const meshes = [];
  const walk = (o) => {
    if (!o.visible) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) meshes.push(o);
    o.children.forEach(walk);
  };
  walk(window.KQ.Game.S.world.group);
  const own = new RegExp("^(store:" + id + ":staff:|service:" + id + ":(cook|till):)");
  const staff = window.__kq.crowdPeople().filter((p) => own.test(p.id));
  const ray = new THREE.Raycaster();
  return staff.map((p) => {
    // straight ahead of the keeper, or (for a walled front such as the clinic) in line with the door
    const eyes = [p.x, p.x - 1.2, p.x + 1.2, rec.door.x].map(
      (x) => new THREE.Vector3(x, 1.6, rec.door.z + out * 4),
    );
    // chest and head of a real keeper (1.58-1.70 m): 1.25 / 1.5 m above the floor (it was 1.0 / 1.25 for the old 1.1 m figures)
    const seen = [1.25, 1.5].map((h) => {
      const to = new THREE.Vector3(p.x, p.y + h, p.z);
      const clear = eyes.some((eye) => {
        const dir = to.clone().sub(eye);
        ray.set(eye, dir.clone().normalize());
        ray.far = dir.length() - 0.1;
        // a shop's own plate-glass window is see-through; a sneeze guard or counter is not
        const front = (h) =>
          h.object.name.includes("glass") && Math.abs(h.point.z - rec.door.z) < 0.4;
        return ray.intersectObjects(meshes, false).filter((h) => !front(h)).length === 0;
      });
      return clear;
    });
    return { id: p.id, chest: seen[0], head: seen[1] };
  });
}

function checkStore(v) {
  const staff = v.people.filter((p) => /:(staff|cook|till):/.test(p.id));
  const within = (p, m) =>
    p.x >= v.rect.x0 - m && p.x <= v.rect.x1 + m && p.z >= v.rect.z0 - m && p.z <= v.rect.z1 + m;
  const nearDoor = v.people.filter((p) => Math.hypot(p.x - v.door.x, p.z - v.door.z) < 0.9);
  const inside = staff.every((p) => within(p, 0.7)) && v.people.every((p) => within(p, 2.5));
  return { staff, inside, nearDoor };
}

/** Browser-side: what the register says about one store. */
function storeRecord(id) {
  const { type, pieces, staff, rect, hours } = window.KQ.Stores.get(id);
  const counter = window.KQ.Counters.get(id);
  return { type, pieces, staff: staff.length + (counter ? 1 : 0), rect, hours };
}

/** Enough furniture, all of it inside the store, and a shopkeeper's spot. */
function checkFurniture(id, rec) {
  const need = MIN_PIECES[rec.type] || 3;
  expect(rec.pieces.length, id + " has furniture").toBeGreaterThanOrEqual(need);
  expect(rec.staff, id + " has a shopkeeper").toBeGreaterThanOrEqual(1);
  for (const p of rec.pieces) {
    expect(p.x0, id + " piece in footprint").toBeGreaterThanOrEqual(rec.rect.x0 - 0.6);
    expect(p.x1, id + " piece in footprint").toBeLessThanOrEqual(rec.rect.x1 + 0.6);
    expect(p.z0, id + " piece in footprint").toBeGreaterThanOrEqual(rec.rect.z0 - 0.6);
    expect(p.z1, id + " piece in footprint").toBeLessThanOrEqual(rec.rect.z1 + 0.6);
  }
}

async function audit(page, region, budget, minute) {
  const ids = await kq(
    page,
    ([r, skip]) =>
      window.KQ.Stores.list(r)
        .filter((s) => !skip.includes(s.type))
        .map((s) => s.id),
    [region, WITH_COUNTER],
  );
  expect(ids.length).toBeGreaterThan(5);
  for (const id of ids) {
    checkFurniture(id, await kq(page, storeRecord, id));
    const v = await kq(page, visit, { id, minute });
    expect(v.calls, id + " draw calls").toBeLessThan(budget);
    const c = checkStore(v);
    expect(c.staff.length, id + " has staff while open").toBeGreaterThanOrEqual(1);
    const sight = await kq(page, keeperSight, id);
    expect(
      sight.filter((k) => k.head && k.chest).length,
      id + " keeper is visible from 4 m in front: " + JSON.stringify(sight),
    ).toBeGreaterThanOrEqual(1);
    expect(c.nearDoor, id + " doorway is clear").toEqual([]);
    expect(c.inside, id + " people stand in the store").toBe(true);
  }
}

test.describe.configure({ mode: "serial" });

test("every Singapore store is stocked, staffed, clear at the door and under the draw-call budget", async ({
  page,
}) => {
  test.setTimeout(420_000);
  await boot(page, "?still=1&autoq=0&q=low");
  const types = await kq(page, () =>
    [...new Set(window.KQ.Stores.list("kampung").map((s) => s.type))].sort(),
  );
  expect(types.filter((t) => !WITH_COUNTER.includes(t))).toEqual([
    "barber",
    "klinik",
    "minimart",
    "stall",
    "tailor",
  ]);
  await audit(page, "kampung", 400, 600);
});

test("shops shut at night: shutters down, no shopkeepers", async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page, "?still=1&autoq=0&q=low");
  const out = await kq(page, visit, { id: "minimart", minute: 180 });
  expect(out.people).toEqual([]);
  const front = (minute) =>
    kq(
      page,
      (at) => {
        const { KQ, THREE, __kq } = window;
        __kq.setMinute(at);
        __kq.step(300);
        const rec = KQ.Stores.get("minimart");
        const down = [];
        KQ.Game.S.scene.traverseVisible((o) => o.name === "storeShutters" && down.push(o));
        const { door } = rec;
        const ray = new THREE.Raycaster(
          new THREE.Vector3(door.x, 1.2, door.z + 3),
          new THREE.Vector3(0, 0, -1),
          0,
          3.5,
        );
        return {
          open: KQ.Stores.isOpen(rec, at),
          shutter: ray.intersectObjects(down, false).length > 0,
        };
      },
      minute,
    );
  expect(await front(180), "at 3 in the morning").toEqual({ open: false, shutter: true });
  expect(await front(660), "at 11 the shutter is up").toEqual({ open: true, shutter: false });
});

test("Makkah and Madinah souq kiosks, salon and tailors are stocked and staffed", async ({
  page,
}) => {
  test.setTimeout(480_000);
  await boot(page, "?region=haramain&still=1&autoq=0&q=low");
  const types = await kq(page, () =>
    [...new Set(window.KQ.Stores.list("haramain").map((s) => s.type))].sort(),
  );
  expect(types).toEqual(expect.arrayContaining(["salon", "souq", "tailor"]));
  await audit(page, "haramain", 450, 600);
});
