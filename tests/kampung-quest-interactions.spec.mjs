// Kampung Quest, interactions round: sitting, eating, bicycle and car feel like a person doing them.
//   - sitting: the hero walks to the back of the stool, lowers onto it (hips on the seat top, facing the table,
//     centred on the seat, no snap) and stands up again to a free hero (the boy and the humanoid Dani);
//   - eating: a dish rests ON the table top within reach, a spoon is in the right hand, bites bring the hand to
//     the mouth, and the props are freed at the end; a neighbour at the hawker eats the same way;
//   - bicycle: both hands on the grips, feet on the pedals; car: both hands on the wheel rim;
//   - at home (kampung flat and Makkah majlis): the family sits on its own seats and eats with props at the meals,
//     and the Eat action sits the hero at a free place for the same meal (food fills, props freed, stands up).
// Run: npx playwright test tests/kampung-quest-interactions.spec.mjs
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

async function boot(page, hero, region) {
  await page.goto(BASE + (hero ? "&hero=" + hero : "") + (region ? "&region=haramain" : ""));
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await kq(page, () => window.__kq.step(200));
}

const step = (page, ms) => kq(page, (n) => window.__kq.step(n, true), ms);

/** Start the eating card at the nasi lemak stall and let the hero walk to a seat and sit. */
async function sitToEat(page, item = "nasi_lemak") {
  await kq(page, () => window.__kq.teleport("stall_nasi_lemak"));
  await step(page, 300);
  await kq(page, (id) => window.KQ.Game.EatFlow.start({ id, name: id }), item);
  for (let i = 0; i < 30; i += 1) {
    await step(page, 250);
    if (await kq(page, () => window.KQ.Game.Sit.seated())) break;
  }
  await step(page, 300);
}

/** The hero's seat fit: how far the thigh underside is from the seat top, the offset from its centre, the facing. */
/** How far from the seat's centre a body may sit: F.SeatFit scoots it back to meet the backrest or clear the table. */
const SCOOT = 0.25;

const seatFit = (page) =>
  kq(page, () => {
    const G = window.KQ.Game;
    const P = G.S.player;
    const d = P.rig.dims;
    const seat = G.EatFlow.debug().seat;
    const v = new window.THREE.Vector3();
    P.rig.group.updateMatrixWorld(true);
    // the lowest vertex of the hips and thighs (the seat top touches it; see F.SeatFit)
    let low = Infinity;
    [P.rig.hips, P.rig.legL, P.rig.legR].forEach((part) => {
      const pos = part.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld);
        low = Math.min(low, v.y);
      }
    });
    const yaw = Math.atan2(Math.sin(P.heading - seat.heading), Math.cos(P.heading - seat.heading));
    const tc = seat.table;
    const toTable = Math.atan2(tc.x - P.pos.x, tc.z - P.pos.z);
    const faceErr = Math.atan2(Math.sin(P.heading - toTable), Math.cos(P.heading - toTable));
    return {
      mode: G.Sit.debug().mode,
      thighGap: low - seat.y,
      off: Math.hypot(P.pos.x - seat.x, P.pos.z - seat.z),
      yaw,
      faceErr,
      humanoid: Boolean(d.human),
    };
  });

/** The dish prop in the scene: its height above the table top, how far it is from the seat, and the held tool. */
const dishFit = (page) =>
  kq(page, () => {
    const G = window.KQ.Game;
    const P = G.S.player;
    const seat = G.EatFlow.debug().seat;
    const props = [];
    P.group.parent.children.forEach((c) => {
      if (c.name && c.name.indexOf("prop-") === 0 && c.visible) props.push(c);
    });
    const dish = props[0];
    const tool = P.rig.holdR.children.find((c) => c.visible && c.name.indexOf("prop-") === 0);
    return {
      n: props.length,
      dishKind: dish && dish.userData.propKind,
      dishAbove: dish ? dish.position.y - seat.table.top : null,
      dishFromSeat: dish ? Math.hypot(dish.position.x - seat.x, dish.position.z - seat.z) : null,
      tool: tool ? tool.userData.propKind : null,
    };
  });

