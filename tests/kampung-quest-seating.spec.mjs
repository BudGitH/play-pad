// Kampung Quest: nobody clips into a chair, a bench, the floor or the bed (the "still clipping on chairs and
// beds for other characters" hotfix). Every character body type is put on every kind of seat the game has and
// measured against the real scene triangles (tests/kq-seating-probe.mjs): no body part more than 2 cm inside the
// furniture, hips and thighs within 3.5 cm of the seat top (a floor pose: the lowest part within 3.5 cm of the floor),
// and in bed the body under the duvet never pokes through it.
//
// Seats: hawker stools (with the table), park bench, bus-stop bench, the mosque floor (cross-legged, legs out,
// the pilgrim's julus), the HDB dining chairs, sofa and desk chair, the Makkah sufra and floor cushions, and the
// bed in both homes. Bodies: the two Lego heroes, Dani (plain build and the skinned body he wears), Pudina the block hero, adults (a long skirt, an old man), a kid,
// and the three instanced crowd kinds. Five villagers stand for the ten. KQ_SEAT_ALL=1 runs every cast member instead of one per body type.
// Run: PW_PORT=5927 npx playwright test tests/kampung-quest-seating.spec.mjs --project=kampung-quest
import { test, expect } from "@playwright/test";
import { bootKq } from "./kq-seating-probe.mjs";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const CLIP = 0.022; // deepest a body part may sit inside furniture: 2 cm, plus 2 mm of triangle-edge noise
const REST = 0.035; // how far hips / thighs may float above (or sink under) the seat top
const POKE = 0.005; // how far the body may show through the duvet

const BODY_TYPES = [
  ...["hero", "hero_girl", "dani", "dani_v2", "block"],
  ...["makcik_siti", "atuk", "kid_irfan"],
];
/**
 * The villagers' bodies: a small girl, an elder in a sarong, the widest boy, a robe with a headscarf, a slim boy.
 * They sit out of doors only (hawker, park, bus stop, mosque floor): nobody but the family is ever in a home.
 */
const VILLAGERS = ["ling_kurung", "samad_jacket", "bakri_vest", "suri_haram", "adi_kite"];
const OTHER_VILLAGERS = ["tokwan_baju", "veer_patka", "faiz_argyle", "hadi_raglan", "zaki_mengaji"];
const OUTDOORS = process.env.KQ_SEAT_ALL ? [...VILLAGERS, ...OTHER_VILLAGERS] : VILLAGERS;
const EVERY_CAST = [
  ...BODY_TYPES,
  ...[
    "nenek",
    "imam_hakim",
    "pakcik_rahman",
    "uncle_lim",
    "aunty_mei",
    "hawker_ali",
    "hawker_aminah",
  ],
  ...["barber_raju", "dr_nurul", "librarian_farah", "kid_aisyah", "kid_wei", "postman_dan"],
  ...["home_ibu", "home_ayah", "home_adik", "home_umm", "home_abu"],
];
const CAST = process.env.KQ_SEAT_ALL ? EVERY_CAST : BODY_TYPES;
const CROWD = ["crowd_adult", "crowd_woman", "crowd_kid"];

const PLANS = {
  world: { world: ["stool0", "bench0", "bus0"], floor: true },
  modelled: {
    world: ["kopi", "shopsofa", "umbrella", "hut", "barberchair", "clinicchair", "couch"],
  },
  home: { home: ["chair0", "chair3", "sofa1", "desk"], bed: true },
  makkah: { home: ["sufra0", "sufra2", "cushion0"], bed: true },
};

/** Run one body through every seat and pose of the plan; returns [{ seat, pose, clip, part, gap, poke }]. */
function sweepBody(page, id, plan) {
  return page.evaluate(
    ({ id, plan }) => {
      const sp = window.__sp;
      const crowd = id.indexOf("crowd_") === 0;
      const run = (d, pose) =>
        crowd ? sp.runCrowd(id, d, pose, false) : sp.runSeat(id, d, pose, false);
      const posesOf = (d) => (crowd ? sp.POSES_CROWD : sp.POSES)[d.group];
      const picked = (plan.world || plan.home || []).map((l) =>
        sp.seats(plan.world ? "world" : "home").find((d) => d.label === l),
      );
      const list = picked.filter(Boolean).concat(plan.floor ? sp.seats("floor") : []);
      const out = [];
      list.forEach((d) => (posesOf(d) || []).forEach((pose) => out.push(run(d, pose))));
      if (plan.bed && !crowd) out.push(sp.runBed(id, false));
      return out;
    },
    { id, plan },
  );
}

/** Every reading that breaks a limit, as a readable line. */
function problems(id, rows) {
  const bad = [];
  rows.forEach((r) => {
    const what = `${id} ${r.seat} ${r.pose}`;
    if (r.clip > CLIP) bad.push(`${what}: ${r.part} ${(r.clip * 100).toFixed(1)} cm inside`);
    if (r.seat !== "bed" && r.gap !== null && Math.abs(r.gap) > REST) {
      bad.push(`${what}: ${(r.gap * 100).toFixed(1)} cm off the surface`);
    }
    if (r.poke > POKE)
      bad.push(`${what}: ${r.pokePart} ${(r.poke * 100).toFixed(1)} cm through the duvet`);
  });
  return bad;
}

/** Boot a city, go home when the plan needs the flat, and sweep every body. */
async function sweep(page, url, key) {
  await bootKq(page, url);
  const plan = PLANS[key];
  const bad = [];
  const ids = PLANS[key].world
    ? [...CAST.filter((i) => !i.startsWith("home_")), ...OUTDOORS, ...CROWD]
    : CAST.filter((i) => !i.startsWith("crowd_"));
  if (key === "modelled") {
    await page.evaluate(() => window.__kq.setMinute(720)); // the shops are open: their shutters are up
    await page.evaluate(() => window.__kq.step(300, true));
  }
  if (plan.world) {
    const found = await page.evaluate(() => window.__sp.seats("world").map((d) => d.label));
    expect(found).toEqual(expect.arrayContaining(plan.world));
  }
  if (plan.home) {
    await page.evaluate(() => window.__sp.reset());
    await page.evaluate(() => window.__kq.goHome({ instant: true }));
    await page.evaluate(() => window.__kq.step(300, true));
  }
  for (const id of ids) bad.push(...problems(id, await sweepBody(page, id, plan)));
  return bad;
}

test.describe("seating fit: nobody clips into seats, floors or beds", () => {
  test.setTimeout(900_000);

  test("kampung street: stools, benches, bus bench, mosque floor", async ({ page }) => {
    expect(await sweep(page, BASE, "world")).toEqual([]);
  });

  test("kampung shops and huts: kopi chair, sofa, umbrella table, hut bench", async ({ page }) => {
    expect(await sweep(page, BASE, "modelled")).toEqual([]);
  });

  test("kampung HDB flat: dining chairs, sofa, desk chair, bed", async ({ page }) => {
    expect(await sweep(page, BASE, "home")).toEqual([]);
  });

  test("Makkah flat: sufra, floor cushions, bed", async ({ page }) => {
    expect(await sweep(page, BASE + "&region=haramain", "makkah")).toEqual([]);
  });
});
