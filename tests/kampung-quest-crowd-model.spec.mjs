// Kampung Quest PLAY-028 (AC-11): the people of the crowd are the neighbours' kind of people.
// Measured on what the crowd renderer really draws (tests/kq-crowd-points.js), never on the tables behind it:
//   - no figure of the crowd comes from the old toy parts;
//   - every hat, hair and hood covers the skull (rays from inside the head meet cloth, not skin);
//   - standing, walking, bowing and prostrating people keep their feet, or forehead, on the floor;
//   - long clothes cover, ihram is white and bare-headed, a stout person keeps a normal head;
//   - a person stays within the triangle budget and the whole crowd within its draw calls.
// Run: PW_PORT=5626 npx playwright test tests/kampung-quest-crowd-model.spec.mjs --project=kampung-quest
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import { figureScripts } from "../features/kampung-quest-playability/figures/audit-lib.mjs";

const POINTS = fileURLToPath(new URL("./kq-crowd-points.js", import.meta.url));

/** Kneeling people are placed by their shins, so a shoe may differ from the floor by its sole (m). */
const SOLE = 0.036;

/** Browser-side: `window.crowd(outfit, pose, girth)` draws one person and returns the posed meshes. */
function installCrowd() {
  const F = window.KQ.Figures;
  const kit = F.CrowdKit.create(new window.THREE.Scene(), 1);
  const base = { skin: "#c98e62", top: "#3f74e8", legs: "#3b3f4a", headColour: "#2a1c14" };
  window.crowdKit = kit;
  window.crowd = function (outfit, pose, girth, phase) {
    F.CrowdKit.begin(kit);
    const at = { x: 0, y: 0, z: 0, heading: 0, scale: 1, girth: girth || 1, phase: phase || 0.3 };
    F.CrowdKit.add(kit, { ...at, pose: pose || "idle", outfit: { ...base, ...outfit } });
    F.CrowdKit.end(kit);
    return window.KQCrowd.posed(kit);
  };
  window.wearers = [
    { long: false, head: "hair" },
    { long: true, head: "cap" },
    { long: true, skirt: true, head: "ghutra" },
    { long: true, skirt: true, head: "turban" },
    { long: true, head: "songkok" },
    { long: true, head: "kopiah" },
    { long: true, head: "doppi" },
    { long: false, skirt: true, head: "none", top: "#f6f4ee", legs: "#f6f4ee" },
    { female: true, long: true, skirt: true, head: "tudung" },
    { female: true, long: true, skirt: true, head: "wrap" },
    { female: true, long: true, head: "tudung" },
    { female: true, long: true, head: "bun" },
    { female: true, long: true, skirt: true, head: "hair" },
    { kid: true, shorts: true, head: "hair" },
    { kid: true, shorts: true, head: "cap" },
    { kid: true, female: true, long: true, skirt: true, head: "tudung_kid" },
    { kid: true, long: true, skirt: true, head: "kopiah" },
  ].map((o) => ({ age: o.kid ? "kid" : "adult", ...o }));
}

async function crowdPage(page, baseURL) {
  await page.goto("/games/kampung-quest/assets/audio/azan_license.txt");
  const scripts = figureScripts(baseURL.replace(/\/$/, "")).join("");
  await page.setContent(`<!doctype html><html><body>${scripts}</body></html>`, {
    waitUntil: "load",
  });
  await page.addScriptTag({ path: POINTS });
  await page.evaluate(installCrowd);
  await page.evaluate(installRays);
}

/** Browser-side: installs `window.meshOf`, a posed crowd mesh as something a ray can hit. */
function installRays() {
  const T = window.THREE;
  window.meshOf = function (m, name) {
    const g = new T.BufferGeometry();
    const flat = m.points.flatMap((p) => p.slice(0, 3));
    g.setAttribute("position", new T.Float32BufferAttribute(flat, 3));
    g.setIndex([...m.index]);
    const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide }));
    mesh.name = name;
    return mesh;
  };
}

/** Browser-side: for every covered head, the share of rays over the crown that end on skin, not on the cloth. */
function skinThroughHats() {
  const T = window.THREE;
  const crown = [];
  for (let i = 0; i < 48 * 6; i += 1) {
    const [t, up] = [((i % 48) / 48) * Math.PI * 2, 0.75 + (Math.floor(i / 48) / 6) * 0.8];
    const flat = Math.cos(up);
    crown.push(new T.Vector3(Math.sin(t) * flat, Math.sin(up), Math.cos(t) * flat));
  }
  const shareOf = (o) => {
    const drawn = window.crowd(o);
    const hat = drawn.find((m) => m.name.startsWith("on_") && m.name !== "on_beard");
    const box = new T.Box3().setFromPoints(hat.points.map((p) => new T.Vector3(...p)));
    const from = new T.Vector3(0, box.max.y - 0.12, box.getCenter(new T.Vector3()).z);
    const body = drawn.find((m) => m.name.startsWith("body_"));
    const meshes = [window.meshOf(body, "body"), window.meshOf(hat, "hat")];
    const ends = crown
      .map((dir) => new T.Raycaster(from, dir).intersectObjects(meshes).pop())
      .filter(Boolean);
    const bare = ends.filter((h) => h.object.name === "body").length / ends.length;
    const who = (o.kid ? "kid " : "") + (o.female ? "f " : "m ") + o.head;
    return { who, seen: ends.length, bare };
  };
  return window.wearers.filter((o) => !/^(none|tudung)/.test(o.head)).map(shareOf);
}

