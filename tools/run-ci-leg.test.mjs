// Unit tests for tools/run-ci-leg.mjs: a leg reports every step, whatever happened before it. Run: npm run test:tools
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { runLeg } from "./run-ci-leg.mjs";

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
