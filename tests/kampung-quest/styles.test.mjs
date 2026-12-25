// Two style sheets of the game with an animation of the same name: the later one silently wins for both, and cards of
// the other sheet fly off the screen (PLAY-035: the party's pop and the toasts' pop).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const DIR = new URL("../../games/kampung-quest/", import.meta.url);

test("no two animations of the game share a name", () => {
  const names = readdirSync(DIR)
    .filter((f) => f.endsWith(".css"))
    .flatMap((f) => [...readFileSync(new URL(f, DIR), "utf8").matchAll(/@keyframes\s+([\w-]+)/g)])
    .map((m) => m[1]);
  assert.ok(names.length > 5);
  assert.deepEqual(
    names.filter((n, i) => names.indexOf(n) !== i),
    [],
  );
});
