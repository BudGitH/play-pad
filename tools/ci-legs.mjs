// CI leg manifest: the ONE list of which browser spec / probe script runs in which CI job. Dev-only; never shipped.
//
// WHO READS IT: `tools/run-ci-leg.mjs` (runs a leg; prints the job matrix for `.github/workflows/probes.yml`; the
//   `smoke` leg is the `smoke` job of `ci.yml`) and `tools/check-ci-legs.mjs` (part of `npm run check`: every test
//   in exactly one leg, every file exists, no leg over MAX_LEG_SECONDS).
//
// ADD A SPEC: put it in the leg with the most room, with its CI seconds. Not measured yet? Run it locally and
//   multiply by 1.5. `node tools/run-ci-leg.mjs --table` shows every leg's total.
//
// NUMBERS: seconds on a runner of average speed, one Playwright worker. GitHub's runners differ by 0.72x to 1.35x per
//   job, so each number is the mean of two green runs (Probes 51036933950 and 51048044861) after dividing by the speed
//   of the runner it ran on (features/ci-speed/proof/timings-normalised.json). A real leg takes 0.7 to 1.35 times
//   its total. The `smoke` leg is not in those runs: its number is from one run, as measured.
//
// REBALANCE: `npm run ci:rebalance -- <run id> <run id>` works the numbers out again and proposes legs. Never do it
//   from one run, and not for differences under ~10 %.
//
// NIGHTLY ONLY: a leg with `when: "nightly"` runs on the schedule and on manual runs, never on a PR or a push to
//   main (`legsFor`). A test belongs in a PR leg unless the owner decides it is not worth PR time.
//
// SPLIT FILES: a spec too long for one leg is divided by title (`grep` / `grepInvert`). The last part is always the
//   `grepInvert` of the others, so a new test lands somewhere by itself. Cut only between describe blocks: the
//   "(one shared page)" blocks of the AC spec are serial and hand one booted page from test to test.
//   The parts depend on test TITLES (AC_SHARED, AC_BOOT, "HUD layout "). Renaming a test can move it to the last part
//   (`budget` for the AC spec) without any check failing, because it still runs once. The `seconds` do not follow:
//   after a rename, look at the parts and correct them.

/** A leg's budget on an average runner. Setup and clean-up add ~0.7 min: under 11 minutes, or 14.2 on a 1.35x one. */
export const MAX_LEG_SECONDS = 600;

/** Spec files deliberately in no leg: `{ spec: reason }`. The check fails on any other spec that is left out. */
export const NOT_IN_CI = {};

/** Single tests ("file › describe › title") that run in no leg although their spec does. Say why beside each. */
export const TESTS_NOT_IN_CI = [];

const AC = "tests/kampung-quest-ac.spec.mjs";
const MOBILE = "tests/kampung-quest-mobile.spec.mjs";
const AC_SHARED = "one shared page";
const AC_BOOT = "AC-1 boots|AC-13 save|AC-15 accessibility|RISK2-02|AC-16 a hidden tab";

/** A step that runs whole Kampung Quest specs: `{ area: seconds }`, area = the name after `kampung-quest-`. */
const kq = (areas) => ({
  project: "kampung-quest",
  specs: Object.keys(areas).map((area) => `tests/kampung-quest-${area}.spec.mjs`),
  seconds: Object.values(areas).reduce((sum, s) => sum + s, 0),
});

/** A step that runs only the `@slow` tests of whole Kampung Quest specs; their other tests are in PR legs. */
const kqSlow = (areas) => ({ ...kq(areas), slow: true });

/** A step that runs one named part of a long Kampung Quest spec, picked by title. */
const part = (spec, name, seconds, filter) => ({
  project: "kampung-quest",
  specs: [spec],
  part: name,
  seconds,
  ...filter,
});

/** A step that runs a stand-alone probe script (`needsServer`: start tools/serve.mjs around it). */
const probe = (script, seconds, extra = {}) => ({ script, seconds, ...extra });

/** The `smoke` job of ci.yml: the hub, every game's smoke test and the other games' specs. A required check. */
export const SMOKE_LEG = {
  id: "smoke",
  name: "smoke",
  steps: [
    {
      project: "core",
      seconds: 476,
      specs: [
        "tests/brick-buddies-help.spec.mjs",
        "tests/brick-buddies-v2.spec.mjs",
        "tests/smoke.spec.mjs",
        "tests/sparkle-salon-v2.spec.mjs",
        "tests/viewport-fit.spec.mjs",
      ],
    },
  ],
};

/**
 * The legs of probes.yml, one job each. `workers` (optional, default 1) sets PW_WORKERS for that leg only: a trial
 * switch, because software-GL specs have timed out when two browsers shared a runner (docs/findings-ledger.md).
 * `when: "nightly"` (optional) keeps a leg off PRs and pushes to main.
 */
