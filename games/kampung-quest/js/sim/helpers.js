/* ============================================================================
 * FILE: helpers.js
 * PURPOSE: The "helpers": named people who stand at a place in the town centre, on the Hajj road,
 *          in Makkah and in Madinah and offer or finish missions (a kiosk keeper, a station
 *          officer, a volunteer, a lost child and its parent ...). Like the Haramain guides they
 *          are talkable neighbours with a profile, but not in NPC_IDS: no routine, they stand
 *          where they are put, and only the world of their region builds them.
 * BUSINESS CONTEXT: PLAY-019 "missions offered contextually by nearby people and places".
 *   Muslim helpers open with the salaam; the others use a plain greeting (the missions-data rule).
 * DEPENDENCIES: ids.js (NPC_PROFILE, CHAT) loads first; missions-data.js for CHAT.
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/missions-flex.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const PI = Math.PI;

  /** A helper record: where it stands (a POI plus an offset, in metres) and what it is like. */
  function helper(name, muslim, adult, region, poi, dx, dz, face, role) {
    return { name, muslim, adult, region, poi, dx, dz, heading: face, role };
  }

  const HELPERS = {
    kak_lina: helper("Kak Lina", true, true, "kampung", "block_483", -3.4, 0, PI / 2, "neighbour"),
    ranger_mei: helper("Ranger Mei", false, true, "kampung", "mangrove", 1.6, 1.4, PI, "ranger"),
    abang_hafiz: helper(
      "Abang Hafiz",
      true,
      true,
      "kampung",
      "water_park",
      2.4,
      -1,
      0,
      "lifeguard",
    ),
    pakcik_man: helper("Pakcik Man", true, true, "kampung", "pasir_jetty", 1, 0, PI / 2, "angler"),
    kid_priya: helper("Priya", false, false, "kampung", "pasir_maze", 1.8, 1, 0, "birthday girl"),
    cik_dewi: helper("Cik Dewi", true, true, "kampung", "mall_kiosk", 2.2, 1.6, PI, "kiosk keeper"),
    aunty_rose: helper("Aunty Rose", false, true, "kampung", "mall_floor", -3, 1.5, PI, "cat lady"),
    mr_tan: helper("Mr Tan", false, true, "kampung", "mrt_town", 3, 3.5, PI, "station officer"),
    pakcik_ghani: helper(
      "Pakcik Ghani",
      true,
      true,
      "kampung",
      "bazaar",
      3,
      -2,
      PI,
      "bazaar friend",
    ),
    kid_aina: helper("Aina", true, false, "kampung", "town_plaza", 3, 2.5, PI, "lost child"),
    puan_zainab: helper(
      "Puan Zainab",
      true,
      true,
      "kampung",
      "bus_town",
      2.5,
      2,
      PI,
      "Aina's mother",
    ),
    pakcik_salleh: helper(
      "Pakcik Salleh",
      true,
      true,
      "kampung",
      "bay_jetty",
      -2.6,
      0.2,
      PI,
      "boatman",
    ),
    cik_melati: helper(
      "Cik Melati",
      true,
      true,
      "kampung",
      "rumah_gelam",
      3.2,
      -1,
      0,
      "museum guide",
    ),
    abang_faris: helper(
      "Abang Faris",
      true,
      true,
      "kampung",
      "lorong_warna",
      5,
      1.2,
      PI,
      "mural painter",
    ),
    pakcik_hamzah: helper(
      "Pakcik Hamzah",
      true,
      true,
      "haramain",
      "mina",
      3,
      3,
      PI,
      "water volunteer",
    ),
    brother_yusuf: helper(
      "Brother Yusuf",
      true,
      true,
      "haramain",
      "gate",
      8,
      6,
      PI,
      "shuttle helper",
    ),
    hajjah_ruqayyah: helper(
      "Hajjah Ruqayyah",
      true,
      true,
      "haramain",
      "forecourt",
      -3,
      2,
      PI,
      "mother",
    ),
    kid_ilyas: helper("Ilyas", true, false, "haramain", "gate", -5, 4, PI, "lost child"),
    uncle_idris: helper(
      "Uncle Idris",
      true,
      true,
      "haramain",
      "souq_hijaz",
      -3,
      2.2,
      PI,
      "souq keeper",
    ),
    khalah_maryam: helper(
      "Khalah Maryam",
      true,
      true,
      "haramain",
      "kiswah_workshop",
      2.4,
      0.6,
      0,
      "embroiderer",
    ),
    brother_tariq: helper(
      "Brother Tariq",
      true,
      true,
      "haramain",
      "makkah_station",
      4,
      2.5,
      PI,
      "station guide",
    ),
    amm_salim: helper("Amm Salim", true, true, "haramain", "rose_house", -4, 2.5, 0, "rose farmer"),
    khalah_huda: helper("Khalah Huda", true, true, "haramain", "shubra_palace", 3.5, 0.5, 0, "museum keeper"), // prettier-ignore
    abu_faris: helper(
      "Abu Faris",
      true,
      true,
      "haramain",
      "taif_horses",
      3,
      -3,
      PI,
      "horse keeper",
    ),
    pakcik_anwar: helper("Pakcik Anwar", true, true, "haramain", "nabGate", 4, 3, PI, "volunteer"),
    kid_zayd: helper("Zayd", true, false, "haramain", "busStop", -3, 3, PI, "little boy"),
  };

  const HELPER_CHAT = {
    kak_lina: [
      "Assalamualaikum, neighbour! The lift is so shiny today.",
      "See you at the playground!",
    ],
    ranger_mei: ["Hello! Walk softly, the birds are listening.", "Mangroves keep our coast safe."],
    abang_hafiz: ["Assalamualaikum! Walk, don't run, by the pool.", "Sunscreen on? Good!"],
    pakcik_man: [
      "Assalamualaikum! Shh, the fish can hear us.",
      "I always put the little ones back.",
    ],
    kid_priya: ["Hi! Is it left or right? I always forget.", "I am going to be seven!"],
    cik_dewi: ["Selamat datang! Everything at my kiosk is halal.", "Busy day at the mall today!"],
    aunty_rose: ["Hello, dear! Have you seen my Coco?", "Cats make a house a home."],
    mr_tan: ["Good day! Mind the gap at the platform.", "Tap in, tap out, and smile."],
    pakcik_ghani: ["Assalamualaikum! The bazaar smells so good.", "Atuk and I are old friends."],
    kid_aina: ["Assalamualaikum! I cannot find my mummy.", "Please stay with me, ya?"],
    puan_zainab: [
      "Assalamualaikum! Aina wanders off so fast.",
      "Thank you for looking out for us.",
    ],
    pakcik_salleh: [
      "Assalamualaikum! My boat has sailed this bay for thirty years.",
      "Sit down, hold on, and look at the water.",
    ],
    cik_melati: [
      "Assalamualaikum! This yellow house is very, very old.",
      "Old things have stories. Look at the shutters!",
    ],
    abang_faris: [
      "Assalamualaikum! I paint what I remember of the kampung.",
      "Blue first, then yellow. That is my secret.",
    ],
    pakcik_hamzah: [
      "Assalamualaikum! Cold water for the guests of Allah.",
      "A cup of water is a small kindness.",
    ],
    brother_yusuf: [
      "Assalamualaikum! The shuttle runs along the Hajj road.",
      "Mina, Muzdalifah and Arafat: each place has its day.",
    ],
    hajjah_ruqayyah: [
      "Assalamualaikum! My little Ilyas ran ahead.",
      "In a crowd, we hold hands and stay together.",
    ],
    kid_ilyas: ["Assalamualaikum! Where is my mama?", "It is so big here!"],
    uncle_idris: [
      "Assalamualaikum! My grandfather had this shop, and his father too.",
      "Smell the cardamom! That is how you know the way home.",
    ],
    khalah_maryam: [
      "Assalamualaikum! We sew with gold and silver thread.",
      "Slowly, slowly. Beautiful work is never in a hurry.",
    ],
    brother_tariq: [
      "Assalamualaikum! The next train to Madinah is ready.",
      "Stay behind the yellow line, please.",
    ],
    amm_salim: [
      "Assalamualaikum! My family has grown roses on this mountain for a long time.",
      "It takes more than 12,000 roses to make one tola of rose oil. Imagine!",
    ],
    khalah_huda: [
      "Assalamualaikum! Welcome to Shubra palace.",
      "Look gently, and ask me anything.",
    ],
    abu_faris: [
      "Assalamualaikum! A horse likes a soft voice.",
      "The air up here is cool. Good for riding!",
    ],
    pakcik_anwar: [
      "Assalamualaikum! Welcome to Madinah.",
      "Visitors come here from all over the world.",
    ],
    kid_zayd: ["Assalamualaikum! I need to make wudu.", "Do you know where the taps are?"],
  };

  /** Ids of the helpers a region builds ("kampung" or "haramain"). */
  function helpersOf(region) {
    return Object.keys(HELPERS).filter((id) => HELPERS[id].region === region);
  }

  Object.keys(HELPERS).forEach(function (id) {
    const h = HELPERS[id];
    KQ.Sim.NPC_PROFILE[id] = { name: h.name, muslim: h.muslim, adult: h.adult, helper: true };
    KQ.Sim.CHAT[id] = HELPER_CHAT[id];
  });

  KQ.Sim.HELPERS = HELPERS;
  KQ.Sim.helpersOf = helpersOf;
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