/** Browser-side: dress 600 tawaf pilgrims and list everyone whose body or head breaks the rules. */
function wrongPilgrims() {
  const { CrowdCast, CrowdPaint } = window.KQ.Figures;
  const C = window.KQ.Sim.Crowd;
  const bad = [];
  let ihram = 0;
  const man = (o, seed) => {
    ihram += 1;
    if (CrowdCast.bodyOf(o) !== "ihram") bad.push(seed + " body");
    if (!/^(parted|curls|null)$/.test(String(CrowdCast.headOf(o)))) bad.push(seed + " hat");
    if (CrowdPaint.printOf(o)) bad.push(seed + " print");
  };
  for (let i = 0; i < 600; i += 1) {
    const seed = "tawaf:" + i;
    const o = C.PilgrimDress.dress(C.outfit(seed, "any"), seed, "ihram");
    if (!o.female && !o.kid) man(o, seed);
    const hooded = /^(lady|ladytrousers|girl)$/.test(CrowdCast.bodyOf(o));
    if (o.female && /^tudung/.test(o.head) && !hooded) bad.push(seed + " uncovered");
  }
  return { bad, ihram };
}

/** Browser-side: the lowest point of everyone in a pose, and of the head. */
function lowestIn(pose) {
  return window.wearers.map((o) => {
    let low = 9;
    let head = 9;
    [0.1, 0.35, 0.6, 0.85].forEach((phase) =>
      window.crowd(o, pose, 1, phase).forEach((m) =>
        m.points.forEach((p) => {
          if (pose !== "sujud" || /head|hand/.test(p[3])) low = Math.min(low, p[1]); // a robe folds under the knees
          if (p[3] === "head") head = Math.min(head, p[1]);
        }),
      ),
    );
    return { who: (o.kid ? "kid " : "") + (o.female ? "f " : "m ") + o.head, low, head };
  });
}

test.describe("the crowd's bodies", () => {
  test("no hat, hair or wrap lets the skull through", async ({ page, baseURL }) => {
    await crowdPage(page, baseURL);
    const rows = await page.evaluate(skinThroughHats);
    expect(rows.length).toBeGreaterThan(12);
    for (const r of rows) {
      expect(r.seen, r.who + ": rays met").toBeGreaterThan(200);
      expect(r.bare, r.who + ": skin outside the cloth").toBeLessThan(0.02);
    }
  });

  for (const pose of ["idle", "walk", "ruku", "sujud", "julus"])
    test(`${pose}: on the floor, not in it`, async ({ page, baseURL }) => {
      await crowdPage(page, baseURL);
      for (const r of await page.evaluate(lowestIn, pose)) {
        expect(r.low, `${r.who} sinks`).toBeGreaterThan(-SOLE);
        expect(r.low, `${r.who} floats`).toBeLessThan(SOLE);
        if (pose === "sujud") expect(r.head, `${r.who} forehead`).toBeLessThan(0.05);
      }
    });

  test("stout people are broader but keep a normal head", async ({ page, baseURL }) => {
    await crowdPage(page, baseURL);
    const r = await page.evaluate(() => {
      const wide = (girth, head) => {
        const xs = window
          .crowd({ long: true, head: "none", age: "adult" }, "idle", girth)
          .flatMap((m) =>
            m.points.filter((p) => (p[3] === "head") === head && /head|hips/.test(p[3])),
          );
        return Math.max(...xs.map((p) => p[0])) - Math.min(...xs.map((p) => p[0]));
      };
      return { head: wide(1.2, true) / wide(1, true), hips: wide(1.2, false) / wide(1, false) };
    });
    expect(r.head).toBeCloseTo(1, 1);
    expect(r.hips).toBeGreaterThan(1.15);
  });
});

test.describe("the crowd's cost and look", () => {
  test("a person is one body plus head pieces, within the budget, and nothing old is left", async ({
    page,
    baseURL,
  }) => {
    await crowdPage(page, baseURL);
    const r = await page.evaluate(() => ({
      tris: window.wearers.map((o) => window.crowd(o).reduce((a, m) => a + m.index.length / 3, 0)),
      parts: window.wearers.map((o) => window.crowd(o).length),
      old: Object.keys(window.crowdKit.meshes).filter((k) =>
        /^(hat_|hips|torso|head|thigh|shin|upper|fore|hand)/.test(k),
      ),
    }));
    expect(Math.max(...r.tris)).toBeLessThanOrEqual(2050);
    expect(Math.max(...r.parts)).toBeLessThanOrEqual(3);
    expect(r.old).toEqual([]);
  });

  test("men in ihram are bare-headed in the white cloths; hooded women get the hooded body", async ({
    page,
    baseURL,
  }) => {
    await crowdPage(page, baseURL);
    const r = await page.evaluate(wrongPilgrims);
    expect(r.ihram).toBeGreaterThan(50);
    expect(r.bad).toEqual([]);
  });
});