/** Press the eating card's big button n times (the first steps are a wash and a Bismillah). */
async function pressNext(page, n) {
  for (let i = 0; i < n; i += 1) {
    await kq(page, () => document.querySelector(".kq-eat-next")?.click());
    await step(page, 150);
  }
}

/** Three bites; the closest the spoon hand gets to the mouth. */
async function biteCloseness(page) {
  let closest = 9;
  for (let b = 0; b < 3; b += 1) {
    await pressNext(page, 1);
    for (let i = 0; i < 14; i += 1) {
      await step(page, 120);
      const d = await kq(page, () => {
        const P = window.KQ.Game.S.player;
        const m = new window.THREE.Vector3();
        window.KQ.Figures.Reach.mouth(P.rig, m);
        const h = new window.THREE.Vector3();
        P.rig.holdR.getWorldPosition(h);
        return h.distanceTo(m);
      });
      closest = Math.min(closest, d);
    }
  }
  return closest;
}

/** The hero and prop state once the meal is over. */
const afterMeal = (page) =>
  kq(page, () => {
    const G = window.KQ.Game;
    const P = G.S.player;
    let props = 0;
    P.group.parent.children.forEach((c) => {
      if (c.name && c.name.indexOf("prop-") === 0 && c.visible) props += 1;
    });
    return {
      locked: P.locked,
      props,
      mode: G.Sit.debug().mode,
      post: typeof P.rig.post,
      open: G.EatFlow.open(),
    };
  });

for (const hero of ["boy", "dani"]) {
  test(`${hero}: walks to a stool, sits with the hips on the seat facing the table, eats and stands up`, async ({
    page,
  }) => {
    const errors = watch(page);
    await boot(page, hero);
    await sitToEat(page);
    const fit = await seatFit(page);
    expect(fit.mode).toBe("seated");
    expect(Math.abs(fit.thighGap), "hips rest on the seat top").toBeLessThan(0.03);
    expect(fit.off, "on the seat (scooted back to its backrest, clear of the table)").toBeLessThan(
      SCOOT,
    );
    expect(Math.abs(fit.faceErr), "facing the table centre").toBeLessThan(0.2);
    // PLAY-018: both heroes are humanoid now (the boy keeps his white gloves); the old toy boy is gone
    expect(fit.humanoid, "a humanoid body").toBe(true);
    // the dish rests on the table top, within reach, and a spoon is in the right hand
    await pressNext(page, 2); // wash, Bismillah -> the eating step
    const dish = await dishFit(page);
    expect(dish.n).toBeGreaterThanOrEqual(1);
    expect(Math.abs(dish.dishAbove), "dish on the tabletop").toBeLessThan(0.02);
    expect(dish.dishFromSeat).toBeLessThan(0.5);
    expect(dish.tool).toBe("spoon");
    const closest = await biteCloseness(page);
    expect(closest, "the spoon hand comes up to the mouth").toBeLessThan(0.12);
    // finish: Next on the last cards closes the stepper, the props are freed and the hero is free again
    await pressNext(page, 3);
    await step(page, 2200);
    const after = await afterMeal(page);
    expect(after).toMatchObject({ locked: false, mode: "idle", open: false });
    expect(after.props, "the dish and spoon are given back").toBe(0);
    expect(after.post).not.toBe("function");
    expect(errors).toEqual([]);
  });
}

