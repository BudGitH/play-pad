// Kampung Quest, the tailor's wardrobe: a stall in the kampung and one each in Makkah and Madinah open a
// sheet of outfits and colours with a live preview on the hero; Save keeps the choice in the game (and
// in every region), Cancel undoes it, and the ihram still overrides the clothes during Umrah / Hajj.
// Pure rules: tests/kampung-quest/wardrobe.test.mjs. Run: npx playwright test tests/kampung-quest-wardrobe.spec.mjs
import { test, expect } from "@playwright/test";

const BASE = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const KAMPUNG = BASE + "&hero=boy"; // his rules are the shared catalogue; Dani: ...-dani-default.spec.mjs
const HOLY = KAMPUNG + "&region=haramain";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const state = (page) => kq(page, () => window.__kq.state());
const wardrobe = (page) => kq(page, () => window.__kq.wardrobe());
const step = (page, ms) => kq(page, (t) => window.__kq.step(t), ms);
const DEFAULT = { wear: "classic", tone: "royal" };
const OUTFITS = [
  "classic",
  "baju_melayu",
  "tee",
  "kurta",
  "thobe",
  "jubah",
  "raincoat",
  "sporty",
  "polo",
  "football",
  "school",
  "hoodie",
  "batik",
  "raya",
  "raglan",
  "dungarees",
  "blazer",
  "pelikat",
  "tracksuit",
  "doctor",
  "chef",
  "explorer",
  "firefighter",
  "astronaut",
];

/** Collect console errors and uncaught exceptions (GL driver chatter is a warning, not an error). */
function watch(page) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return errors;
}

async function load(page, url) {
  await page.goto(url);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 120_000 }).toBe(true);
}

async function begin(page, url) {
  await load(page, url);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 60_000 }).toBe(true);
  await step(page, 200);
}

/** Stand at the tailor's counter (the poi's own stand spot) and press the "Change clothes" prompt. */
async function openAtStall(page, spot) {
  if (spot) await kq(page, (s) => window.__kq.place(s[0], s[1], s[2]), spot);
  else await kq(page, () => window.__kq.teleport("tailor"));
  await step(page, 300);
  expect((await state(page)).target?.id).toBe("wardrobe_stall");
  await kq(page, () => window.__kq.interact());
  await expect.poll(async () => (await wardrobe(page)).open).toBe(true);
  await step(page, 300);
}

const sheet = (page) => page.getByRole("dialog", { name: "Tailor's wardrobe" });
const tabBtn = (page, id) => page.locator(`.kq-wd-tab[data-tab="${id}"]`);
/** Open a tab of the sheet, then return the locator for something inside it. */
async function inTab(page, id) {
  await tabBtn(page, id).click();
  await expect(tabBtn(page, id)).toHaveAttribute("aria-selected", "true");
}
const tileIn = (page, attr, id) => page.locator(`.kq-wd-tile[data-${attr}="${id}"]`);
const tile = async (page, id) => (await inTab(page, "outfit"), tileIn(page, "outfit", id));
const swatch = async (page, id) => (
  await inTab(page, "colour"), page.locator(`.kq-wd-swatch[data-tone="${id}"]`)
);

/** Every outfit has 6-8 colours; every button in the sheet is at least 48 px. */
async function expectCatalogue(page) {
  await expect(sheet(page)).toBeVisible();
  await inTab(page, "outfit");
  await expect(page.locator(".kq-wd-tile")).toHaveCount(OUTFITS.length);
  for (const id of OUTFITS) {
    await (await tile(page, id)).click();
    await inTab(page, "colour");
    const n = await page.locator(".kq-wd-swatch").count();
    expect(n, id + " colours").toBeGreaterThanOrEqual(6);
    expect(n, id + " colours").toBeLessThanOrEqual(8);
  }
  expect(await smallButtons(page), "buttons under 48 px").toBe(0);
}

/** How many buttons of the open sheet are smaller than 48 x 48 px. */
function smallButtons(page) {
  return kq(
    page,
    () =>
      Array.from(document.querySelectorAll(".kq-sheet-box button"))
        .filter((b) => b.offsetParent) // a phone hides the X: Cancel is the same and in reach
        .map((b) => b.getBoundingClientRect())
        .filter((r) => r.width < 47.5 || r.height < 47.5).length,
  );
}

