// Kampung Quest: spoken NPC voices (AC-H7, features/kampung-quest-haramain/requirements.md).
// Every dialogue line and speech bubble is also read aloud through speechSynthesis, each character with
// their own pitch / rate / voice; nothing speaks while muted, paused, under the azan or with the
// "Character voices" switch off; a closing dialogue stops its voice; overlapping bubbles are rate
// limited; and a device without speechSynthesis just stays silent. window.speechSynthesis is replaced
// by a recorder (headless Chromium has no voices): window.__spoken lists every utterance.
// The page runs with `?still=1` (time moves only through __kq.step).
// Run: npx playwright test tests/kampung-quest-voice.spec.mjs
import { test, expect } from "@playwright/test";

const GAME = "/games/kampung-quest/index.html?still=1&autoq=0&q=low";
const kq = (page, fn, arg) => page.evaluate(fn, arg);
const step = (page, ms) => kq(page, (t) => window.__kq.step(t), ms);
const voice = (page) => kq(page, () => window.__kq.voice());
const spoken = (page) => kq(page, () => window.__spoken.slice());

/** Replace the speech synthesiser with a recorder (runs before the page's own scripts). */
function installStub() {
  const log = [];
  const listeners = [];
  let cancels = 0;
  const defaults = [
    { name: "Stub Daniel (male)", lang: "en-GB", localService: true },
    { name: "Stub Samantha (female)", lang: "en-US", localService: true },
    { name: "Stub Francais", lang: "fr-FR", localService: true },
  ];
  let voices = defaults;
  window.SpeechSynthesisUtterance = function (text) {
    Object.assign(this, { text, pitch: 1, rate: 1, volume: 1, voice: null, lang: "" });
  };
  // window.speechSynthesis is a read-only accessor: it has to be redefined, not assigned
  const synth = {
    speaking: false,
    getVoices: () => voices,
    addEventListener: (type, fn) => type === "voiceschanged" && listeners.push(fn),
    cancel: () => (cancels += 1),
    speak(u) {
      if (!String(u.text).trim()) return; // the silent iOS unlock is not speech
      const { text, pitch, rate, lang } = u;
      log.push({ text, pitch, rate, lang, voice: u.voice && u.voice.name });
    },
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  window.__spoken = log;
  window.__cancels = () => cancels;
  window.__stubDefaults = defaults;
  window.__setVoices = (list) => {
    voices = list;
    listeners.forEach((fn) => fn());
  };
}

async function boot(page) {
  await page.goto(GAME);
  await expect.poll(() => kq(page, () => window.__kq?.loaded), { timeout: 90_000 }).toBe(true);
  await page.locator("#kq button.primary").first().click();
  await expect.poll(() => kq(page, () => window.__kq.ready), { timeout: 30_000 }).toBe(true);
  await step(page, 300);
}

/** Open a dialogue (as the missions do) and return nothing; the Next / reply buttons are real. */
const openDialogue = (page, o) => kq(page, (d) => window.KQ.Game.Dialogue.open(d), o);
const closeDialogue = (page) => kq(page, () => window.KQ.Game.UI.closeSheet("test"));

const ADULT = { pitch: [0.95, 1.05], rate: [0.92, 1] };
const KID = { pitch: [1.08, 1.2], rate: [0.92, 1] };
/** Is x within the [lo, hi] range (a hair of float slack)? */
const within = (x, [lo, hi]) => x >= lo - 1e-9 && x <= hi + 1e-9;
/** Put the stub's voice list back to its default and tell the page (voices change, as on Chrome). */
const restoreVoices = (page) => kq(page, () => window.__setVoices(window.__stubDefaults));

/** Browser-side: walk the hero at a neighbour for up to 8 s so they greet (as in the greetings spec). */
function walkAtNeighbour(id) {
  const k = window.__kq;
  k.setMinute(420);
  for (let i = 0; i < 8 && !k.npc(id); i += 1) k.step(200);
  const n = k.npc(id);
  k.greetChance(1);
  k.place(n.x + 4, n.z, -Math.PI / 2);
  k.input("up", true);
  for (let i = 0; i < 240; i += 1) window.KQ.Game.Loop.frame(1 / 30, true);
  k.input("up", false);
  k.greetChance(null);
}

test.use({ viewport: { width: 1100, height: 700 } });
test.describe.configure({ mode: "serial", timeout: 240_000 });

let page;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(150_000); // booting the 3D world in software GL
  page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  await page.addInitScript(installStub);
  await boot(page);
});
test.afterAll(async () => page && (await page.close()));
test.afterEach(async () => {
  await kq(page, () => {
    const G = window.KQ.Game;
    if (G.UI.modalOpen()) G.UI.closeSheet("test");
    G.Voice.cancel("test");
    window.__kq.greetChance(null);
    G.PrayerFlow.reset(); // leave any azan card behind
    G.Audio.stopAzan();
    window.__spoken.length = 0;
    G.Settings.prefs.voices = true;
  });
});

