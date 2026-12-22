// Unit tests for tools/run-ci-leg.mjs: a leg reports every step, whatever happened before it, and the job matrix of
// a manual run holds what its inputs ask for. Run: npm run test:tools
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { LEGS, legsFor } from "./ci-legs.mjs";
import { jobMatrix, runLeg } from "./run-ci-leg.mjs";

/** Listen on a free port, as a server of another checkout would. Returns: Promise of { port, close }. */
function occupyPort() {
  const server = createServer((_request, response) => response.end("not this checkout"));
  return new Promise((done) => {
    server.listen(0, () => done({ port: server.address().port, close: () => server.close() }));
  });
}

test("a server that cannot start fails its step, and the leg's later steps still run", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "run-ci-leg-"));
  const { port, close } = await occupyPort();
  const portBefore = process.env.PW_PORT;
  t.after(() => {
    close();
    rmSync(dir, { recursive: true, force: true });
    if (portBefore === undefined) delete process.env.PW_PORT;
    else process.env.PW_PORT = portBefore;
  });
  process.env.PW_PORT = String(port);
  const probe = (name) => {
    const [script, mark] = [join(dir, `${name}.mjs`), join(dir, `${name}.ran`)];
    const text = `import { writeFileSync } from "node:fs"; writeFileSync(${JSON.stringify(mark)}, "");`;
    writeFileSync(script, text);
    return { step: { script, seconds: 1 }, ran: () => existsSync(mark) };
  };
  const [first, second] = [probe("first"), probe("second")];
  const steps = [{ ...first.step, needsServer: true }, second.step];
  assert.equal(await runLeg({ id: "test", steps }), 1);
  assert.equal(first.ran(), false, "the probe must not test another checkout's files");
  assert.equal(second.ran(), true);
});

test("without inputs every event gets its legs, with no extra fields", () => {
  for (const event of ["pull_request", "push", "schedule", "workflow_dispatch"]) {
    const expected = legsFor(event).map(({ id, name, workers = 1 }) => ({ id, name, workers }));
    // As JSON: the workflow reads the text, so the order of the fields counts too.
    for (const inputs of [[], ["", ""], ["", "1"]])
      assert.equal(JSON.stringify(jobMatrix(event, ...inputs)), JSON.stringify(expected));
  }
});

test("a leg input starts that leg only; one copy looks like the normal job", () => {
  const { id, name } = LEGS[0];
  for (const repeat of [undefined, "", "1"])
    assert.deepEqual(jobMatrix("workflow_dispatch", id, repeat), [{ id, name, workers: 1 }]);
});

test("copies of a leg have their own job name and artifact suffix", () => {
  const { id, name } = LEGS.find((leg) => leg.id === "stride");
  const jobs = jobMatrix("workflow_dispatch", id, "20");
  assert.equal(jobs.length, 20);
  assert.ok(jobs.every((job) => job.id === id && job.workers === 1));
  assert.equal(jobs[2].name, `${name} (3/20)`);
  assert.equal(jobs[2].suffix, "-3");
  for (const key of ["name", "suffix"]) assert.equal(new Set(jobs.map((job) => job[key])).size, 20);
});

test("an unknown leg fails and lists the legs; so does `smoke`, which is not a probes.yml leg", () => {
  for (const leg of ["strid", "smoke", "x\n::error::y"])
    assert.throws(
      () => jobMatrix("workflow_dispatch", leg, "1"),
      /^Error: Unknown leg ".*"\. Legs: hud-clutter, /,
    );
});

test("a repeat out of range, not whole, or without a leg fails", () => {
  for (const repeat of ["0", "21", "-1", "2.5", "ten", " 3", "1e1"])
    assert.throws(
      () => jobMatrix("workflow_dispatch", "stride", repeat),
      /whole number from 1 to 20/,
    );
  assert.throws(() => jobMatrix("workflow_dispatch", "", "3"), /repeat needs a leg/);
});