/** Try the thobe on in navy, check the hero wears it, Cancel, and check the hero is back in royal blue. */
async function tryOnThenCancel(page) {
  await (await tile(page, "thobe")).click();
  await (await swatch(page, "navy")).click();
  let w = await wardrobe(page);
  expect(w.draft).toEqual({ wear: "thobe", tone: "navy" });
  expect(w.dressed).toBe(true);
  expect(w.torso).toBe("#2c3e6b");
  await expect(page.locator(".kq-wd .kq-note")).toHaveText("Wearing: Navy Thobe");
  await page.getByRole("button", { name: "Cancel" }).click();
  w = await wardrobe(page);
  expect(w.open).toBe(false);
  expect(w.dressed).toBe(false);
  expect(w.torso).toBe("#1d4fc6"); // back in the hero's own royal blue, not the tailor's navy
  expect((await state(page)).wardrobe).toEqual(DEFAULT);
  expect((await state(page)).locked).toBe(false);
}

/** Open the wardrobe, pick an outfit and a colour, press Save. */
async function saveLook(page, spot, wear, tone) {
  await openAtStall(page, spot);
  await (await tile(page, wear)).click();
  await (await swatch(page, tone)).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await wardrobe(page)).open).toBe(false);
}

/** Reload a region and press Start / Continue. */
async function reload(page, url) {
  await load(page, url);
  await page.locator("#kqStart").click();
  await expect.poll(() => kq(page, () => window.__kq.ready)).toBe(true);
}

/** In ihram the white cloths replace the clothes and the tailor waits; afterwards the clothes come back. */
async function ihramRound(page, saved, torsoAfter) {
  await kq(page, () => window.KQ.Game.RitualLook.wear(true));
  const w = await wardrobe(page);
  expect(w.dressed).toBe(false);
  expect(w.torso).toBe("#f7f6f1"); // the two white cloths, not the tailor's colour
  expect((await state(page)).wardrobe).toEqual(saved); // kept, just not worn
  await step(page, 300);
  await kq(page, () => window.__kq.interact());
  await expect(page.getByRole("dialog", { name: "Tailor" })).toContainText("ihram");
  expect((await wardrobe(page)).open).toBe(false);
  await page.getByRole("button", { name: "OK" }).click();
  await kq(page, () => window.KQ.Game.RitualLook.wear(false));
  expect((await wardrobe(page)).dressed).toBe(true);
  expect((await wardrobe(page)).torso).toBe(torsoAfter);
}

test.use({ viewport: { width: 1280, height: 800 } });
test.describe.configure({ timeout: 240_000 });

test("kampung: the Butik opens the wardrobe; try on, Cancel undoes, Save persists through a reload", async ({
  page,
}) => {
  const errors = watch(page);
  await begin(page, KAMPUNG);
  expect((await state(page)).wardrobe).toEqual(DEFAULT);
  expect((await wardrobe(page)).torso).toBe("#1d4fc6"); // the hero's own royal blue
  await openAtStall(page);
  await expectCatalogue(page);
  await tryOnThenCancel(page);

  await saveLook(page, null, "baju_melayu", "teal");
  expect((await state(page)).wardrobe).toEqual({ wear: "baju_melayu", tone: "teal" });
  expect((await wardrobe(page)).torso).toBe("#2f7466");
  const saved = await kq(page, () => JSON.parse(localStorage.getItem("kampung-quest:v1")).wardrobe);
  expect(saved).toEqual({ wear: "baju_melayu", tone: "teal" });

  // a reload keeps the clothes (and the wardrobe names them)
  await reload(page, KAMPUNG);
  expect((await state(page)).wardrobe).toEqual({ wear: "baju_melayu", tone: "teal" });
  expect(await wardrobe(page)).toMatchObject({ dressed: true, torso: "#2f7466" });
  await kq(page, () => window.__kq.openWardrobe());
  await expect(page.locator(".kq-sheet-box")).toContainText("Teal Baju Melayu");
  expect(errors).toEqual([]);
});

test("the wardrobe is keyboard friendly: focus stays inside, Escape closes and undoes the try-on", async ({
  page,
}) => {
  await begin(page, KAMPUNG);
  await openAtStall(page);
  await (await tile(page, "sporty")).click();
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press("Tab");
    const inside = await kq(page, () => document.activeElement.closest(".kq-sheet-box") !== null);
    expect(inside, "Tab " + i).toBe(true);
  }
  await page.keyboard.press("Escape");
  expect((await wardrobe(page)).open).toBe(false);
  expect((await wardrobe(page)).dressed).toBe(false);
  expect((await state(page)).wardrobe).toEqual(DEFAULT);
});