test("speech is available and on by default, with the device's English voices found", async () => {
  const v = await voice(page);
  expect(v.supported).toBe(true);
  expect(v.enabled).toBe(true);
  await openDialogue(page, { id: "nenek", name: "Nenek", lines: ["Hello"] });
  expect((await voice(page)).voices, "only the two English stub voices count").toBe(2);
});

test("a real conversation: talking to Nenek speaks her line in her own voice", async () => {
  const text = await kq(page, () => {
    const k = window.__kq;
    const n = k.npc("nenek");
    k.place(n.x + 1.2, n.z, Math.PI / 2);
    k.step(200);
    window.__spoken.length = 0; // a nearby mission helper may call out while the hero walks up
    k.interact();
    return document.querySelector(".kq-bubble-text").textContent;
  });
  // the one-time spoken hint for the Talk button ("Tap the big button to talk.") may come first
  // a line is spoken one utterance per sentence; the sentences join back into the bubble's text
  const said = (await spoken(page)).filter((u) => u.pitch !== 1.12); // 1.12 = the hint's guide voice
  expect(said.map((u) => u.text).join(" "), "Nenek's line was spoken").toBe(text);
  said.forEach((line) => {
    expect(within(line.pitch, ADULT.pitch), "an adult's natural pitch").toBe(true);
    expect(within(line.rate, ADULT.rate), "a natural rate").toBe(true);
  });
});

test("each character sounds different: children a little higher, adults natural, women and men get matching voices", async () => {
  const ids = [
    ["kid_aisyah", "Aisyah"],
    ["nenek", "Nenek"],
    ["atuk", "Atuk"],
    ["hawker_ali", "Abang Ali"],
  ];
  for (const [id, name] of ids) {
    await openDialogue(page, { id, name, lines: ["Salam, " + name] });
    await closeDialogue(page);
  }
  const by = Object.fromEntries((await spoken(page)).map((u) => [u.text, u]));
  expect(within(by["Salam, Aisyah"].pitch, KID.pitch)).toBe(true);
  expect(within(by["Salam, Nenek"].pitch, ADULT.pitch)).toBe(true);
  expect(within(by["Salam, Atuk"].pitch, ADULT.pitch)).toBe(true);
  expect(by["Salam, Aisyah"].pitch).toBeGreaterThan(by["Salam, Nenek"].pitch);
  expect(by["Salam, Atuk"].rate).toBeLessThan(by["Salam, Abang Ali"].rate);
  expect(by["Salam, Aisyah"].voice).toMatch(/female/);
  expect(by["Salam, Atuk"].voice).toMatch(/male/);
  Object.values(by).forEach((u) => expect(u.voice).not.toMatch(/Francais/));
});

test("the dialogue's name also works when only the name is known", async () => {
  await openDialogue(page, { name: "Atuk", lines: ["Assalamualaikum"] });
  const u = (await spoken(page)).at(-1);
  expect(within(u.pitch, ADULT.pitch), "an elder is not a low growl").toBe(true);
});

