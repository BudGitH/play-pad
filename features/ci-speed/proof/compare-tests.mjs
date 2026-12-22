// Proof for features/ci-speed: the same tests run in CI before and after the legs were regrouped.
//   before = every npm script the old workflows ran, read from package.json at the base commit
//   after  = every step a PR runs in tools/ci-legs.mjs (the nightly-only legs are left out)
// Both are listed by Playwright itself from the spec files in this checkout. Writes tests-before.txt and
// tests-after.txt beside this file (sorted, one "file › title" a line, a test that runs twice appears twice),
// then prints the difference. Exit 1 unless it is exactly the missions spec's second run being gone.
// tests-nightly.txt lists what the nightly-only legs run on top; it takes no part in the comparison.
//
// Usage: node features/ci-speed/proof/compare-tests.mjs [base commit]
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ALL_LEGS, isNightly } from "../../../tools/ci-legs.mjs";
import { listLegTests, listTests } from "../../../tools/check-ci-legs.mjs";

const BASE = process.argv[2] ?? "cf27f47";
const HERE = import.meta.dirname;
const MISSIONS = "kampung-quest-missions.spec.mjs › ";

/** A file's text at the base commit. */
const atBase = (file) => execFileSync("git", ["show", `${BASE}:${file}`], { encoding: "utf8" });

/** The tests and probe scripts the two old workflows ran, one entry per run. */
async function before() {
  const yaml = atBase(".github/workflows/ci.yml") + atBase(".github/workflows/probes.yml");
  const { scripts } = JSON.parse(atBase("package.json"));
  const names = [];
  for (const [, script] of yaml.matchAll(/run: npm run ((?:smoke|perf)\S*)/g))
    names.push(...(await listTests(scripts[script].split(/\s+/).slice(1))));
  const probes = yaml.matchAll(/^\s+(?:run: )?node ((?:tests|features)\/\S+\.mjs)/gm);
  return [...names, ...[...probes].map(([, file]) => file)];
}

/** The tests and probe scripts some legs of the manifest run, one entry per run. */
async function runsOf(legs) {
  const scripts = legs.flatMap((leg) => leg.steps).flatMap((step) => step.script ?? []);
  return [...(await listLegTests(legs)), ...scripts];
}

/** What is left of `from` once each entry of `take` is removed once. */
function minus(from, take) {
  const rest = [...from];
  for (const name of take) {
    const at = rest.indexOf(name);
    if (at >= 0) rest.splice(at, 1);
  }
  return rest;
}

const was = (await before()).sort();
const now = (await runsOf(ALL_LEGS.filter((leg) => !isNightly(leg)))).sort();
const nightly = (await runsOf(ALL_LEGS.filter(isNightly))).sort();
writeFileSync(join(HERE, "tests-before.txt"), was.join("\n") + "\n");
writeFileSync(join(HERE, "tests-after.txt"), now.join("\n") + "\n");
writeFileSync(join(HERE, "tests-nightly.txt"), nightly.join("\n") + "\n");
const gone = minus(was, now);
const added = minus(now, was);
console.log(`before: ${was.length} runs (${new Set(was).size} different)`);
console.log(`after:  ${now.length} runs (${new Set(now).size} different)`);
console.log(`nightly only: ${nightly.length} runs`);
for (const name of gone) console.log(`- ${name}`);
for (const name of added) console.log(`+ ${name}`);
const asExpected =
  !added.length && gone.every((name) => name.startsWith(MISSIONS) && now.includes(name));
console.log(
  asExpected ? "OK: only the missions spec's second run is gone" : "NOT the expected difference",
);
process.exitCode = asExpected ? 0 : 1;