test("Makkah and Madinah each have a tailor; the look is shared, saved, and the ihram overrides it", async ({
  page,
}) => {
  const errors = watch(page);
  await begin(page, HOLY);
  // Makkah: the stall is outside the Haram's no-drive zones
  const makkah = await kq(page, () => window.KQ.HOLY.makkah.tailor);
  const zones = await kq(page, () => window.KQ.Holy.noDrive);
  for (const z of zones.filter((n) => n.kind === "rect")) {
    const inside =
      makkah.x > z.x0 - 3 && makkah.x < z.x1 + 3 && makkah.z > z.z0 - 3 && makkah.z < z.z1 + 3;
    expect(inside, "tailor inside no-drive zone " + z.name).toBe(false);
  }
  await saveLook(page, null, "thobe", "sand");
  expect((await state(page)).wardrobe).toEqual({ wear: "thobe", tone: "sand" });
  expect((await wardrobe(page)).torso).toBe("#cdb892");

  // Madinah has its own stall, and the hero arrives already in the same clothes
  await openAtStall(page, [610, -98.4, Math.PI]);
  expect((await wardrobe(page)).draft).toEqual({ wear: "thobe", tone: "sand" });
  await page.getByRole("button", { name: "Cancel" }).click();
  await saveLook(page, [610, -98.4, Math.PI], "jubah", "forest");
  const forest = { wear: "jubah", tone: "forest" };
  expect((await state(page)).wardrobe).toEqual(forest);

  await ihramRound(page, forest, "#2f6a4a");

  // the other region (a different save slot) starts in the same clothes
  await kq(page, () => window.KQ.Game.Loop.save());
  await reload(page, KAMPUNG);
  expect((await state(page)).wardrobe).toEqual(forest);
  expect((await wardrobe(page)).dressed).toBe(true);
  expect(errors).toEqual([]);
});

test("phone portrait: the wardrobe is a bottom sheet with 48 px targets and Save in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await begin(page, KAMPUNG);
  await openAtStall(page);
  const box = await sheet(page).boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390 + 1);
  const saveBtn = page.getByRole("button", { name: "Save", exact: true });
  // the bottom sheet slides up; a slow runner can measure it mid-slide, so wait for it to settle in view
  await expect
    .poll(async () => {
      const b = await saveBtn.boundingBox();
      return b.y + b.height;
    })
    .toBeLessThanOrEqual(844);
  const save = await saveBtn.boundingBox();
  expect(Math.round(save.height * 100) / 100).toBeGreaterThanOrEqual(48); // a browser may say 47.99997
  const small = await kq(
    page,
    () =>
      Array.from(document.querySelectorAll(".kq-sheet-box button"))
        .filter((b) => b.offsetParent) // a phone hides the X: Cancel is the same and in reach
        .map((b) => b.getBoundingClientRect())
        .filter((r) => r.width < 47.5 || r.height < 47.5).length,
  );
  expect(small).toBe(0);
  await (await tile(page, "raincoat")).click();
  await (await swatch(page, "pink")).click();
  expect((await wardrobe(page)).torso).toBe("#ee6fa0");
});

/** The eight tabs, each with its own tiles; arrow keys move between them. */
test("the sheet has eight tabs with picture tiles, and the arrow keys walk the tab bar", async ({
  page,
}) => {
  const errors = watch(page);
  await begin(page, KAMPUNG);
  await openAtStall(page);
  const names = await page.locator(".kq-wd-tab").allTextContents();
  expect(names).toEqual([
    "Character",
    "Outfit",
    "Colour",
    "Pattern",
    "Hair",
    "Head",
    "Shoes",
    "Extras",
  ]);
  const counts = { outfit: 24, hair: 9, head: 13, shoes: 10, extras: 6 };
  for (const [id, n] of Object.entries(counts)) {
    await inTab(page, id);
    await expect(page.locator(".kq-wd-panel .kq-wd-tile")).toHaveCount(n);
  }
  await inTab(page, "hair");
  await expect(tileIn(page, "hair", "bald")).toHaveCount(1); // the ninth haircut (PLAY-024)
  await inTab(page, "pattern");
  expect(await page.locator(".kq-wd-panel .kq-wd-tile").count()).toBeGreaterThanOrEqual(2);
  await inTab(page, "character");
  await expect(page.locator(".kq-wd-gender")).toHaveCount(3);
  await tabBtn(page, "character").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabBtn(page, "outfit")).toHaveAttribute("aria-selected", "true");
  expect(await smallButtons(page), "buttons under 48 px").toBe(0);
  expect(errors).toEqual([]);
});