test("Next speaks the next line (replacing the first); closing the dialogue stops the voice", async () => {
  await openDialogue(page, { id: "nenek", name: "Nenek", lines: ["First line.", "Second line."] });
  expect((await spoken(page)).map((u) => u.text)).toEqual(["First line."]);
  const before = await kq(page, () => window.__cancels());
  await page.locator(".kq-bubble-actions button").first().click(); // Next
  expect((await spoken(page)).map((u) => u.text)).toEqual(["First line.", "Second line."]);
  expect(await kq(page, () => window.__cancels())).toBeGreaterThan(before);
  expect((await voice(page)).speaking).toBe(true);
  const c = await kq(page, () => window.__cancels());
  await closeDialogue(page);
  expect(await kq(page, () => window.__cancels()), "closing cancelled the speech").toBeGreaterThan(
    c,
  );
  expect((await voice(page)).speaking).toBe(false);
});

test("muted, paused, under the azan, or switched off: nothing is spoken, and each refusal is counted", async () => {
  const say = (id) => kq(page, (i) => window.KQ.Game.Voice.line({ id: i, text: "Hello " + i }), id);
  await kq(page, () => window.__kq.action("mute"));
  expect(await say("nenek")).toBe(false);
  await kq(page, () => window.__kq.action("mute"));
  expect((await voice(page)).refused.muted).toBe(1);
  await kq(page, () => window.KQ.Game.Loop.setPaused(true));
  expect(await say("nenek")).toBe(false);
  await kq(page, () => window.KQ.Game.Loop.setPaused(false));
  expect((await voice(page)).refused.paused).toBe(1);
  await kq(page, () => (window.KQ.Game.Settings.prefs.voices = false));
  expect(await say("nenek")).toBe(false);
  await kq(page, () => (window.KQ.Game.Settings.prefs.voices = true));
  expect((await voice(page)).refused.off).toBe(1);
  expect(await spoken(page)).toEqual([]);
  await kq(page, () => window.__kq.forcePrayer("zohor"));
  await step(page, 300);
  expect(await say("nenek")).toBe(false);
  const r = (await voice(page)).refused;
  expect(
    (r.azan || 0) + (r.prayer || 0),
    "refused during the azan / prayer",
  ).toBeGreaterThanOrEqual(1);
  expect(await spoken(page)).toEqual([]);
});

test("the azan starting cuts a line that is being spoken", async () => {
  await kq(page, () =>
    window.KQ.Game.Voice.line({ id: "nenek", text: "A long chat about the weather." }),
  );
  expect((await voice(page)).speaking).toBe(true);
  const c = await kq(page, () => window.__cancels());
  await kq(page, () => window.__kq.forcePrayer("asar"));
  await step(page, 200);
  expect((await voice(page)).speaking).toBe(false);
  expect(await kq(page, () => window.__cancels())).toBeGreaterThan(c);
});

test("overlapping bubbles: out of earshot is dropped, a nearer one cuts in, the latest waits its turn", async () => {
  await kq(page, () => {
    window.__kq.setMinute(480);
    window.__kq.greetChance(0); // no real greetings mixing in
  });
  await step(page, 5000); // let any bubbles already on screen finish
  await kq(page, () => {
    window.KQ.Game.Voice.cancel("test");
    window.__spoken.length = 0;
  });
  const bubble = (who, text, dist) =>
    kq(page, (b) => window.KQ.Game.Voice.bubble(b), { who, text, dist });
  expect(await bubble("nenek", "far away", 40)).toBe(false);
  expect((await voice(page)).refused.range).toBe(1);
  expect(await bubble("nenek", "first one", 12)).toBe(true);
  expect(await bubble("atuk", "nearer one", 6), "a much nearer bubble cuts in").toBe(true);
  expect(await bubble("aunty_mei", "waits", 5.5)).toBe(false);
  expect(await bubble("uncle_lim", "latest", 5)).toBe(false);
  expect((await voice(page)).waiting).toBe(true);
  await step(page, 3000);
  const texts = (await spoken(page)).map((u) => u.text);
  expect(texts).toEqual(["first one", "nearer one", "latest"]);
  const v = await voice(page);
  expect(v.refused.dropped, "the replaced waiting bubble").toBe(1);
  expect(v.waiting).toBe(false);
});