test("a bench takes the hero down and up smoothly (never a snap), seat height true", async ({
  page,
}) => {
  await boot(page, "boy");
  await kq(page, () => window.__kq.teleport("hawker"));
  const r = await kq(page, () => {
    const G = window.KQ.Game;
    const P = G.S.player;
    const seat = G.Seats.claim(G.S.npcs.seats, P.pos.x, P.pos.z, 12, "hero");
    window.__kq.place(
      seat.x - Math.sin(seat.heading) * 0.9,
      seat.z - Math.cos(seat.heading) * 0.9,
      seat.heading,
      true,
    );
    G.Sit.down(G.Sit.spotFor(P, seat), "sit");
    const ys = [];
    for (let i = 0; i < 10; i += 1) {
      window.__kq.step(70, true);
      ys.push(P.pos.y);
    }
    return { ys, seatY: seat.y - window.KQ.Figures.seatDrop(P.rig) };
  });
  const jumps = r.ys.slice(1).map((y, i) => Math.abs(y - r.ys[i]));
  expect(Math.max(...jumps), "lowers over several frames, no single-frame snap").toBeLessThan(0.12);
  expect(r.ys.at(-1)).toBeCloseTo(r.seatY, 1);
  await kq(page, () => window.KQ.Game.Sit.up());
  await step(page, 900);
  expect(await kq(page, () => window.KQ.Game.S.player.locked)).toBe(false);
});

test("a neighbour who sits with food at the hawker eats a real meal at table height", async ({
  page,
}) => {
  await boot(page, "boy");
  await kq(page, () => window.__kq.setMinute(12 * 60 + 40));
  await kq(page, () => window.__kq.teleport("hawker"));
  let found = null;
  for (let i = 0; i < 20 && !found; i += 1) {
    await step(page, 2500);
    found = await kq(page, () => {
      const G = window.KQ.Game;
      const a = Object.values(G.S.npcs.agents).find((x) => x.dine);
      if (!a) return null;
      const dish = a.dine.dish;
      return {
        id: a.id,
        above: dish.position.y - a.seat.table.top,
        calls: window.__kq.stats().calls,
      };
    });
  }
  expect(found, "a seated neighbour has a meal").toBeTruthy();
  expect(Math.abs(found.above)).toBeLessThan(0.02);
  expect(found.calls).toBeLessThan(400);
});

/** Spawn a vehicle on the open car park, get in (skipping the scene) and let it roll a little. */
async function ride(page, kind, at = { x: -14, z: 30, heading: 0 }) {
  await kq(
    page,
    ([k, o]) => {
      const G = window.KQ.Game;
      const dz = k === "bike" ? 1.4 : 2.6;
      G.Vehicles.spawn({ kind: k, x: o.x, z: o.z, heading: o.heading, color: 0x2f6fb0 });
      window.__kq.place(o.x, o.z + dz, Math.PI, true);
      window.__kq.step(300, true);
      window.__kq.interact();
    },
    [kind, at],
  );
  for (
    let i = 0;
    i < 20 && !(await kq(page, () => window.KQ.Game.Vehicles.debug().mounted));
    i += 1
  )
    await step(page, 200);
  await step(page, 1200);
  await kq(page, () => window.__kq.input("up", true));
  await step(page, 800);
}

const handGaps = (page, kind) =>
  kq(
    page,
    (k) => {
      const G = window.KQ.Game;
      const T = window.THREE;
      const P = G.S.player;
      const v = G.Vehicles.byId(G.Vehicles.debug().mounted);
      const m = v.mesh;
      m.group.updateMatrixWorld(true);
      P.group.updateMatrixWorld(true);
      const out = {};
      const hold = (s) => P.rig["hold" + s].getWorldPosition(new T.Vector3());
      if (k === "bike") {
        [
          ["L", 1],
          ["R", -1],
        ].forEach(([s, side]) => {
          const grip = m.pivots[0].localToWorld(new T.Vector3(side * 0.26, 0.69, -0.15));
          out["hand" + s] = hold(s).distanceTo(grip);
        });
      } else {
        // from the middle of the hand to the rim, and how far round the rim it is
        const column = m.steering.parent;
        column.updateWorldMatrix(true, false);
        ["L", "R"].forEach((s) => {
          const p = column.worldToLocal(hold(s));
          out["hand" + s] = Math.hypot(Math.hypot(p.x, p.y) - m.spec.wheel.r, p.z);
          out["round" + s] = Math.atan2(p.y, p.x);
        });
      }
      out.post = typeof P.rig.post;
      return out;
    },
    kind,
  );

