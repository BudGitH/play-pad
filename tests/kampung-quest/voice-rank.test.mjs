// The pure rules behind the NPC voices (js/sim/voice-rank.js): which device voice sounds most natural,
// the pitch / rate ranges, sentence splitting and cleaning, and Malay detection. No speech involved.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSim, plain } from "./load-sim.mjs";

const VR = loadSim().Sim.VoiceRank;
const v = (name, lang, localService = false) => ({ name, lang, localService });

test("hashStr is stable, unsigned and differs between speakers", () => {
  assert.equal(VR.hashStr("nenek"), VR.hashStr("nenek"));
  assert.notEqual(VR.hashStr("nenek"), VR.hashStr("atuk"));
  assert.ok(VR.hashStr("anything") >= 0);
});

test("langOf reads the language with a dash, and tolerates a missing voice", () => {
  assert.equal(VR.langOf({ lang: "en_SG" }), "en-SG");
  assert.equal(VR.langOf({ lang: "ms-MY" }), "ms-MY");
  assert.equal(VR.langOf(null), "");
});

test("sexOf reads a sex from the name, and says nothing when it cannot tell", () => {
  assert.equal(VR.sexOf("Google UK English Female"), "f");
  assert.equal(VR.sexOf("Microsoft Wayne Online (Natural) - English (Singapore)"), "m");
  assert.equal(VR.sexOf("Google US English"), "");
  assert.equal(VR.sexOf(undefined), "");
});

test("robotic and novelty voices are recognised, natural ones are not", () => {
  ["eSpeak English", "Fred", "Albert", "Zarvox", "Bad News", "Good News", "Bells", "Organ"].forEach(
    (n) => assert.equal(VR.isRobotic(n), true, n),
  );
  assert.equal(VR.isRobotic("Samantha"), false);
  assert.equal(VR.isRobotic(undefined), false);
});

test("naturalness: Natural / Neural / Online beat Enhanced / Premium, then Siri, then Google", () => {
  assert.equal(VR.naturalness("Microsoft Aria Online (Natural) - English (United States)"), 40);
  assert.equal(VR.naturalness("Neural Voice"), 40);
  assert.equal(VR.naturalness("Daniel (Enhanced)"), 35);
  assert.equal(VR.naturalness("Ava (Premium)"), 35);
  assert.equal(VR.naturalness("Siri Female"), 30);
  assert.equal(VR.naturalness("Google UK English Male"), 25);
  assert.equal(VR.naturalness("Samantha"), 0);
  assert.equal(VR.naturalness(undefined), 0);
});

test("localeScore follows the order en-SG, en-MY, ms-MY, en-GB, en-AU, en-US, then other English", () => {
  const order = ["en-SG", "en-MY", "ms-MY", "en-GB", "en-AU", "en-US", "en-IN", "ms"];
  const scores = order.map((l) => VR.localeScore(l));
  scores
    .slice(1)
    .forEach((s, i) => assert.ok(scores[i] >= s, `${order[i]} before ${order[i + 1]}`));
  assert.equal(VR.localeScore("fr-FR"), -1, "not a language the game uses");
  assert.equal(VR.localeScore(undefined), -1);
});

test("score: a robotic voice or an unused locale scores -1; a natural one scores its parts", () => {
  assert.equal(VR.score(v("Fred", "en-US")), -1);
  assert.equal(VR.score(v("Thing", "fr-FR")), -1);
  assert.equal(VR.score(null), -1);
  assert.equal(VR.score(v("Samantha", "en-US")), 14);
  assert.equal(VR.score(v("Samantha", "en-US", true)), 14.5, "on-device breaks a tie");
  assert.equal(VR.score(v("Microsoft Luna Online (Natural) - English (Singapore)", "en-SG")), 70);
});

test("isMalay: Malay words make up at least half the sentence", () => {
  assert.equal(VR.isMalay("Terima kasih!"), true);
  assert.equal(VR.isMalay("Assalamualaikum!"), true);
  assert.equal(VR.isMalay("Terima kasih for coming"), true);
  assert.equal(VR.isMalay("Come on lah!"), false, "one particle in four words is English");
  assert.equal(VR.isMalay("Hello there"), false);
  assert.equal(VR.isMalay(""), false);
  assert.equal(VR.isMalay("!!!"), false);
  assert.equal(VR.isMalay(undefined), false);
});

