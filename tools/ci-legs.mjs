// CI leg manifest: the ONE list of which browser spec / probe script runs in which CI job. Dev-only; never shipped.
//
// WHO READS IT: `tools/run-ci-leg.mjs` (runs a leg; prints the job matrix for `.github/workflows/probes.yml`; the
//   `smoke` leg is the `smoke` job of `ci.yml`) and `tools/check-ci-legs.mjs` (part of `npm run check`: every test
//   in exactly one leg, every file exists, no leg over MAX_LEG_SECONDS).
//
// ADD A SPEC: put it in the leg with the most room, with its CI seconds. Not measured yet? Run it locally and
//   multiply by 1.5. `node tools/run-ci-leg.mjs --table` shows every leg's total.
//
// NUMBERS: MEASURED CI seconds at one Playwright worker, all from one green run (2026-12-22, Probes 51036933950 and CI
//   51036934017; per file in features/ci-speed/proof/timings-run1.json). One sample per file, and the same
//   leg has varied by 5-30 % between runs, so the legs are grouped to be even by these numbers AND by the medians of
//   earlier runs (`usualSeconds` in that file). Do not rebalance for small differences in one run.
//
// SPLIT FILES: a spec too long for one leg is divided by title (`grep` / `grepInvert`). The last part is always the
//   `grepInvert` of the others, so a new test lands somewhere by itself. Cut only between describe blocks: the
//   "(one shared page)" blocks of the AC spec are serial and hand one booted page from test to test.

/** A leg's budget. Setup and clean-up add ~0.7 min, so 600 s keeps a job under 11 minutes. */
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
const AC_BOOT = "AC-1 boots|AC-13 save|AC-15 accessibility|RISK2-02|AC-16 a hidden tab";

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
 */
export const LEGS = [
  {
    id: "ac-budget",
    name: "KQ AC: draw budget, errand, slow device; bus",
    steps: [part(AC, 526, { grepInvert: `${AC_SHARED}|${AC_BOOT}` }), kq({ "bus-model": 50 })],
  },
  {
    id: "ac-boot",
    name: "KQ AC: boot, saves, pause, a11y; town life, vehicles",
    steps: [part(AC, 209, { grep: AC_BOOT }), kq({ life: 176, vehicles: 128, ambience: 61 })],
  },
  {
    id: "ac-shared",
    name: "KQ AC: world and play; Dani, family, town centre",
    steps: [
      part(AC, 189, { grep: AC_SHARED }),
      kq({ "dani-v2": 159, "dani-default": 117, "quality-family": 46, looks: 33, "world-sg": 26 }),
    ],
  },
  {
    id: "phone-landscape",
    name: "KQ Phone: landscape HUD; stores, iPad",
    steps: [part(MOBILE, 390, { grep: "HUD layout .*landscape" }), kq({ stores: 112, ipad: 74 })],
  },
  {
    id: "phone-portrait",
    name: "KQ Phone: portrait HUD; cards",
    steps: [
      part(MOBILE, 247, { grep: "HUD layout ", grepInvert: "HUD layout .*landscape" }),
      kq({ cards: 186, "quality-phone": 80, "quality-interiors": 12 }),
    ],
  },
  {
    id: "phone-touch",
    name: "KQ Phone: touch, a11y; missions, Haramain",
    steps: [
      part(MOBILE, 208, { grepInvert: "HUD layout " }),
      kq({
        missions: 175,
        "haramain-world": 133,
        "vehicles-ground": 36,
        "life-holy": 20,
        "npc-model": 4,
      }),
    ],
  },
  {
    id: "stride",
    name: "Sunset Stride; KQ frame time, characters",
    steps: [
      probe("tests/probes/stride-probe.mjs", 310, { needsServer: true }),
      // The 4x-throttle frame probe measures CPU time, so it is a step of its own: one test, nothing beside it.
      part(AC, 129, { slow: true }),
      kq({ characters: 114 }),
    ],
  },
  {
    id: "salon",
    name: "Sparkle Salon; KQ camera, map",
    steps: [
      probe("features/sparkle-salon/probe.mjs", 169), // starts its own server on :5601
      kq({ camera: 278, map: 129 }),
    ],
  },
  {
    id: "buddies",
    name: "Brick Buddies; KQ greetings, figures",
    steps: [
      probe("features/brick-buddies/probe.mjs", 213), // starts its own server on :5602
      kq({ greetings: 297, figures: 27 }),
    ],
  },
  {
    id: "homes",
    name: "KQ homes, interactions, every vehicle",
    steps: [kq({ "vehicles-all": 227, interactions: 180, homes: 169 })],
  },
  {
    id: "collision",
    name: "KQ collision, mounts, crowd, seating",
    steps: [kq({ collision: 195, mounts: 159, crowd: 158, seating: 32, "haramain-outskirts": 27 })],
  },
  {
    id: "tawaf",
    name: "KQ guided tawaf, vehicle life, scale, voices",
    steps: [
      kq({
        "tawaf-guide": 202,
        "vehicle-life": 88,
        "quality-scale": 75,
        voice: 49,
        "quality-grounding": 38,
        "quality-wardrobe": 35,
        "vehicle-rig": 12,
      }),
    ],
  },
  {
    id: "wardrobe",
    name: "KQ wardrobe, hero, hero body, MRT",
    steps: [kq({ wardrobe: 297, hero: 139, "hero-body": 96, "quality-mrt": 37 })],
  },
  { id: "actions", name: "KQ actions, HUD move", steps: [kq({ actions: 456, "hud-move": 115 })] },
  {
    id: "prayer",
    name: "KQ prayer, prayer mat",
    steps: [kq({ prayer: 366, "prayer-mat": 205, "quality-humanoid": 4 })],
  },
  {
    id: "rituals",
    name: "KQ rituals, wudu water",
    steps: [kq({ rituals: 467, "wudu-water": 99, "crowd-model": 4 })],
  },
  {
    id: "hud-clutter",
    name: "KQ HUD clutter, walkable",
    steps: [kq({ "hud-clutter": 395, walkable: 181 })],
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
