/* ============================================================================
 * FILE: villagers.js
 * PURPOSE: The ten villagers (Ling, Pak Samad, Adi, Tok Wan, Veer, Faiz, Suri, Hadi, Bakri, Zaki): who they
 *          are, what they say, their day in the kampung, where they stroll in Makkah and Madinah, and which
 *          of their looks they wear on a given day.
 * BUSINESS CONTEXT: features/kampung-quest-villagers/requirements.md (AC-4, AC-5): new neighbours beside the
 *   16 of the cast, talkable, with a look that changes from day to day. Like the helpers they have a profile
 *   but are not in NPC_IDS. Only Muslim villagers are in the holy cities (Ling and Veer stay in the kampung).
 * HOW IT WORKS: data plus pure functions, no randomness. js/game/villagers.js puts them in the world and
 *   js/figures/villager-cast.js holds the looks named here.
 * DEPENDENCIES: ids.js (NPC_PROFILE), missions-data.js (CHAT), schedule.js (ROUTINES) load first.
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/villagers.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};

  /** A villager: name, faith, age, voice and looks per region (the first look is the one of day 1). */
  const PEOPLE = {
    ling: {
      name: "Ling",
      muslim: false,
      adult: false,
      female: true,
      voice: { pitch: 1.17, rate: 0.99, sex: "f", kid: true },
      looks: { kampung: ["kurung", "overall", "school", "festive"] },
      chat: ["Hello! I made a list of fun things to do.", "Shall we read at the library later?"],
    },
    samad: {
      name: "Pak Samad",
      muslim: true,
      adult: true,
      elder: true,
      voice: { pitch: 0.96, rate: 0.94, sex: "m" },
      looks: { kampung: ["jacket", "batik", "serban"], haramain: ["haram", "serban"] },
      chat: [
        "Assalamualaikum! Ha ha, what a fine day!",
        "I am carving a wooden boat. Come and see it one day.",
      ],
      holyChat: [
        "Assalamualaikum! My heart is so happy here.",
        "I walk slowly and I thank Allah for every step.",
      ],
    },
    adi: {
      name: "Adi",
      muslim: true,
      adult: false,
      voice: { pitch: 1.15, rate: 1.0, sex: "m", kid: true },
      evening: "melayu",
      looks: { kampung: ["kite", "jersey", "cap", "melayu"], haramain: ["haram", "melayu"] },
      chat: ["Assalamualaikum! The wind is good for my kite!", "Race you to the playground!"],
      holyChat: ["Assalamualaikum! My family is just over there.", "I made du'a for my kite. Hee!"],
    },
    tokwan: {
      name: "Tok Wan",
      muslim: true,
      adult: true,
      elder: true,
      voice: { pitch: 0.95, rate: 0.93, sex: "m" },
      looks: { kampung: ["baju", "garden", "songkok"], haramain: ["haram", "baju"] },
      chat: [
        "Assalamualaikum, dear. My chilli plants are growing well.",
        "Sit with me a while. The shade is nice.",
      ],
      holyChat: [
        "Assalamualaikum. I dreamed of coming here since I was small.",
        "Drink some Zamzam, dear, and make a du'a.",
      ],
    },
    veer: {
      name: "Veer",
      muslim: false,
      adult: false,
      voice: { pitch: 1.12, rate: 1.0, sex: "m", kid: true },
      looks: { kampung: ["blue", "patka", "kurta"] },
      chat: ["Hey! Want to play catch?", "My mum helps me tie up my hair every morning."],
    },
    faiz: {
      name: "Faiz",
      muslim: true,
      adult: false,
      voice: { pitch: 1.14, rate: 0.98, sex: "m", kid: true },
      evening: "melayu",
      looks: { kampung: ["argyle", "science", "melayu"], haramain: ["haram", "melayu"] },
      chat: [
        "Assalamualaikum! I am counting birds. Seven so far!",
        "Do you know why the sky is blue?",
      ],
      holyChat: [
        "Assalamualaikum! I am counting the minarets.",
        "Seven rounds make one tawaf. I counted!",
      ],
    },
    suri: {
      name: "Suri",
      muslim: true,
      adult: false,
      female: true,
      voice: { pitch: 1.2, rate: 0.98, sex: "f", kid: true },
      evening: "tudung",
      looks: { kampung: ["flower", "play", "raya", "tudung"], haramain: ["haram", "tudung"] },
      chat: ["Assalamualaikum! I found a pretty flower.", "The cat likes me best. See?"],
      holyChat: ["Assalamualaikum! Look at all the pigeons!", "The floor is so cool on my feet."],
    },
    hadi: {
      name: "Hadi",
      muslim: true,
      adult: false,
      voice: { pitch: 1.13, rate: 0.98, sex: "m", kid: true },
      evening: "jacket",
      looks: { kampung: ["raglan", "batik", "jacket"], haramain: ["haram"] },
      chat: ["Assalamualaikum! I am drawing our whole street.", "Can I draw you too? Stand still!"],
      holyChat: ["Assalamualaikum! I want to draw this place.", "Everyone here is so kind."],
    },
    bakri: {
      name: "Bakri",
      muslim: true,
      adult: false,
      voice: { pitch: 1.09, rate: 0.96, sex: "m", kid: true },
      evening: "melayu",
      looks: { kampung: ["vest", "tank", "melayu"], haramain: ["haram", "melayu"] },
      chat: [
        "Assalamualaikum! I helped cook today. It smells so good!",
        "I can carry that for you!",
      ],
      holyChat: ["Assalamualaikum! These dates are so sweet.", "I share my water with everyone."],
    },
    zaki: {
      name: "Zaki",
      muslim: true,
      adult: false,
      voice: { pitch: 1.18, rate: 1.0, sex: "m", kid: true },
      evening: "mengaji",
      looks: { kampung: ["red", "green", "mengaji"], haramain: ["haram", "mengaji"] },
      chat: ["Assalamualaikum! I have ten marbles now!", "I read a whole page at Quran class."],
      holyChat: ["Assalamualaikum! It is so big here!", "I know this du'a by heart."],
    },
  };
  const IDS = Object.keys(PEOPLE);

  /** Their day in the kampung: [start hour, place, activity], as in schedule.js. */
  const ROUTINES = {
    ling: day("block_c", ["park", "walk"], ["library", "sit"], ["playground", "play"]),
    samad: day("block_b", ["hawker", "sit"], ["park", "walk"], ["recycling", "walk"]),
    adi: day("block_a", ["park", "play"], ["playground", "play"], ["park", "play"]),
    tokwan: day("block_a", ["park", "walk"], ["hawker", "sit"], ["park", "sit"]),
    veer: day("block_c", ["playground", "play"], ["hawker", "eat"], ["park", "play"]),
    faiz: day("block_b", ["library", "walk"], ["park", "play"], ["library", "sit"]),
    suri: day("block_a", ["playground", "play"], ["park", "walk"], ["playground", "play"]),
    hadi: day("block_b", ["bus_stop", "walk"], ["playground", "play"], ["park", "walk"]),
    bakri: day("block_c", ["hawker", "eat"], ["playground", "play"], ["minimart", "walk"]),
    zaki: day("block_b", ["mosque_gate", "walk"], ["playground", "play"], ["mosque_gate", "walk"]),
  };

  /** A day: at home early, three places out of doors, lunch and evening at home. */
  function day(home, morning, noon, evening) {
    return [
      [0, home, "idle"],
      [7.25, ...morning],
      [10.5, ...noon],
      [13, home, "eat"],
      [14.5, ...evening],
      [18, home, "eat"],
      [20, home, "idle"],
    ];
  }

  /** Where they stroll in the holy cities: a place and an offset (m); the elders stay close to one spot. */
  const HOLY = {
    makkah: {
      samad: ["forecourt", 6, 5],
      tokwan: ["gate", 7, -3],
      adi: ["forecourt", -7, -1],
      faiz: ["clock", 5, 0],
      suri: ["forecourt", 9, 1],
      hadi: ["gate", -8, -4],
      bakri: ["clock", -6, 0],
      zaki: ["forecourt", -9, 6],
    },
    madinah: {
      samad: ["nabGate", 7, -4],
      suri: ["busStop", 6, 4],
      bakri: ["busStop", -6, 5],
      zaki: ["nabGate", -7, -5],
    },
    taif: {
      samad: ["taif_hall", 6, -6],
      faiz: ["flower_market", 0, 6],
      suri: ["fruit_market", -6, 0],
      zaki: ["palace_garden", 6, 6],
      hadi: ["taif_garden", -2, -5],
    },
  };

  /** Ids of the villagers of a region ("kampung" or "haramain"). */
  function villagersOf(region) {
    return IDS.filter((id) => PEOPLE[id].looks[region]);
  }

  /** From this minute the Muslim children wear their long clothes: they go to the mosque for Maghrib and Isyak. */
  const EVENING = 18 * 60;

  /**
   * The look a villager wears on a game day: their own first look on day 1, then the next each day.
   * In the kampung a child who prays at the mosque in the evening changes into long clothes first.
   * @param {string} id villager id; @param {string} region "kampung" or "haramain"
   * @param {number} gameDay 1 or more (anything else counts as day 1)
   * @param {number} [minute] the minute of the day (0 to 1439)
   * @returns {string} the figure's id in KQ.Figures.VILLAGERS
   */
  function lookOf(id, region, gameDay, minute) {
    if (region === "kampung" && minute >= EVENING && PEOPLE[id].evening)
      return id + "_" + PEOPLE[id].evening;
    const looks = PEOPLE[id].looks[region] || PEOPLE[id].looks.kampung;
    const n = Number.isInteger(gameDay) && gameDay > 0 ? gameDay - 1 : 0;
    return id + "_" + looks[n % looks.length];
  }

  /** What a villager says in a region. */
  function chatOf(id, region) {
    const p = PEOPLE[id];
    return (region === "haramain" && p.holyChat) || p.chat;
  }

  IDS.forEach(function (id) {
    const p = PEOPLE[id];
    const profile = { name: p.name, muslim: p.muslim, adult: p.adult, villager: true };
    KQ.Sim.NPC_PROFILE[id] = Object.assign(profile, {
      female: Boolean(p.female),
      elder: Boolean(p.elder),
    });
    KQ.Sim.CHAT[id] = p.chat;
    KQ.Sim.Schedule.ROUTINES[id] = ROUTINES[id];
  });

  KQ.Sim.Villagers = { PEOPLE, IDS, HOLY, villagersOf, lookOf, chatOf };
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
