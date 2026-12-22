// CI leg manifest: the ONE list of which browser spec / probe script runs in which CI job. Dev-only; never shipped.
//
// WHO READS IT: `tools/run-ci-leg.mjs` (runs a leg; prints the job matrix for `.github/workflows/probes.yml`; the
//   `smoke` leg is the `smoke` job of `ci.yml`) and `tools/check-ci-legs.mjs` (part of `npm run check`: every test
//   in exactly one leg, every file exists, no leg over MAX_LEG_SECONDS).
//
// ADD A SPEC: put it in the leg with the most room, with its estimated CI seconds. No idea yet? Run it locally and
//   multiply by 1.5. `node tools/run-ci-leg.mjs --table` shows every leg's total.
//
// NUMBERS: median CI seconds at one Playwright worker, December 2026. A few are measured, most are a measured leg
//   time shared out in proportion to local timings (features/ci-speed/requirements.md says which). Good to ~20 %.
//
// SPLIT FILES: a spec too long for one leg is divided by title (`grep` / `grepInvert`). The last part is always the
//   `grepInvert` of the others, so a new test lands somewhere by itself. Cut only between describe blocks: the
//   "(one shared page)" blocks of the AC spec are serial and hand one booted page from test to test.

/** A leg's budget. Setup adds ~0.6 min, so 600 s keeps a job near 10 minutes. */
export const MAX_LEG_SECONDS = 600;

/** Spec files deliberately in no leg, with the reason. The check fails on any other spec that is left out. */
export const NOT_IN_CI = {
  // 12 tests, ~32 s locally. It was never wired into CI; adding it is the owner's call (open question, 2026-12-22).
  "tests/kampung-quest-world-makkah.spec.mjs": "never wired into CI; owner to decide",
};

/**
 * Single tests that run in no leg although their spec does: all are `@slow`, and only the AC spec has a slow step.
 * That was so before this manifest existed; it is listed here so it is visible. Adding them is the owner's call.
 */
export const TESTS_NOT_IN_CI = [
  "kampung-quest-ipad.spec.mjs › iPad at a 4x CPU throttle › AC-P22 @slow boot to Start enabled, then the deferred work finishes behind the pause menu",
  "kampung-quest-quality-family.spec.mjs › kampung › a parent cooks for a hungry hero with no coins, then the family eats together @slow",
  "kampung-quest-quality-family.spec.mjs › makkah › a parent cooks for a hungry hero with no coins, then the family eats together @slow",
  "kampung-quest-quality-grounding.spec.mjs › AC1 @slow no prop floats in Makkah and Madinah",
  "kampung-quest-quality-grounding.spec.mjs › AC1 @slow no prop floats in the kampung and the town centre",
  "kampung-quest-quality-humanoid.spec.mjs › a hero stays inside the cast triangle budget @slow",
  "kampung-quest-quality-humanoid.spec.mjs › in the game the boy hero boots as a humanoid kid @slow",
  "kampung-quest-quality-humanoid.spec.mjs › in the game the girl hero boots as a humanoid kid @slow",
];

const AC = "tests/kampung-quest-ac.spec.mjs";
const MOBILE = "tests/kampung-quest-mobile.spec.mjs";
const AC_SHARED = "one shared page";
const AC_BOOT = "AC-1 boots|AC-13 save|AC-15 accessibility";

/** A step that runs whole Kampung Quest specs: `{ area: seconds }`, area = the name after `kampung-quest-`. */
const kq = (areas) => ({
  project: "kampung-quest",
  specs: Object.keys(areas).map((area) => `tests/kampung-quest-${area}.spec.mjs`),
  seconds: Object.values(areas).reduce((sum, s) => sum + s, 0),
});