/** A hairstyle and an extra show on the hero's rig at once; Cancel takes them off again. */
test("a haircut and glasses change the hero live, and Cancel undoes them", async ({ page }) => {
  await begin(page, KAMPUNG);
  await openAtStall(page);
  const before = (await wardrobe(page)).head;
  await inTab(page, "hair");
  await tileIn(page, "hair", "curly").click();
  expect((await wardrobe(page)).head).toBe("hair_curly");
  await tileIn(page, "hair", "spiky").click();
  expect((await wardrobe(page)).head).toBe("hair_spiky");
  await inTab(page, "extras");
  await tileIn(page, "extra", "backpack").click();
  expect((await wardrobe(page)).draft.extras).toEqual(["backpack"]);
  await page.getByRole("button", { name: "Cancel" }).click();
  expect((await wardrobe(page)).head).toBe(before);
  expect((await state(page)).wardrobe).toEqual(DEFAULT);
});

/** Surprise me always lands on a valid, modest look. */
test("Surprise me gives a valid modest look every time", async ({ page }) => {
  await begin(page, KAMPUNG);
  await openAtStall(page);
  for (let i = 0; i < 8; i += 1) {
    await page.locator(".kq-wd-surprise").click();
    const ok = await kq(page, () => {
      const W = window.KQ.Sim.Wardrobe;
      const d = window.__kq.wardrobe().draft;
      const clean = W.sanitize(d);
      return JSON.stringify(clean) === JSON.stringify(d) && W.isModest(W.specFor(d));
    });
    expect(ok, "surprise " + i).toBe(true);
  }
  expect((await wardrobe(page)).dressed).toBe(true);
});

/** Three look slots: store, change, wear it back; they survive Save and a reload. */
test("saved looks: Store fills a slot, tapping wears it, and the slots persist", async ({
  page,
}) => {
  await begin(page, KAMPUNG);
  await openAtStall(page);
  await (await tile(page, "batik")).click();
  await (await swatch(page, "teal")).click();
  const batik = (await wardrobe(page)).draft;
  await page.locator(".kq-wd-store").click();
  await page.locator('.kq-wd-slot[data-slot="1"]').click();
  expect((await wardrobe(page)).looks[1]).not.toBeNull();
  await (await tile(page, "thobe")).click();
  expect((await wardrobe(page)).draft.wear).toBe("thobe");
  await page.locator('.kq-wd-slot[data-slot="1"]').click();
  expect((await wardrobe(page)).draft).toEqual(batik);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await reload(page, KAMPUNG);
  const looks = await kq(page, () => window.__kq.wardrobe().looks);
  expect(looks[1]).not.toBeNull();
  expect(looks[0]).toBeNull();
});

/** Each hero keeps a chosen look through the ihram and gets it back. */
for (const hero of ["boy", "girl", "dani"]) {
  test("ihram overrides the look and restores it: " + hero, async ({ page }) => {
    const errors = watch(page);
    await begin(page, BASE + "&hero=" + hero);
    await openAtStall(page);
    await page.locator(".kq-wd-surprise").click();
    const draft = (await wardrobe(page)).draft;
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const torso = (await wardrobe(page)).torso;
    expect((await state(page)).wardrobe).toEqual(draft);
    await kq(page, () => window.KQ.Game.RitualLook.wear(true));
    const during = await wardrobe(page);
    // bare hands: the boy's white gloves come off with his own clothes
    expect(await kq(page, () => window.KQ.Game.S.player.rig.faceSpec.hands || null)).toBeNull();
    // the girl's ihram is her own plain white clothes (still a dress), the men's are two cloths (undressed)
    if (hero === "girl")
      expect(during.torso).toBe(await kq(page, () => window.KQ.Sim.Hero.ihramSpec().torso));
    else expect(during.dressed).toBe(false);
    expect((await state(page)).wardrobe).toEqual(draft);
    await kq(page, () => window.KQ.Game.RitualLook.wear(false));
    expect((await wardrobe(page)).torso).toBe(torso);
    expect(errors).toEqual([]);
  });
}
