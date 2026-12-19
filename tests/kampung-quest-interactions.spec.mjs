// Kampung Quest, interactions round: sitting, eating, bicycle and car feel like a person doing them.
//   - sitting: the hero walks to the back of the stool, lowers onto it (hips on the seat top, facing the table,
//     centred on the seat, no snap) and stands up again to a free hero (Lego boy and the humanoid Dani);
//   - eating: a dish rests ON the table top within reach, a spoon is in the right hand, bites bring the hand to
//     the mouth, and the props are freed at the end; a neighbour at the hawker eats the same way;
//   - bicycle: both hands on the grips, feet on the pedals; car: both hands on the wheel rim.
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

async function boot(page, hero) {
  await page.goto(BASE + (hero ? "&hero=" + hero : ""));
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
const seatFit = (page) =>
  kq(page, () => {
    const G = window.KQ.Game;
    const P = G.S.player;
    const d = P.rig.dims;
    const seat = G.EatFlow.debug().seat;
    const v = new window.THREE.Vector3();
    P.rig.legL.getWorldPosition(v);
    const yaw = Math.atan2(Math.sin(P.heading - seat.heading), Math.cos(P.heading - seat.heading));
    const tc = seat.table;
    const toTable = Math.atan2(tc.x - P.pos.x, tc.z - P.pos.z);
    const faceErr = Math.atan2(Math.sin(P.heading - toTable), Math.cos(P.heading - toTable));
    return {
      mode: G.Sit.debug().mode,
      thighGap: v.y - (d.legD / 2) * d.scale - seat.y,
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
    expect(fit.off, "centred on the seat").toBeLessThan(0.05);
    expect(Math.abs(fit.faceErr), "facing the table centre").toBeLessThan(0.2);
    expect(fit.humanoid).toBe(hero === "dani");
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
async function ride(page, kind) {
  await kq(
    page,
    (k) => {
      const G = window.KQ.Game;
      G.Vehicles.spawn({ kind: k, x: -14, z: 30, heading: 0, color: 0x2f6fb0 });
      window.__kq.place(-14, k === "bike" ? 31.4 : 32.6, Math.PI, true);
      window.__kq.step(300, true);
      window.__kq.interact();
    },
    kind,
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
        m.steering.updateWorldMatrix(true, false);
        [
          ["L", 1],
          ["R", -1],
        ].forEach(([s, side]) => {
          const a = Math.PI / 2 - side * 0.5;
          const rim = m.steering.localToWorld(
            new T.Vector3(Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0),
          );
          out["hand" + s] = hold(s).distanceTo(rim);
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
    expect(errors).toEqual([]);
  });
}