/** A step that runs part of one long Kampung Quest spec, picked by title. */
const part = (spec, seconds, filter) => ({
  project: "kampung-quest",
  specs: [spec],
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
      seconds: 393,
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
 */
export const LEGS = [
  {
    id: "ac-budget",
    name: "KQ AC: draw budget, errands, sound",
    steps: [
      part(AC, 487, { grepInvert: `${AC_SHARED}|${AC_BOOT}` }),
      kq({ "vehicle-life": 60, "quality-family": 32 }),
    ],
  },
  {
    id: "ac-boot",
    name: "KQ AC: boot, saves, a11y; HUD move",
    steps: [
      part(AC, 270, { grep: AC_BOOT }),
      kq({ "hud-move": 183, vehicles: 96, "haramain-outskirts": 25 }),
    ],
  },
  {
    id: "ac-shared",
    name: "KQ AC: world and play; camera, Dani",
    steps: [part(AC, 215, { grep: AC_SHARED }), kq({ camera: 223, "dani-v2": 139 })],
  },
  {
    id: "phone-landscape",
    name: "KQ Phone: landscape HUD; prayer mat, wudu",
    steps: [
      part(MOBILE, 314, { grep: "HUD layout .*landscape" }),
      kq({ "prayer-mat": 169, "wudu-water": 82, "npc-model": 7 }),
    ],
  },
  {
    id: "phone-portrait",
    name: "KQ Phone: portrait HUD; cards",
    steps: [
      part(MOBILE, 268, { grep: "HUD layout ", grepInvert: "HUD layout .*landscape" }),
      kq({ cards: 209, "quality-phone": 87, "quality-interiors": 16 }),
    ],
  },
  {
    id: "phone-touch",
    name: "KQ Phone: touch, a11y; Haramain, mounts",
    steps: [
      part(MOBILE, 222, { grepInvert: "HUD layout " }),
      kq({ "haramain-world": 225, mounts: 101, "life-holy": 27 }),
    ],
  },
  {
    id: "stride",
    name: "Sunset Stride; KQ frame time, looks",
    steps: [
      probe("tests/probes/stride-probe.mjs", 355, { needsServer: true }),
      // The 4x-throttle frame probe measures CPU time, so it is a step of its own: one test, nothing beside it.
      part(AC, 135, { slow: true }),
      kq({ "vehicles-ground": 54, looks: 35 }),
    ],
  },
  {
    id: "salon",
    name: "Sparkle Salon; KQ rituals, hero body",
    steps: [
      probe("features/sparkle-salon/probe.mjs", 166), // starts its own server on :5601
      kq({ rituals: 310, "hero-body": 94, "crowd-model": 5 }),
    ],
  },
  {
    id: "buddies",
    name: "Brick Buddies; KQ greetings, hero",
    steps: [
      probe("features/brick-buddies/probe.mjs", 192), // starts its own server on :5602
      kq({ greetings: 250, hero: 111, "quality-wardrobe": 27 }),
    ],
  },
  {
    id: "homes",
    name: "KQ homes, interactions, ambience",
    steps: [kq({ homes: 241, interactions: 226, ambience: 113 })],
  },
  {
    id: "collision",
    name: "KQ collision, stores, bus, seating",
    steps: [kq({ collision: 306, stores: 177, "bus-model": 62, seating: 35 })],
  },
  {
    id: "tawaf",
    name: "KQ guided tawaf, town life, voices",
    steps: [kq({ "tawaf-guide": 324, life: 159, voice: 78, "vehicle-rig": 18 })],
  },
  {
    id: "wardrobe",
    name: "KQ wardrobe, Dani default, grounding, MRT",
    steps: [kq({ wardrobe: 372, "dani-default": 141, "quality-grounding": 41, "quality-mrt": 23 })],
  },
  {
    id: "actions",
    name: "KQ actions, walkable, scale, figures",
    steps: [kq({ actions: 354, walkable: 139, "quality-scale": 55, figures: 28 })],
  },
  {
    id: "prayer",
    name: "KQ prayer, missions, characters",
    steps: [kq({ prayer: 318, missions: 154, characters: 97, "quality-humanoid": 6 })],
  },
  {
    id: "map",
    name: "KQ map, crowd, iPad",
    steps: [kq({ map: 251, crowd: 229, ipad: 95 })],
  },
  {
    id: "hud-clutter",
    name: "KQ HUD clutter, vehicles, town centre",
    steps: [kq({ "hud-clutter": 408, "vehicles-all": 122, "world-sg": 42 })],
  },
];

/** Every leg CI runs, across both workflows. */
export const ALL_LEGS = [SMOKE_LEG, ...LEGS];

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