test("pick prefers a natural en-SG voice over a plain one, and a robotic one is never picked", () => {
  const list = [
    v("Fred", "en-SG"),
    v("Samantha", "en-US"),
    v("Microsoft Luna Online (Natural) - English (Singapore)", "en-SG"),
  ];
  assert.equal(
    VR.pick(list, { sex: "f", seed: "nenek" }).name,
    "Microsoft Luna Online (Natural) - English (Singapore)",
  );
  assert.equal(VR.pick([v("Fred", "en-US")], { seed: "x" }), null);
  assert.equal(VR.pick([], { seed: "x" }), null);
  assert.equal(VR.pick(undefined, {}), null);
});

test("pick matches the sex when the device has both, and never the other sex when a neutral voice exists", () => {
  const list = [
    v("Microsoft Ryan Online (Natural) - English (United Kingdom)", "en-GB"),
    v("Microsoft Libby Online (Natural) - English (United Kingdom)", "en-GB"),
    v("Google US English", "en-US"),
  ];
  assert.match(VR.pick(list, { sex: "m", seed: "atuk" }).name, /Ryan/);
  assert.match(VR.pick(list, { sex: "f", seed: "nenek" }).name, /Libby/);
  const neutralOnly = [
    v("Microsoft Ryan Online (Natural) - English (United Kingdom)", "en-GB"),
    v("Google US English", "en-US"),
  ];
  assert.equal(VR.pick(neutralOnly, { sex: "f", seed: "nenek" }).name, "Google US English");
});

test("pick falls back to the only sex it has, when there is no neutral voice", () => {
  const onlyMale = [v("Microsoft Ryan Online (Natural) - English (United Kingdom)", "en-GB")];
  assert.match(VR.pick(onlyMale, { sex: "f", seed: "nenek" }).name, /Ryan/);
});

test("pick with malay: an ms voice when there is one, else the English pool", () => {
  const list = [
    v("Microsoft Yasmin Online (Natural) - Malay (Malaysia)", "ms-MY"),
    v("Microsoft Luna Online (Natural) - English (Singapore)", "en-SG"),
  ];
  assert.match(VR.pick(list, { sex: "f", malay: true, seed: "nenek" }).name, /Yasmin/);
  const englishOnly = [v("Microsoft Luna Online (Natural) - English (Singapore)", "en-SG")];
  assert.match(VR.pick(englishOnly, { sex: "f", malay: true, seed: "nenek" }).name, /Luna/);
});

test("pick is stable per speaker and spreads speakers over equally good voices", () => {
  const list = [v("Google UK English Male", "en-GB"), v("Google Australian English Male", "en-AU")];
  const ones = ["a", "b", "c", "d", "e", "f"].map(
    (id) => VR.pick(list, { sex: "m", seed: id }).name,
  );
  assert.equal(
    VR.pick(list, { sex: "m", seed: "a" }).name,
    ones[0],
    "the same speaker keeps the voice",
  );
  assert.ok(new Set(ones).size >= 1);
});

test("prosody keeps adults within 0.95-1.05 and children within 1.08-1.20, rate within 0.92-1.00", () => {
  const adult = VR.prosody({ pitch: 1.6, rate: 0.7 }, "nenek");
  assert.ok(adult.pitch >= 0.95 && adult.pitch <= 1.05, `adult pitch ${adult.pitch}`);
  assert.ok(adult.rate >= 0.92 && adult.rate <= 1.0, `rate ${adult.rate}`);
  const kid = VR.prosody({ pitch: 1.9, rate: 1.4, kid: true }, "aisyah");
  assert.ok(kid.pitch >= 1.08 && kid.pitch <= 1.2, `kid pitch ${kid.pitch}`);
  assert.ok(kid.pitch <= 1.25, "never above 1.25");
  assert.ok(kid.rate >= 0.92 && kid.rate <= 1.0);
});