test("a bubble never talks over a dialogue", async () => {
  await openDialogue(page, { id: "nenek", name: "Nenek", lines: ["Please listen."] });
  const ok = await kq(page, () =>
    window.KQ.Game.Voice.bubble({ who: "atuk", text: "psst", dist: 2 }),
  );
  expect(ok).toBe(false);
  expect((await spoken(page)).map((u) => u.text)).toEqual(["Please listen."]);
  expect((await voice(page)).refused.dialogue).toBe(1);
});

test("a neighbour's salaam bubble is spoken, then the hero's reply, each in their own voice", async () => {
  await kq(page, walkAtNeighbour, "nenek");
  const said = await spoken(page);
  const hello = said.find((u) => u.text === "Assalamualaikum!");
  const reply = said.find((u) => u.text === "Waalaikumsalam!");
  expect(hello, "Nenek's bubble was spoken").toBeTruthy();
  expect(within(hello.pitch, ADULT.pitch)).toBe(true);
  expect(reply, "the hero's reply was spoken after it").toBeTruthy();
  expect(within(reply.pitch, KID.pitch), "the hero is in a child's range").toBe(true);
});

test("a natural device voice is chosen over a robotic one, and the choice is reported per role", async () => {
  await kq(page, () =>
    window.__setVoices([
      { name: "Fred", lang: "en-US", localService: true },
      { name: "Microsoft Aria Online (Natural) - English (United States)", lang: "en-US" },
      { name: "Microsoft Luna Online (Natural) - English (Singapore)", lang: "en-SG" },
      { name: "Google UK English Male", lang: "en-GB" },
      { name: "Stub Francais", lang: "fr-FR", localService: true },
    ]),
  );
  try {
    const r = await kq(page, () => window.__kq.voices());
    expect(r.count, "the robotic and French voices are not counted as usable").toBe(4);
    expect(r.roles.nenek.voice).toMatch(/Luna/);
    expect(r.roles.atuk.voice).toMatch(/Google UK English Male/);
    Object.values(r.roles).forEach((ro) => expect(ro.voice).not.toBe("Fred"));
    await kq(page, () => window.KQ.Game.Voice.line({ id: "nenek", text: "Natural enough." }));
    const u = (await spoken(page)).at(-1);
    expect(u.voice).toMatch(/Luna/);
    expect(u.lang).toBe("en-SG");
  } finally {
    await restoreVoices(page);
  }
});

test("every role's pitch and rate stay in the natural ranges (children never above 1.25)", async () => {
  const r = await kq(page, () => window.__kq.voices());
  const villagers = await kq(page, () => {
    const V = window.KQ.Sim.Villagers;
    return V.IDS.filter((id) => window.KQ.Sim.NPC_PROFILE[id].adult === false);
  });
  const kids = ["kid_irfan", "kid_aisyah", "kid_wei", "hero", "guide"].concat(villagers);
  Object.entries(r.roles).forEach(([id, ro]) => {
    expect(within(ro.rate, ADULT.rate), `${id} rate`).toBe(true);
    const range = kids.includes(id) ? KID.pitch : ADULT.pitch;
    expect(within(ro.pitch, range), `${id} pitch ${ro.pitch}`).toBe(true);
  });
  expect(r.roles.kid_aisyah.pitch).toBeLessThanOrEqual(1.25);
});

