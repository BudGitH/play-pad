// Unit tests for the mad moments of the roosters and geese (KQ.Sim.FlockFits, PLAY-049): run with `npm run test:kq`.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./load-sim.mjs";

const { FlockFits: Fits, FlockMove: M } = loadSim(["flock-fits", "flock-move"]).Sim;
const DT = 1 / 30;

/** A gang of n round a hero who moves at v, for `secs`; `each(bird)` sees every bird of every step. */
function gang(n, v, secs, each, more) {
  const now = {
    mode: "chase",
    hero: { x: 0, z: 0, h: 0, v },
    zones: [],
    people: [],
    clear: () => true,
    solid: () => {},
    ...more,
  };
  const W = M.create();
  for (let i = 0; i < n; i += 1) {
    const at = { x: 3 * Math.sin(i), z: 3 * Math.cos(i), h: i };
    W.birds.push(M.bird(i, i % 2 ? "goose" : "rooster", 0.8, at, (i * 0.618) % 1));
  }
  for (let t = 0; t < secs; t += DT) {
    now.hero.z += v * DT;
    M.step(W, DT, now);
    W.birds.forEach((b) => each(b, now));
  }
}

/** The fits seen and the share of the time in one. */
function seen(n, v, more) {
  const names = new Set();
  let [all, mad] = [0, 0];
  gang(n, v, 30, (b) => {
    all += 1;
    if (!b.fit) return;
    mad += 1;
    names.add(b.fit.name);
  }, more); // prettier-ignore
  return { names: [...names].sort(), share: mad / all };
}

const menu = (k) => [...new Set(Fits.MENU[k])].sort();

test("round a hero who stands, behind one who runs and at a gate they do all that is on the menu, and nothing else", () => {
  assert.deepEqual(seen(12, 0).names, menu("stand"));
  assert.deepEqual(seen(12, 5).names, menu("flee"));
  const gate = { mode: "wait", gate: { x: 0, z: 0, h: 0, w: 6 } };
  assert.deepEqual(seen(12, 0, gate).names, menu("gate"));
});

test("the more there are, the madder they get", () => {
  assert.ok(Fits.rage(2) < Fits.rage(8) && Fits.rage(8) < Fits.rage(24));
  assert.equal(Fits.rage(24), 1);
  const [few, many] = [seen(2, 0).share, seen(24, 0).share];
  assert.ok(many > few + 0.15, `few ${few}, many ${many}`);
  assert.ok(many > 0.6, `most of the time: ${many}`);
});

test("they jump off the ground, come down again, and never under it", () => {
  let [top, down] = [0, 0];
  gang(12, 0, 20, (b) => {
    const up = b.up || 0;
    assert.ok(up >= 0);
    top = Math.max(top, up);
    if (!up) down += 1;
  });
  assert.ok(top > 0.4 && top < 1, `highest ${top}`);
  assert.ok(down > 0);
});

test("a dash takes them past the hero to the other side", () => {
  let crossed = 0;
  const from = new Map();
  gang(8, 0, 30, (b, now) => {
    if (!b.fit || b.fit.name !== "dash") return from.delete(b.id);
    if (!from.has(b.id)) from.set(b.id, { x: b.x - now.hero.x, z: b.z - now.hero.z });
    const s = from.get(b.id);
    if (s.x * (b.x - now.hero.x) + s.z * (b.z - now.hero.z) < 0) crossed += 1;
    return true;
  });
  assert.ok(crossed > 20);
});

test("no mad moments while they stare, leave, or a scene has the hero", () => {
  for (const more of [{ mode: "warn" }, { mode: "leave" }, { hold: true }, { calm: true }])
    gang(4, 0, 6, (b) => assert.ok(!b.fit && !b.mad), more);
});