for (const hero of ["boy", "dani"]) {
  test(`${hero}: on a bicycle both hands are on the grips`, async ({ page }) => {
    const errors = watch(page);
    await boot(page, hero);
    await ride(page, "bike");
    const g = await handGaps(page, "bike");
    expect(g.post).toBe("function");
    expect(g.handL, "left hand on its grip").toBeLessThan(0.05);
    expect(g.handR, "right hand on its grip").toBeLessThan(0.05);
    expect(errors).toEqual([]);
  });

  test(`${hero}: in a car both hands are on the steering wheel and turn with it`, async ({
    page,
  }) => {
    const errors = watch(page);
    await boot(page, hero);
    await ride(page, "car");
    const straight = await handGaps(page, "car");
    expect(straight.handL).toBeLessThan(0.06);
    expect(straight.handR).toBeLessThan(0.06);
    await kq(page, () => window.__kq.input("left", true));
    await step(page, 700);
    const turned = await handGaps(page, "car");
    expect(turned.handL, "still on the rim while the wheel turns").toBeLessThan(0.06);
    expect(turned.handR).toBeLessThan(0.06);
    const round = (s) => Math.abs(turned["round" + s] - straight["round" + s]);
    expect(round("R"), "the hands went round with it").toBeGreaterThan(0.2);
    expect(errors).toEqual([]);
  });
}

/* ------------------------- wheels never pass a shrub row ------------------------- */

// The mulch strip under the shrubs at z 28.5..30 (x 11.8..28.8), beside the park path: drive north at it.
for (const kind of ["bike", "car"]) {
  test(`a ${kind} driven into a shrub row stops or slides, never passes`, async ({ page }) => {
    const errors = watch(page);
    await boot(page, "boy");
    await ride(page, kind, { x: 20, z: 31.2, heading: Math.PI });
    await kq(page, () => window.__kq.input("up", true));
    let minZ = 99;
    for (let i = 0; i < 24; i += 1) {
      await step(page, 250);
      const z = await kq(page, () => {
        const G = window.KQ.Game;
        return G.Vehicles.byId(G.Vehicles.debug().mounted).sim.z;
      });
      minZ = Math.min(minZ, z);
    }
    expect(minZ, "front stayed south of the shrub row").toBeGreaterThan(30);
    expect(errors).toEqual([]);
  });
}

/* ------------------------------ eating at home ------------------------------ */

/** Set the clock, go home (the whole lift trip at once) and let the family settle. */
async function goHomeAt(page, minute) {
  await kq(
    page,
    (m) => {
      window.__kq.setMinute(m);
      window.__kq.goHome({ instant: true });
    },
    minute,
  );
  for (let i = 0; i < 24; i += 1) await step(page, 250);
}

/** Where the family is and what they are doing. */
const family = (page) => kq(page, () => window.KQ.Game.HomeFamily.debug().members);

/** The props lying in the home's group (dishes, glasses, the Makkah sufra). */
const homeProps = (page) =>
  kq(page, () => {
    const g = window.KQ.Game.Home.home().group;
    return g.children.filter((c) => c.name.indexOf("prop-") === 0 && c.visible).map((c) => c.name);
  });

/** The closest the family member's right hand comes to their mouth over a while. */
const handToMouth = (page, id) =>
  kq(
    page,
    async (who) => {
      const m = window.KQ.Game.HomeFamily.members().find((x) => x.id === who);
      let best = 9;
      for (let i = 0; i < 60; i += 1) {
        window.__kq.step(150, true);
        const mouth = new window.THREE.Vector3();
        window.KQ.Figures.Reach.mouth(m.rig, mouth);
        const hand = m.rig.holdR.getWorldPosition(new window.THREE.Vector3());
        best = Math.min(best, hand.distanceTo(mouth));
      }
      return best;
    },
    id,
  );