test("a long line is spoken one sentence at a time, in one speaker's voice, with emoji and hints left out", async () => {
  await kq(page, () =>
    window.KQ.Game.Voice.line({
      id: "nenek",
      text: "Hello there. How are you today? Come on! (whispers) \u{1F389} Let's go.",
    }),
  );
  const said = await spoken(page);
  expect(said.map((u) => u.text)).toEqual([
    "Hello there.",
    "How are you today?",
    "Come on!",
    "Let's go.",
  ]);
  expect(new Set(said.map((u) => u.pitch)).size, "one pitch for the one speaker").toBe(1);
  expect((await voice(page)).last.sentences).toBe(4);
});

test("a Malay sentence uses a Malay voice when the device has one; English stays English", async () => {
  await kq(page, () =>
    window.__setVoices([
      { name: "Stub Samantha (female)", lang: "en-US", localService: true },
      { name: "Microsoft Yasmin Online (Natural) - Malay (Malaysia)", lang: "ms-MY" },
    ]),
  );
  try {
    await kq(page, () =>
      window.KQ.Game.Voice.line({ id: "makcik_siti", text: "Terima kasih! Enjoy it." }),
    );
    const [malay, english] = await spoken(page);
    expect(malay.text).toBe("Terima kasih!");
    expect(malay.voice).toMatch(/Yasmin/);
    expect(malay.lang).toBe("ms-MY");
    expect(english.text).toBe("Enjoy it.");
    expect(english.voice).toMatch(/Samantha/);
  } finally {
    await restoreVoices(page);
  }
});

test("a new line replaces the one being said (no queue stacks up behind it)", async () => {
  await kq(page, () =>
    window.KQ.Game.Voice.line({ id: "nenek", text: "One long line. And more." }),
  );
  await kq(page, () => window.KQ.Game.Voice.line({ id: "atuk", text: "Fresh." }));
  expect((await voice(page)).speaking).toBe(true);
  expect((await spoken(page)).map((u) => u.text)).toEqual([
    "One long line.",
    "And more.",
    "Fresh.",
  ]);
  await kq(page, () => window.KQ.Game.Voice.cancel("test"));
  expect((await voice(page)).speaking).toBe(false);
});

test("the settings have a Character voices switch, and Off silences the dialogue", async () => {
  await kq(page, () => window.__kq.action("pause"));
  await page.getByRole("button", { name: "Settings" }).click(); // PLAY-038: a stop of the pause line
  const group = page.getByRole("group", { name: "Character voices" });
  await expect(group).toBeVisible();
  await expect(group.getByRole("button", { name: "On" })).toHaveAttribute("aria-pressed", "true");
  await group.getByRole("button", { name: "Off" }).click();
  expect(await kq(page, () => window.KQ.Game.Settings.prefs.voices)).toBe(false);
  expect(await kq(page, () => localStorage.getItem("kampung-quest:prefs"))).toContain(
    '"voices":false',
  );
  await kq(page, () => window.KQ.Game.UI.closeSheet("test"));
  await kq(page, () => window.KQ.Game.Loop.setPaused(false));
  await openDialogue(page, { id: "nenek", name: "Nenek", lines: ["Can you hear me?"] });
  expect(await spoken(page)).toEqual([]);
  expect((await voice(page)).refused.off).toBeGreaterThanOrEqual(1);
  await kq(page, () => {
    window.KQ.Game.Settings.prefs.voices = true;
    window.KQ.Game.Settings.save(window.KQ.Game.S.storage);
  });
});

test("a saved 'voices off' is honoured on load and a junk value falls back to on", async () => {
  const clean = await kq(page, () => {
    const G = window.KQ.Game;
    const out = [];
    [{ voices: false }, { voices: "no" }, {}].forEach((raw) => {
      localStorage.setItem("kampung-quest:prefs", JSON.stringify(raw));
      out.push(G.Settings.load(G.S.storage).voices);
    });
    return out;
  });
  expect(clean).toEqual([false, true, true]);
});

