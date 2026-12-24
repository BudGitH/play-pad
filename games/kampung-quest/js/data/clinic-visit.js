/* ============================================================================
 * FILE: clinic-visit.js
 * PURPOSE: A visit to the family clinic, card by card (KQ.SHOP_VISITS.kampung.KLINIK): say at the desk why one has come,
 *          take a number and wait, be measured, sit on the couch while the doctor listens to the heart, takes the
 *          temperature and looks into the mouth, get what helps, read the eye chart, choose a sticker.
 * BUSINESS CONTEXT: PLAY-033 ("add a clinic too so users can interact as well, and doctor visits"). Gentle and true: no
 *   needles, no pain, no bad news, free of charge; the advice is plain self-care that any doctor gives a child.
 * SHAPE: as in shop-visits.js, without `see`. Also: `at` the place in the clinic (world/clinic.js `places`), `done` what
 *   the card says once the tapping is over, `host` who speaks (desk | doctor) and the words, `film: "thing"` to look at
 *   what is there instead of at the hero, `title`, `frame`: of the camera (visit-stage.js), `by`: other words or another task for a reason of coming (the first choice).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/shop-visit.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";

  // prettier-ignore
  const STEPS = [
    { at: "desk", host: ["desk", "Selamat datang! What brings you here?"], say: "Tell the nurse why you have come.", title: "At the desk", emoji: "🏥",
      pick: [["check", "💪", "A check-up", "#2f9a74"], ["knee", "🩹", "A sore knee", "#e0665a"], ["cough", "🤧", "A cough", "#5a8fd0"], ["tired", "🥱", "I feel tired", "#8a6fc0"]] },
    { at: "wait", host: ["desk", "Take a seat, please. You are number 12."], say: "Number 12 is yours. Sit down and breathe slowly while you wait.", title: "The waiting room", emoji: "🪑", show: "try_number", hold: "card",
      tap: 3, act: "Breathe", unit: "breath", sound: "breath", bell: "ding", done: "Number 12! It is your turn." },
    { at: "scale", host: ["doctor", "Come in! Step on the scale, please."], say: "Stand tall like a tree, with your heels on the plate.", title: "How tall are you?", frame: "tall", emoji: "📏", show: "none",
      tap: 1, act: "Stand tall", unit: "time", sound: "ding", done: "138 centimetres. You are growing well!" },
    { at: "couch", host: ["doctor", "Now let me listen to your heart."], say: "The doctor listens to your heart. It only tickles a little.", title: "Your heart", frame: "pair", emoji: "❤️", show: "try_heart", hold: "chest", beat: true,
      tap: 5, act: "Listen", unit: "beat", sound: "heart", done: "Lub-dub, lub-dub. A good, strong heart!" },
    { at: "couch", say: "Let us see how warm you are.", title: "Are you warm?", emoji: "🌡️", show: "try_thermo", hold: "card",
      tap: 1, act: "Measure", unit: "time", sound: "ding", glow: true, done: "36.8 degrees. No fever, alhamdulillah.",
      by: { cough: { done: "36.8 degrees. It is only a small cold." } } },
    { at: "couch", host: ["doctor", "Open wide, and say aaah!"], say: "Open your mouth wide and say aaah.", title: "Say aaah", frame: "pair", emoji: "😮", show: "none", face: "surprised",
      tap: 3, act: "Aaah!", unit: "aaah", sound: "aaah", cry: "Aaaah!", done: "Clean teeth! Brush them every morning and every night.",
      by: { cough: { done: "Your throat is a little red. We know what helps." } } },
    { at: "couch", say: "What makes bones and teeth strong?", title: "Strong bones", frame: "pair", emoji: "🦴", right: "milk", yes: "Yes! Milk, and playing outside every day.",
      quiz: [["sweets", "🍬", "Sweets", "#e86a8a"], ["milk", "🥛", "Milk", "#f4f1e8"], ["crisps", "🍟", "Crisps", "#f2b632"]],
      by: {
        knee: { host: ["doctor", "I will clean your knee first."], say: "Your knee is clean now. Which plaster would you like?", title: "A plaster", frame: null, emoji: "🩹", quiz: null, right: null, yes: "It will heal by itself in a few days.",
          pick: [["red", "🔴", "Red", "#e0524a"], ["blue", "🔵", "Blue", "#3f78c8"], ["green", "🟢", "Green", "#3a9a68"], ["yellow", "🟡", "Yellow", "#f2c03a"]], into: "band", show: "try_plaster", hold: "tray" },
        cough: { say: "What is good for a cough?", title: "A cough", emoji: "🍵", right: "warm", yes: "Yes! Warm drinks and rest. Cough into your elbow.",
          quiz: [["ice", "🍧", "Ice", "#8fd0f0"], ["warm", "🍵", "A warm drink", "#c98a4a"], ["shout", "📣", "Shouting", "#e8742c"]] },
        tired: { say: "What helps most when you are tired?", title: "Feeling tired", emoji: "🌙", right: "sleep", yes: "Yes! Children need about ten hours of sleep.",
          quiz: [["tv", "📺", "More TV", "#5a6a80"], ["sweets", "🍬", "Sweets", "#e86a8a"], ["sleep", "🛏️", "Sleep early", "#3f5fa8"]] },
      } },
    { at: "eyes", film: "thing", host: ["doctor", "And now your eyes. Look at the light box."], say: "Which shape is the biggest one?", title: "Your eyes", emoji: "👀", show: "none", right: "star", yes: "Right! And you did not even squint.",
      quiz: [["heart", "❤️", "Heart", "#e0524a"], ["star", "⭐", "Star", "#f2c03a"], ["moon", "🌙", "Moon", "#8a9ad0"]] },
    { at: "eyes", film: "thing", say: "How many moons are in the third row?", title: "Your eyes", emoji: "👀", right: "three", yes: "Three! You have eyes like an eagle.",
      quiz: [["two", "2️⃣", "Two", "#5a8fd0"], ["three", "3️⃣", "Three", "#2f9a74"], ["four", "4️⃣", "Four", "#e8742c"]] },
    { at: "room", host: ["doctor", "Well done! Choose a sticker."], say: "You were very brave. Which sticker do you want?", title: "Your sticker", frame: "pair", emoji: "🌟", show: "try_sticker", hold: "chest",
      pick: [["star", "⭐", "Star", "#f2c03a"], ["heart", "❤️", "Heart", "#e0524a"], ["moon", "🌙", "Moon", "#5a7ad0"]], art: "shape", into: "back" },
  ];

  KQ.SHOP_VISITS.kampung.KLINIK = {
    heals: true,
    make: { title: "The doctor's visit", emoji: "🩺", end: "A {4} sticker for you! Drink water, wash your hands and sleep early.", steps: STEPS }, // prettier-ignore
  };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