/** Where the hero sits at the home table compared with the family's seats, and the food level. */
const joinState = (page) =>
  kq(page, () => {
    const G = window.KQ.Game;
    const P = G.S.player;
    const seat = G.EatFlow.debug().seat;
    const family = G.HomeFamily.debug().members.map((m) => m.seat && m.seat.x + "," + m.seat.z);
    return {
      seated: G.Sit.seated(),
      off: Math.hypot(P.pos.x - seat.x, P.pos.z - seat.z),
      mine: seat.x + "," + seat.z,
      family,
      food: G.S.sim.needs.hunger,
      pose: P.forcedPose,
      hipsAbove: P.rig.hips.getWorldPosition(new window.THREE.Vector3()).y - seat.y,
    };
  });

/** Put a hungry hero by the home table; the action list there. */
async function standByTable(page) {
  await kq(page, () => {
    const G = window.KQ.Game;
    const t = G.Home.home().spots.meal.table;
    G.Player.place(G.S.player, t.x - 2.0, t.z + 1.6, 0, () => 0);
    G.S.sim.needs.restore({ hunger: 30, energy: 80 });
  });
  await step(page, 300);
  return kq(page, () => window.__kq.state().targets.map((t) => t.id + ":" + t.label));
}

/** Press Eat and wait until the hero is seated. */
async function pressEat(page) {
  await kq(page, () => window.__kq.homeAct("home_eat"));
  for (let i = 0; i < 40 && !(await kq(page, () => window.KQ.Game.Sit.seated())); i += 1)
    await step(page, 250);
}

/** Is the hero free and no sit running? */
const heroFree = (page) =>
  kq(page, () => ({
    locked: window.KQ.Game.S.player.locked,
    mode: window.KQ.Game.Sit.debug().mode,
  }));

/**
 * Hip-joint height above the seat (m), measured at real stature (PLAY-018): cross-legged on the floor the adults
 * (Umm, Abu) sit with the joint 0.47 / 0.50 m up (a real hip joint is about a third of the body's height) and the
 * boy hero 0.33 m; on a chair the family's joints are at 0.09-0.11 m and the hero's at 0.09. Each ceiling is the
 * measured maximum plus a small margin, so a body that floats above its seat (the old 0.6 bug class) still fails;
 * the contact itself is measured by tests/kampung-quest-seating.spec.mjs.
 */
const FLOOR_HIPS_MAX = 0.55;
const HERO_FLOOR_HIPS_MAX = 0.38;
const CHAIR_HIPS_MAX = 0.16;

const HOMES = [
  {
    name: "kampung flat",
    region: false,
    ids: ["home_ibu", "home_ayah", "home_adik"],
    floor: false,
  },
  { name: "Makkah majlis", region: true, ids: ["home_umm", "home_abu"], floor: true },
];

