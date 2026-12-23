// The Gelam Bay boat's course (KQ.Sim.BayLoop): on the water all the way, and back at the berth at the end.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const { at, length } = loadSim().Sim.BayLoop;
const steps = Array.from({ length: 401 }, (_, i) => at(i / 400));

/** The corners of the 12 x 3.5 m hull at a pose. */
function hull({ x, z, heading }) {
  const f = [Math.sin(heading), Math.cos(heading)];
  const s = [f[1], -f[0]];
  return [6, -6].flatMap((a) =>
    [1.75, -1.75].map((b) => [x + f[0] * a + s[0] * b, z + f[1] * a + s[1] * b]),
  );
}

test("the boat ends where it began, pointing the same way", () => {
  const [a, b] = [at(0), at(1)];
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.01);
  assert.ok(Math.abs(Math.cos(a.heading) - Math.cos(b.heading)) < 1e-6);
  assert.ok(Math.abs(Math.sin(a.heading) - Math.sin(b.heading)) < 1e-6);
});

test("the hull stays on the water: off the quay, the road bridge, the jetty, the moored boats and the far shore", () => {
  for (const p of steps)
    for (const [x, z] of hull(p)) {
      assert.ok(x > 344.3, "quay at " + x);
      assert.ok(x < 472, "far shore at " + x);
      assert.ok(z > 6.6, "road bridge at " + z);
      assert.ok(!(x < 356.2 && z > 14.1), `jetty / moored boats at ${x}, ${z}`);
    }
});

test("it moves smoothly: no jump, no spin, and it is long enough to be a ride", () => {
  assert.ok(length > 180, "length " + length);
  for (let i = 1; i < steps.length; i += 1) {
    const [a, b] = [steps[i - 1], steps[i]];
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1.3, "jump at " + i);
    assert.ok(Math.abs(a.heading - b.heading) < 0.12, "spin at " + i);
  }
});