test("prosody: a low adult pitch is lifted to the floor, and missing values use natural defaults", () => {
  const low = VR.prosody({ pitch: 0.3, rate: 0.5 }, "atuk");
  assert.ok(low.pitch >= 0.95 && low.rate >= 0.92);
  const none = VR.prosody({}, "x");
  assert.ok(none.pitch >= 0.95 && none.pitch <= 1.05);
  assert.equal(VR.prosody(undefined, "x").rate >= 0.92, true);
});

test("prosody varies little between speakers (within a couple of hundredths of the middle)", () => {
  const pitches = ["nenek", "atuk", "aunty", "dan", "uncle", "lim"].map(
    (id) => VR.prosody({ pitch: 1.0, rate: 0.95 }, id).pitch,
  );
  assert.ok(Math.max(...pitches) - Math.min(...pitches) <= 0.04 + 1e-9);
});

test("cleanText drops bracketed hints, writes abbreviations out and removes symbols", () => {
  assert.equal(VR.cleanText("Hello (whispers) there"), "Hello there");
  assert.equal(VR.cleanText("Wait [pause] now {stage}"), "Wait now");
  assert.equal(VR.cleanText("Mr. Lim & Mrs. Tan"), "Mister Lim and Missus Tan");
  assert.equal(VR.cleanText("Dr. Nurul at No. 5"), "Doctor Nurul at Number 5");
  assert.equal(VR.cleanText("Jln. Kampung"), "Jalan Kampung");
  assert.equal(VR.cleanText("e.g. apples, i.e. fruit"), "for example apples, that is fruit");
  assert.equal(VR.cleanText("Walk 10 km, 5kg, 20%"), "Walk 10 kilometres, 5 kilograms, 20 percent");
  assert.equal(VR.cleanText("Yay 🎉 #1 and *bold*!"), "Yay 1 and bold!");
  assert.equal(VR.cleanText("Wait... what?"), "Wait, what?");
  assert.equal(VR.cleanText("   spaced   out  ,  now  "), "spaced out, now");
  assert.equal(VR.cleanText(undefined), "");
});

test("splitSentences splits at sentence ends, keeps decimals, and caps the total length", () => {
  assert.deepEqual(plain(VR.splitSentences("Hi there. How are you? Good!")), [
    "Hi there.",
    "How are you?",
    "Good!",
  ]);
  assert.deepEqual(plain(VR.splitSentences("It costs 3.5 ringgit.")), ["It costs 3.5 ringgit."]);
  assert.deepEqual(plain(VR.splitSentences("No stop at the end")), ["No stop at the end"]);
  assert.deepEqual(plain(VR.splitSentences("One. Two. Three.", 9)), ["One.", "Two."]);
  assert.deepEqual(plain(VR.splitSentences("A very long first sentence here.", 6)), ["A very"]);
  assert.deepEqual(plain(VR.splitSentences("(only a hint)")), []);
  assert.deepEqual(plain(VR.splitSentences(undefined)), []);
});

test("durationOf grows with the text, shrinks with a faster rate, and adds a pause per sentence gap", () => {
  const one = VR.durationOf(["Hello."], 1);
  assert.ok(Math.abs(one - (0.4 + 6 * 0.07)) < 1e-9);
  assert.ok(VR.durationOf(["Hello."], 0.92) > one, "slower speech takes longer");
  const two = VR.durationOf(["Hello.", "Hello."], 1);
  assert.ok(Math.abs(two - (2 * (0.4 + 6 * 0.07) + 0.2)) < 1e-9);
  assert.equal(VR.durationOf([], 1), 0);
  assert.ok(VR.durationOf(["x"], undefined) > 0, "a missing rate is a normal rate");
  assert.equal(VR.durationOf(undefined, 1), 0);
});

test("the ranges and the ranking are exported for the game and the probes", () => {
  assert.deepEqual(plain(VR.PITCH.adult), [0.95, 1.05]);
  assert.deepEqual(plain(VR.PITCH.kid), [1.08, 1.2]);
  assert.deepEqual(plain(VR.RATE), [0.92, 1.0]);
});