test("saved heard-hints are clean: no inherited keys, at most MAX_SEEN keys, and the blob always fits its cap", async () => {
  const r = await kq(page, () => {
    const G = window.KQ.Game;
    const seen = { constructor: true, toString: true, __proto__: true };
    for (let i = 0; i < 200; i += 1)
      seen[
        "k" +
          "abcdefghijklmnopqrstuvwxyz"[i % 26].repeat(2) +
          "-" +
          "x".repeat(18) +
          String.fromCharCode(97 + (i % 26)) +
          String.fromCharCode(97 + ((i / 26) | 0))
      ] = true;
    localStorage.setItem("kampung-quest:prefs", JSON.stringify({ seen }));
    G.Settings.load(G.S.storage);
    const keys = Object.keys(G.Settings.prefs.seen);
    G.Settings.save(G.S.storage);
    const stored = localStorage.getItem("kampung-quest:prefs");
    G.Say.reset();
    G.Settings.save(G.S.storage);
    return {
      heard: G.Say.heard("constructor"),
      count: keys.length,
      max: G.Settings.MAX_SEEN,
      chars: stored.length,
    };
  });
  expect(r.heard, "'constructor' is not a heard hint").toBe(false);
  expect(r.count).toBeLessThanOrEqual(r.max);
  expect(r.chars, "a full set of the longest keys still loads back").toBeLessThan(3000);
});

test("a full heard-hint list forgets the OLDEST key for a new hint, and the word table stays under MAX_SEEN", async () => {
  const r = await kq(page, () => {
    const G = window.KQ.Game;
    const hinted = Object.keys(G.ActionWords.TABLE).filter((k) => G.ActionWords.TABLE[k].say);
    const real = G.Voice.hint;
    G.Voice.hint = () => true; // patch one method, restore it below
    try {
      G.Say.reset();
      const max = G.Settings.MAX_SEEN;
      for (let i = 0; i < max; i += 1)
        G.Settings.prefs.seen[
          "old-" + "abcdefghij"[i % 10] + "-" + String.fromCharCode(97 + ((i / 10) | 0))
        ] = true;
      const first = Object.keys(G.Settings.prefs.seen)[0];
      const said = G.Say("fresh-hint", "A new hint.");
      return {
        hinted: hinted.length,
        max,
        said,
        heard: G.Say.heard("fresh-hint"),
        count: Object.keys(G.Settings.prefs.seen).length,
        firstGone: !G.Settings.prefs.seen[first],
        again: G.Say("fresh-hint", "A new hint."),
      };
    } finally {
      G.Voice.hint = real;
      G.Say.reset();
      G.Settings.save(G.S.storage);
    }
  });
  expect(r.hinted, "the word table has fewer hint keys than MAX_SEEN").toBeLessThan(r.max);
  expect(r.said, "the new hint is spoken").toBe(true);
  expect(r.heard).toBe(true);
  expect(r.count).toBeLessThanOrEqual(r.max);
  expect(r.firstGone, "the oldest key made room").toBe(true);
  expect(r.again, "and it is not repeated").toBe(false);
});

test("a device with no speechSynthesis: the game still talks on screen, silently, with no error", async ({
  browser,
}) => {
  const quiet = await browser.newPage({ viewport: { width: 1100, height: 700 } });
  const errors = [];
  quiet.on("pageerror", (e) => errors.push(e.message));
  await quiet.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    delete window.SpeechSynthesisUtterance;
  });
  await boot(quiet);
  await openDialogue(quiet, { id: "nenek", name: "Nenek", lines: ["Hello there"] });
  await expect(quiet.locator(".kq-bubble-text")).toHaveText("Hello there");
  const v = await voice(quiet);
  expect(v.supported).toBe(false);
  expect(v.spoken).toBe(0);
  expect(v.refused.unsupported).toBeGreaterThanOrEqual(1);
  await kq(quiet, walkAtNeighbour, "nenek");
  expect(errors).toEqual([]);
  await quiet.close();
});
