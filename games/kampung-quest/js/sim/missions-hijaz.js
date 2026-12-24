/* ============================================================================
 * FILE: missions-hijaz.js
 * PURPOSE: Six missions for Makkah's Hijaz quarter (PLAY-033): a first visit, the fast train to Madinah and back, warm
 *          bread for the embroiderer, gold thread for the Kaaba's cloth, photos of the timber balconies, and coffee
 *          for the station guide. They form their own area ("hijaz"), so three are offered a day beside the others.
 * BUSINESS CONTEXT: features/kampung-quest-environment/requirements.md. Every food is halal; no fail state; gentle
 *   wording; the givers open with the salaam. Accuracy: the Kaaba's cloth (the kiswah) is black silk embroidered
 *   with gold and silver thread and is renewed every year; nothing here is a ruling.
 * DEPENDENCIES: missions-flex.js (builders), helpers.js (Uncle Idris, Khalah Maryam, Brother Tariq), missions-more.js
 *   (guides, HOLY_POI_IDS), economy.js (dishes).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/missions-flex.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const F = KQ.Sim.Flex;
  const step = F.step;
  const any = F.any;
  const m = F.mission;
  const photo = (place, label) => step("photo", place, label, { verb: "Photo" });
  /** Offered in Makkah only (the souq is there), in the quarter's own area. */
  const HERE = (more) =>
    Object.assign({ region: "haramain", area: "hijaz", needs: ["souq_hijaz"] }, more || {});

  const LIST = [
    m(
      "hz_visit",
      "The old quarter",
      "Kampung lama Hijaz",
      "guide_makkah",
      [
        [
          "Assalamualaikum! Walk south down the street and you will find old Makkah houses.",
          "They have wooden balconies called rawashin. See the square, then the great house.",
        ],
        ["The Hijaz square, then a photo of Bayt Al-Hijaz."],
        ["Masha'Allah! The carved wood keeps a room cool and lets the breeze in."],
      ],
      [
        step("goto", "hijaz_square", "Walk to the Hijaz square"),
        photo("bayt_hijaz", "Take a photo of Bayt Al-Hijaz"),
        step("talk", "guide_makkah", "Tell Ustaz Bilal"),
      ],
      { coins: 8, stickers: ["sticker_hijazvisit"] },
      HERE({ givers: ["uncle_idris"] }),
    ),
    m(
      "hz_train",
      "To Madinah and back",
      "Naik kereta laju",
      "brother_tariq",
      [
        [
          "Assalamualaikum! Have you ever been on a train as fast as the wind?",
          "Ride to Madinah and come back again. It is free, and there is a window for you!",
        ],
        ["Take the fast train to Madinah, then take it back to Makkah."],
        ["Alhamdulillah, safe and sound! Two blessed cities in one day."],
      ],
      [
        step("take", "madinah_station", "Ride the fast train to Madinah"),
        step("take", "makkah_station", "Ride the fast train back to Makkah"),
        step("talk", "brother_tariq", "Tell Brother Tariq"),
      ],
      { coins: 9, stickers: ["sticker_fasttrain"] },
      HERE(),
    ),
    m(
      "hz_tamees",
      "Warm bread for the workshop",
      "Roti panas untuk bengkel",
      "khalah_maryam",
      [
        [
          "Assalamualaikum! We have been sewing since sunrise, and I can smell the oven.",
          "Please bring me a warm tamees bread from the cart on the square.",
        ],
        ["Tamees and beans from the cart on the Hijaz square."],
        ["Jazakallah khair! Bismillah. Mmm, still warm."],
      ],
      [
        step("buy", "stall_hijaz_tamees", "Buy tamees and beans", { item: "hz_tamees" }),
        step("deliver", "khalah_maryam", "Take it to Khalah Maryam", { item: "hz_tamees" }),
      ],
      { coins: 7, stickers: ["sticker_tamees"] },
      HERE(),
    ),
    m(
      "hz_thread",
      "Gold thread",
      "Benang emas",
      "uncle_idris",
      [
        [
          "Assalamualaikum! The Kaaba wears a new cloth every year, sewn with gold thread.",
          "New thread has come to my shop. Tell Khalah Maryam at the workshop, and see her work!",
        ],
        ["The Kiswah workshop is west of the square, past the balcony lane."],
        ["She will be so happy. Thank you for running so fast!"],
      ],
      [
        step("talk", "khalah_maryam", "Tell Khalah Maryam the thread is here"),
        photo("kiswah_workshop", "Take a photo of the embroidery"),
        step("talk", "uncle_idris", "Tell Uncle Idris"),
      ],
      { coins: 7, stickers: ["sticker_goldthread"] },
      HERE(),
    ),
    m(
      "hz_balconies",
      "Balconies everywhere",
      "Beranda kayu",
      "uncle_idris",
      [
        [
          "Assalamualaikum! My cousin has never seen our quarter.",
          "Please take any two photos for them: the lane, the souq roof or the giant coffee pot.",
        ],
        ["Any two photos in the Hijaz quarter, then show me."],
        ["What good pictures! Now my cousin will want to visit."],
      ],
      [
        any("Take any two photos", 2, [
          photo("zuqaq_rawashin", "Photo in the balcony lane"),
          photo("souq_hijaz", "Photo under the souq roof"),
          photo("dallah_circle", "Photo of the giant coffee pot"),
        ]),
        step("talk", "uncle_idris", "Show Uncle Idris"),
      ],
      { coins: 7, stickers: ["sticker_balconies"] },
      HERE(),
    ),
    m(
      "hz_qahwa",
      "Coffee for the station guide",
      "Qahwa untuk pemandu stesen",
      "brother_tariq",
      [
        [
          "Assalamualaikum! Every train brings more guests, and I must stay at my post.",
          "Could you bring me a small qahwa with dates from the square?",
        ],
        ["Arabic coffee and dates from the cart on the Hijaz square."],
        ["Ahh, cardamom! May Allah reward you."],
      ],
      [
        step("buy", "stall_hijaz_qahwa", "Buy Arabic coffee and dates", { item: "hz_qahwa" }),
        step("deliver", "brother_tariq", "Take it to Brother Tariq", { item: "hz_qahwa" }),
      ],
      { coins: 7, stickers: ["sticker_qahwa"] },
      HERE({ side: { type: "photo", target: "makkah_station", label: "Photo of the station", coins: 1 } }), // prettier-ignore
    ),
  ];

  KQ.Sim.MISSIONS_FLEX = (KQ.Sim.MISSIONS_FLEX || []).concat(LIST);
  [
    ["sticker_hijazvisit", "Hijaz quarter"],
    ["sticker_fasttrain", "Fast train"],
    ["sticker_tamees", "Tamees bread"],
    ["sticker_goldthread", "Gold thread"],
    ["sticker_balconies", "Balconies"],
    ["sticker_qahwa", "Qahwa"],
  ].forEach((p) => KQ.Sim.STICKERS.push({ id: p[0], name: p[1] }));
  [
    "hijaz_square",
    "souq_hijaz",
    "zuqaq_rawashin",
    "masjid_hijaz",
    "bayt_hijaz",
    "kiswah_workshop",
    "hijaz_garden",
    "dallah_circle",
    "makkah_station",
    "madinah_station",
    "stall_hijaz_tamees",
    "stall_hijaz_qahwa",
  ].forEach((id) => KQ.Sim.HOLY_POI_IDS.push(id));
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