export const LEGS = [
  {
    id: "hud-clutter",
    name: "KQ HUD clutter, iPad, MRT",
    steps: [kq({ "hud-clutter": 404, ipad: 90, "quality-mrt": 37 })],
  },
  {
    id: "ac-boot",
    name: "KQ AC: boot, saves, pause, a11y; homes, villagers, hero kit",
    steps: [
      part(AC, "boot", 203, { grep: AC_BOOT }),
      // villagers and hero-kit: local seconds x 1.5 (2026-12-22), not measured in CI yet
      kq({ homes: 200, "hero-kit": 36, villagers: 70, figures: 22 }),
    ],
  },
  {
    id: "vehicles",
    name: "KQ every vehicle, crowd, hero",
    steps: [
      kq({
        "vehicles-all": 203,
        crowd: 194,
        hero: 104,
        "quality-wardrobe": 29,
        "wardrobe-variety": 60,
      }),
    ],
  },
  {
    id: "vehicle-models",
    name: "KQ traced vehicles: fit, driving, colours, bus, rig",
    // vehicle-models and bus-model: local seconds x 1.5 (2026-12-23), not measured in CI yet
    steps: [kq({ "vehicle-models": 400, "bus-model": 110, "vehicle-rig": 15 })],
  },
  {
    id: "wardrobe",
    name: "KQ wardrobe, missions, phone quality, seating",
    steps: [kq({ wardrobe: 299, missions: 129, "quality-phone": 66, seating: 45 })],
  },
  {
    id: "tawaf",
    name: "KQ guided tawaf, walkable, vehicle life",
    steps: [kq({ "tawaf-guide": 282, walkable: 153, "vehicle-life": 74, "life-holy": 20 })],
  },
  {
    id: "phone-portrait",
    name: "KQ Phone: portrait HUD; interactions, wudu water, family",
    steps: [
      part(MOBILE, "portrait", 202, {
        grep: "HUD layout ",
        grepInvert: "HUD layout .*landscape",
      }),
      kq({ interactions: 210, "wudu-water": 80, "quality-family": 37 }),
    ],
  },
  {
    id: "salon",
    name: "Sparkle Salon; KQ rituals, parked vehicles",
    steps: [
      probe("features/sparkle-salon/probe.mjs", 139), // starts its own server on :5601
      kq({ rituals: 365, "vehicles-ground": 39 }),
    ],
  },
  {
    id: "stride",
    name: "Sunset Stride; KQ frame time, looks",
    steps: [
      probe("tests/probes/stride-probe.mjs", 344, { needsServer: true }),
      // The 4x-throttle frame probe measures CPU time, so it is a step of its own: nothing runs beside it.
      // Seconds: 19 CI jobs with both tests (runs 51117725630, 51124237765) took 133 to 260 s, mean 197 s.
      part(AC, "slow", 195, { slow: true }),
      kq({ looks: 39 }),
    ],
  },
  {
    id: "phone-landscape",
    name: "KQ Phone: landscape HUD; Dani, voices",
    steps: [
      part(MOBILE, "landscape", 299, { grep: "HUD layout .*landscape" }),
      kq({ "dani-v2": 139, voice: 66, "haramain-outskirts": 24 }),
    ],
  },
  {
    id: "buddies",
    name: "Brick Buddies; KQ collision, Dani default",
    steps: [
      probe("features/brick-buddies/probe.mjs", 174), // starts its own server on :5602
      kq({ collision: 215, "dani-default": 180 }),
    ],
  },
  {
    id: "prayer",
    name: "KQ prayer, prayer mat, ambience, helmets",
    // helmets: local seconds x 1.5 (2026-12-23), not measured in CI yet
    steps: [kq({ prayer: 272, "prayer-mat": 154, ambience: 76, helmets: 90 })],
  },
  {
    id: "ac-budget",
    name: "KQ AC: draw budget, errand, slow device; scale",
    steps: [
      part(AC, "budget", 452, { grepInvert: `${AC_SHARED}|${AC_BOOT}` }),
      kq({ "quality-scale": 59 }),
    ],
  },
  {
    id: "effects",
    name: "KQ extra effects",
    // local seconds x 1.5 (2026-12-31), not measured in CI yet
    steps: [kq({ "extra-effects": 600 })],
  },
  {
    id: "actions",
    name: "KQ actions, Haramain, interiors",
    steps: [kq({ actions: 384, "haramain-world": 130, "quality-interiors": 10 })],
  },
  {
    id: "greetings",
    name: "KQ greetings, mounts, characters, grounding",
    steps: [kq({ greetings: 243, mounts: 159, characters: 82, "quality-grounding": 40 })],
  },
  {
    id: "life",
    name: "KQ town life, cards, stores, town centre",
    steps: [kq({ life: 237, cards: 164, stores: 123, "world-sg": 25 })],
  },
  {
    id: "camera",
    name: "KQ camera, map, HUD move, cool phone",
    // cool-phone: 47 s in CI (2027-01-02) + the street events, 12 s x 1.5 locally
    steps: [kq({ camera: 245, map: 159, "hud-move": 119, "cool-phone": 65 })],
  },
  {
    id: "ac-shared",
    name: "KQ AC: world and play; phone touch, vehicles",
    steps: [
      part(AC, "shared", 168, { grep: AC_SHARED }),
      part(MOBILE, "touch", 215, { grepInvert: "HUD layout " }),
      kq({ vehicles: 132, "crowd-model": 17 }),
    ],
  },
  {
    id: "environment",
    name: "KQ new environment: models, new districts, shops, playgrounds",
    // local seconds x 1.5 (2026-12-24), not measured in CI yet
    steps: [kq({ shops: 310, environment: 150, playground: 117 })],
  },
  {
    id: "visits",
    name: "KQ visits: the clinic, every shop; menus at every size, the way there",
    // local seconds x 1.5 (2026-12-24), not measured in CI yet
    // menus, navigation and missions-go: local seconds x 1.5 (2026-12-25), not measured in CI yet
    steps: [kq({ visits: 170, clinic: 60, menus: 130, navigation: 130, "missions-go": 100 })],
  },
  {
    id: "towns",
    name: "KQ the new towns; the lift and the home; the published copy",
    // local seconds x 1.5 (2026-12-25), not measured in CI yet
    steps: [kq({ taif: 90, pasir: 150, lift: 90, "home-play": 130, published: 115 })],
  },
  {
    id: "startup",
    name: "KQ start-up, what a frame draws, the flock",
    // 166 s in CI for the first six start-up tests (2026-12-25); four more since (PLAY-041), estimated.
    steps: [kq({ startup: 270, "draw-list": 230, flock: 75 })], // the last two: local seconds x 1.5, not measured in CI yet
  },
  {
    id: "camera-scenes",
    name: "KQ camera in scenes, mosque, night",
    steps: [kq({ "camera-scenes": 350, mosque: 125, "night-life": 110 })], // 366 s in CI with one retry (2026-12-25)
  },
  {
    id: "block-hero",
    name: "KQ Pudina the block hero, the e-bike and the van",
    // local seconds x 1.5 (2026-12-30), not measured in CI yet
    steps: [kq({ "block-hero": 330, "new-rides": 200 })],
  },
  {
    id: "solid-world",
    name: "KQ solid things, where one prays, the prayer card",
    // local seconds x 1.5 (2027-01-01), not measured in CI yet
    steps: [kq({ "solid-world": 180, "prayer-place": 130, "prayer-card": 225 })],
  },
  {
    id: "signs",
    name: "KQ menus as signs, MRT, road help, shop hours",
    // local seconds x 1.5 (2026-12-25), not measured in CI yet
    steps: [kq({ signs: 180, mrt: 200, "road-help": 100, "shop-hours": 90 })],
  },
  {
    id: "nightly",
    name: "Nightly: KQ Makkah east road, slow tests",
    when: "nightly",
    // Not measured in CI yet: local seconds x 1.5 (2026-12-22). Correct them from the first nightly's log.
    steps: [
      kq({ "world-makkah": 52 }),
      kqSlow({ ipad: 72, "quality-family": 39, "quality-grounding": 87 }),
    ],
  },
];

