// The rhythm of a counter (KQ.Sim.Service): customers never share a place, move up one by one, always come back to the
// same table, and the cook and the till do what the customer in front of them needs, second by second.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const S = loadSim().Sim.Service;
/** Every quarter second of one step. */
const seconds = Array.from({ length: S.STEP * 4 }, (_, i) => i / 4);

test("everybody has a place of their own at every moment", () => {
  for (let n = 3; n <= 6; n += 1)
    for (let clock = 0; clock < S.STEP * 14; clock += 3.7) {
      const places = Array.from({ length: n }, (_, k) => S.place(clock, k, n).i);
      assert.equal(new Set(places).size, n, `n ${n} at ${clock}`);
    }
});

test("a customer moves up one place a step and does whole rounds", () => {
  const at = (step) => S.place(step * S.STEP + 0.5, 2, 5);
  assert.equal(at(0).i, 2);
  assert.equal(at(1).i, 3);
  assert.equal(at(3).i, 0);
  assert.equal(at(3).round, at(0).round + 1);
  assert.ok(Math.abs(at(4).t - 0.5) < 1e-9);
});

test("a walk through points keeps its speed, faces ahead and stops at the end", () => {
  const path = [
    { x: 0, z: 0 },
    { x: 3, z: 0 },
    { x: 3, z: 4 },
  ];
  assert.equal(S.length(path), 7);
  const half = S.along(path, 3);
  assert.deepEqual([half.x, half.z, half.done], [3, 0, false]);
  assert.ok(Math.abs(S.along(path, 1).heading - Math.PI / 2) < 1e-9, "east first");
  const on = S.along(path, 5);
  assert.deepEqual([on.x, on.z], [3, 2]);
  assert.ok(Math.abs(on.heading) < 1e-9, "then south");
  const end = S.along(path, 50);
  assert.deepEqual([end.x, end.z, end.done], [3, 4, true]);
});

test("the customer orders before paying, and takes the food last", () => {
  const order = seconds.map((t) => S.customer(t)).filter((v, i, a) => v !== a[i - 1]);
  assert.deepEqual(order, ["wait", "order", "pay", "watch", "take"]);
});

test("the till takes the money while the customer pays, and serves when they take the food", () => {
  seconds.forEach((t) => {
    if (S.customer(t) === "take") assert.ok(["serve", "nod"].includes(S.till(t, true)), `at ${t}`);
    if (S.till(t, true) === "cashier")
      assert.ok(["pay", "watch"].includes(S.customer(t)), `at ${t}`);
  });
  const idle = new Set(seconds.map((t) => S.till(t, false)));
  assert.ok(!idle.has("serve") && !idle.has("cashier"), "nobody is served when nobody is there");
});

test("the cook is at the till exactly when needed, never jumps, and cooks the rest of the time", () => {
  [true, false].forEach((alone) => {
    const far = alone ? 1.65 : 0.8;
    let last = S.cook(0, true, far, alone).u;
    let cooking = 0;
    for (let i = 0; i < 2 * S.STEP * 20; i += 1) {
      const t = (i / 20) % S.STEP; // two rounds: from the end of one into the next as well
      const c = S.cook(t, true, far, alone);
      assert.ok(c.u >= 0 && c.u <= 1, "between the stove and the till");
      assert.ok(Math.abs(c.u - last) * far <= S.WALK * 0.05 + 1e-6, `no jump at ${t.toFixed(2)}`);
      last = c.u;
      if (c.what === "cook") cooking += 0.05;
      if (alone && S.customer(t) === "take" && t < 12)
        assert.ok(c.u > 0.98, "at the till to serve");
    }
    assert.ok(cooking > (alone ? 2 : 14), `cooks for ${cooking.toFixed(1)} s`);
  });
  assert.equal(
    S.cook(8, false, 1.4, true).what,
    "cook",
    "nobody at the counter: back to the stove",
  );
});

test("somebody in a shop looks along the shelves, takes something in hand and moves on", () => {
  const seen = seconds.map((t) => S.browser(t)).filter((v, i, a) => v !== a[i - 1]);
  assert.deepEqual(seen, ["look", "browse", "look", "pick", "look"]);
});