for (const h of HOMES) {
  test(`${h.name}: at breakfast the family sits on its own seats and eats with props`, async ({
    page,
  }) => {
    const errors = watch(page);
    await boot(page, "boy", h.region);
    await goHomeAt(page, 7 * 60 + 15);
    const people = await family(page);
    expect(people.map((p) => p.id)).toEqual(h.ids);
    for (const p of people) {
      expect(p.eating, p.id + " eats").toBe(true);
      expect(p.seat, p.id + " has a seat").not.toBeNull();
      expect(
        Math.hypot(p.x - p.seat.x, p.z - p.seat.z),
        p.id + " on the seat (scooted back to its backrest)",
      ).toBeLessThan(SCOOT);
      expect(p.hips - p.seat.y, p.id + " hips on the seat").toBeGreaterThan(-0.02);
      expect(p.hips - p.seat.y, p.id + " hips on the seat").toBeLessThan(
        h.floor ? FLOOR_HIPS_MAX : CHAIR_HIPS_MAX,
      );
      expect(p.pose).toBe(h.floor ? "sit_cross" : "sit");
    }
    const props = await homeProps(page);
    expect(
      props.filter((n) => n !== "prop-spoon" && n !== "prop-morsel").length,
    ).toBeGreaterThanOrEqual(h.ids.length * 2);
    expect(await handToMouth(page, h.ids[0]), "the right hand reaches the mouth").toBeLessThan(
      0.15,
    );
    expect(errors).toEqual([]);
  });

  test(`${h.name}: Eat sits the hero at a free place beside the family, fills food, then stands up`, async ({
    page,
  }) => {
    const errors = watch(page);
    await boot(page, "boy", h.region);
    await goHomeAt(page, 7 * 60 + 15);
    const targets = await standByTable(page);
    expect(targets[0]).toBe("home_eat:Eat");
    await pressEat(page);
    const at = await joinState(page);
    expect(at.seated).toBe(true);
    expect(at.off).toBeLessThan(SCOOT);
    expect(at.family, "a free place, not a family seat").not.toContain(at.mine);
    expect(at.food, "the home meal fills Food").toBeGreaterThan(60);
    expect(at.hipsAbove, "the hero's hips rest on the seat").toBeGreaterThan(-0.02);
    expect(at.hipsAbove, "and not high above it").toBeLessThan(
      h.floor ? HERO_FLOOR_HIPS_MAX : CHAIR_HIPS_MAX,
    );
    expect(at.pose).toBe(h.floor ? "sit_cross" : "sit");
    if (h.region) expect((await homeProps(page)).sort()).toContain("prop-sufra");
    await pressNext(page, 2);
    await pressNext(page, 1);
    await step(page, 600);
    const dish = await homeProps(page);
    expect(dish.length, "the dish and the side pieces are on the table").toBeGreaterThanOrEqual(3);
    await pressNext(page, 4);
    await step(page, 2200);
    const after = await heroFree(page);
    expect(after).toEqual({ locked: false, mode: "idle" });
    const left = (await homeProps(page)).filter((n) => n !== "prop-spoon" && n !== "prop-morsel");
    expect(left.length, "only the family's own meal is still laid").toBeLessThanOrEqual(
      h.ids.length * 3 + (h.region ? 3 : 1),
    );
    expect(errors).toEqual([]);
  });

  test(`${h.name}: the family walks to the table when a meal starts, and Say hi gets the salaam`, async ({
    page,
  }) => {
    const errors = watch(page);
    await boot(page, "boy", h.region);
    await goHomeAt(page, 6 * 60 + 30);
    expect((await family(page)).some((p) => p.eating)).toBe(false);
    await kq(page, () => window.__kq.setMinute(7 * 60 + 5));
    let walked = false;
    for (let i = 0; i < 160; i += 1) {
      await step(page, 250);
      const ps = await family(page);
      walked = walked || ps.some((p) => p.walking);
      if (ps.every((p) => p.eating)) break;
    }
    expect(walked, "someone walked over").toBe(true);
    expect(JSON.stringify(await family(page))).not.toContain('"eating":false');
    await kq(page, () => {
      const G = window.KQ.Game;
      const m = G.HomeFamily.members()[0];
      G.Player.place(G.S.player, m.x, m.z - 1.2, 0, () => 0);
      window.__kq.step(200, true);
      G.Interact.activate(G.Interact.find().find((t) => t.kind === "hi"));
    });
    await step(page, 400);
    const hi = await kq(page, () => window.__kq.hi().last);
    expect(hi && hi.id).toBe(h.ids[0]);
    expect(hi.hero).toBe("Assalamualaikum!");
    expect(errors).toEqual([]);
  });
}