/** Every leg CI runs, across both workflows. */
export const ALL_LEGS = [SMOKE_LEG, ...LEGS];

/** True for a leg that runs only on the schedule and on manual runs. */
export const isNightly = (leg) => leg.when === "nightly";

/** The GitHub events that also run the nightly legs. */
const NIGHTLY_EVENTS = ["schedule", "workflow_dispatch"];

/** The legs of probes.yml that a GitHub event runs. Args: event, `github.event_name`. Returns: legs, in order. */
export function legsFor(event) {
  return LEGS.filter((leg) => !isNightly(leg) || NIGHTLY_EVENTS.includes(event));
}

/** Estimated seconds of tests in a leg, at one worker. */
export function legSeconds(leg) {
  return leg.steps.reduce((sum, step) => sum + step.seconds, 0);
}

/**
 * The Playwright arguments for one step. The runner and the check both use this, so what is checked is what runs.
 * Args: step, a manifest step with `specs`. Returns: string[] for `playwright test`.
 * Business rule: `@slow` tests run only in a `slow` step (PLAY-013).
 */
export function playwrightArgs(step) {
  const skip = [step.slow ? null : "@slow", step.grepInvert].filter(Boolean).join("|");
  const only = step.slow ? "@slow" : step.grep;
  return [
    "test",
    ...step.specs,
    `--project=${step.project}`,
    ...(only ? ["--grep", only] : []),
    ...(skip ? ["--grep-invert", skip] : []),
  ];
}
