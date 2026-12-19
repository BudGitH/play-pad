/* ============================================================================
 * FILE: missions-hajj.js
 * PURPOSE: Seventeen new Makkah and Madinah missions (PLAY-019): the Hajj road (pilgrims' shuttle,
 *          Mina, Arafat, Muzdalifah and the Jamarat), water for pilgrims, seven pebbles, dates from
 *          the souq, a lost child, zamzam, photos and a little boy who needs the wudu place.
 * BUSINESS CONTEXT: features/kampung-quest-missions/requirements.md (AC-M2, AC-M10). Religious
 *   accuracy: the places come in their real order (Mina, Arafat, Muzdalifah, then the Jamarat at
 *   Mina); the pebbles are seven for the first day (picked up, never thrown: no game violence);
 *   there is no ruling and nobody is depicted but ordinary visitors; du'a at Arafat is "ask Allah
 *   for good things", nothing more. Every mission needs a place that only its city has, so Makkah
 *   missions never show in Madinah and the other way round.
 * DEPENDENCIES: missions-flex.js (builders), helpers.js, missions-more.js (guides, HOLY_POI_IDS).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/missions-flex.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const F = KQ.Sim.Flex;
  const step = F.step;
  const any = F.any;
  const m = F.mission;
  const H = (area, needs, more) => Object.assign({ region: "haramain", area, needs }, more || {});

  /** Reach a Hajj place by the shuttle or on foot: either way is fine. */
  const reach = (id, name) =>
    any("Get to " + name + " by shuttle or on foot", 1, [
      step("take", id, "Ride the shuttle to " + name),
      step("goto", id, "Walk to " + name),
    ]);

  const HAJJ = [
    m(
      "hj_water_mina",
      "Cold water for pilgrims",
      "Air sejuk untuk jemaah",
      "pakcik_hamzah",
      [
        [
          "Assalamualaikum! The sun is warm and the pilgrims are thirsty.",
          "Please give a cup of water to three pilgrims. Smile as you do it!",
        ],
        ["Give water to three pilgrims, then come back to me."],
        ["Jazakallah khair! A cup of water is a small kindness."],
      ],
      [
        step("greet", "people", "Give water to 3 pilgrims", { count: 3, verb: "Give water" }),
        step("talk", "pakcik_hamzah", "Tell Pakcik Hamzah"),
      ],
      { coins: 7, stickers: ["sticker_minawater"] },
      H("hajj", ["mina"]),
    ),
    m(
      "hj_shuttle_arafat",
      "Shuttle to Arafat",
      "Bas ke Arafah",
      "brother_yusuf",
      [
        [
          "Assalamualaikum! Arafat is the great plain of Hajj.",
          "Ride the shuttle to Arafat. There, stand quietly and ask Allah for good things for your family.",
        ],
        ["Take the shuttle from the Haram stop to Arafat, then make du'a."],
        ["Ameen. May Allah accept it."],
      ],
      [
        step("take", "arafah", "Ride the shuttle to Arafat"),
        step("dua", "arafah", "Make du'a at Arafat", { verb: "Du'a" }),
      ],
      { coins: 8, stickers: ["sticker_arafat"] },
      H("hajj", ["arafah"]),
    ),
    m(
      "hj_pebbles",
      "Seven pebbles at Muzdalifah",
      "Tujuh batu kecil di Muzdalifah",
      "brother_yusuf",
      [
        [
          "Assalamualaikum! At Muzdalifah pilgrims pick up small pebbles.",
          "Collect seven pebbles for the first day, then walk to the Jamarat and see where they are used.",
        ],
        ["Seven pebbles at Muzdalifah, then visit the Jamarat."],
        ["Alhamdulillah. Seven pebbles, kept safe."],
      ],
      [
        reach("muzdalifah", "Muzdalifah"),
        step("collect", "muzdalifah", "Pick up 7 pebbles", { count: 7, item: "pebble" }),
        step("goto", "jamarat", "Walk to the Jamarat"),
      ],
      { coins: 9, stickers: ["sticker_pebbles"] },
      H("hajj", ["muzdalifah"]),
    ),
    m(
      "hj_road_order",
      "The Hajj road, in order",
      "Jalan Haji mengikut susunan",
      "brother_yusuf",
      [
        [
          "Assalamualaikum! Hajj goes place by place: Mina, then Arafat, then Muzdalifah, then Mina again with the Jamarat.",
          "Follow the road in that order. Go by shuttle or on foot.",
        ],
        ["Mina, Arafat, Muzdalifah, then the Jamarat."],
        ["Masya-Allah! Now you know the way of the road."],
      ],
      [
        reach("mina", "Mina"),
        reach("arafah", "Arafat"),
        reach("muzdalifah", "Muzdalifah"),
        step("goto", "jamarat", "Walk to the Jamarat"),
      ],
      { coins: 10, stickers: ["sticker_hajjroad"] },
      H("hajj", ["jamarat"]),
    ),
    m(
      "hj_shuttle_round",
      "A round trip by shuttle",
      "Pergi balik dengan bas",
      "brother_yusuf",
      [
        [
          "Assalamualaikum! The pilgrims' shuttle runs both ways.",
          "Ride to Mina and then back to the Haram.",
        ],
        ["Shuttle to Mina, then shuttle back to the Haram."],
        ["Welcome back! A smooth ride, alhamdulillah."],
      ],
      [
        step("take", "mina", "Ride the shuttle to Mina"),
        step("take", "haram", "Ride the shuttle back to the Haram"),
      ],
      { coins: 7, stickers: ["sticker_shuttleround"] },
      H("hajj", ["mina"]),
    ),
    m(
      "hj_dates_family",
      "Dates for the family",
      "Kurma untuk keluarga",
      "guide_makkah",
      [
        [
          "Assalamualaikum! Your family at home would love dates from the souq.",
          "Buy a box at the dates kiosk and take it up to your family's tower.",
        ],
        ["Dates from the souq, then home to the family."],
        ["Alhamdulillah, sweet dates for everyone."],
      ],
      [
        step("buy", "souq_makkah_dates", "Buy dates at the souq", { item: "dates" }),
        step("goto", "home", "Take the dates home"),
      ],
      { coins: 6, stickers: ["sticker_datesfamily"] },
      H("makkah", ["safa"]),
    ),
    m(
      "hj_lost_child",
      "Take Ilyas to his mother",
      "Hantar Ilyas kepada ibunya",
      "hajjah_ruqayyah",
      [
        [
          "Assalamualaikum! My little Ilyas ran ahead and I cannot see him.",
          "He is near the Haram gate. Please bring him to me at the hotel forecourt.",
        ],
        ["Ilyas will walk with you. His mother is at the hotel forecourt."],
        ["Alhamdulillah! Thank you, may Allah reward you."],
      ],
      [
        step("talk", "kid_ilyas", "Ask Ilyas to come with you", {
          line: "Assalamualaikum! Okay, I will stay close. Let us find Mama!",
        }),
        step("escort", "forecourt", "Walk Ilyas to the hotel forecourt", { who: "kid_ilyas" }),
        step("talk", "hajjah_ruqayyah", "Tell Hajjah Ruqayyah", {
          line: "Ilyas! Alhamdulillah. In a crowd we hold hands, ya?",
        }),
      ],
      { coins: 9, stickers: ["sticker_ilyas"] },
      H("makkah", ["safa"]),
    ),
    m(
      "hj_zamzam_sip",
      "A sip of zamzam",
      "Seteguk zamzam",
      "guide_makkah",
      [
        [
          "Assalamualaikum! The zamzam taps are a blessing of Makkah.",
          "Go to the zamzam taps and drink a little. Say Bismillah first and Alhamdulillah after.",
        ],
        ["Zamzam taps, then tell me."],
        ["Alhamdulillah. May it refresh you."],
      ],
      [
        step("sip", "zamzam", "Drink zamzam at the taps", { verb: "Drink" }),
        step("talk", "guide_makkah", "Tell Ustaz Bilal"),
      ],
      { coins: 5, stickers: ["sticker_zamzamsip"] },
      H("makkah", ["safa"]),
    ),
    m(
      "hj_clock_photo",
      "Photos of Makkah",
      "Gambar Makkah",
      "guide_makkah",
      [
        [
          "Assalamualaikum! Visitors love pictures of the clock tower.",
          "Take one photo of the clock tower, and one at the gate or at the zamzam taps.",
        ],
        ["The clock tower, then the gate or the taps."],
        ["Beautiful pictures. Jazakallah khair."],
      ],
      [
        step("photo", "clock", "Photo of the clock tower", { verb: "Photo" }),
        any("Take one more photo", 1, [
          step("photo", "gate", "Photo at the gate", { verb: "Photo" }),
          step("photo", "zamzam", "Photo at the zamzam taps", { verb: "Photo" }),
        ]),
        step("talk", "guide_makkah", "Show Ustaz Bilal"),
      ],
      { coins: 7, stickers: ["sticker_makkahphotos"] },
      H("makkah", ["safa"]),
    ),
    m(
      "hj_kids_hello",
      "Say hi to the children",
      "Beri salam kepada kanak-kanak",
      "hajjah_ruqayyah",
      [
        [
          "Assalamualaikum! The children here come from many countries.",
          "Say salaam to two children. Friends are everywhere!",
        ],
        ["Say hi to two children, then tell me."],
        ["Jazakallah khair! You made them smile."],
      ],
      [
        step("greet", "kids", "Say hi to 2 children", { count: 2, verb: "Say hi" }),
        step("talk", "hajjah_ruqayyah", "Tell Hajjah Ruqayyah"),
      ],
      { coins: 5, stickers: ["sticker_kidshello"] },
      H("makkah", ["safa"]),
    ),
    m(
      "hj_helpful_places",
      "Helpful places at the Haram",
      "Tempat berguna di Haram",
      "guide_makkah",
      [
        [
          "Assalamualaikum! A good visitor knows where to wash for prayer and where to drink.",
          "Find any two: the wudu place, the zamzam taps or Safa.",
        ],
        ["Any two of the wudu place, the zamzam taps and Safa."],
        ["Alhamdulillah. You will never be lost here."],
      ],
      [
        any("Visit any two helpful places", 2, [
          step("goto", "wudu", "Walk to the wudu place"),
          step("goto", "zamzam", "Walk to the zamzam taps"),
          step("goto", "safa", "Walk to Safa"),
        ]),
        step("talk", "guide_makkah", "Tell Ustaz Bilal"),
      ],
      { coins: 6, stickers: ["sticker_helpfulplaces"] },
      H("makkah", ["safa"]),
    ),
  ];

  const MADINAH = [
    m(
      "md_dates_gift",
      "Dates from Madinah",
      "Kurma dari Madinah",
      "guide_madinah",
      [
        [
          "Assalamualaikum! Madinah is known for its dates.",
          "Buy dates at the souq and bring them to me. We will share them.",
        ],
        ["Dates from the souq, then Ustazah Mariam."],
        ["Alhamdulillah, so sweet! Let us share them."],
      ],
      [
        step("buy", "souq_madinah_dates", "Buy dates at the souq", { item: "dates" }),
        step("deliver", "guide_madinah", "Bring the dates to Ustazah Mariam", { item: "dates" }),
      ],
      { coins: 6, stickers: ["sticker_madinahdates"] },
      H("madinah", ["quba"]),
    ),
    m(
      "md_water_visitors",
      "Water for the visitors",
      "Air untuk pengunjung",
      "pakcik_anwar",
      [
        [
          "Assalamualaikum! The visitors have walked far.",
          "Give a cup of water to three of them, with a smile.",
        ],
        ["Give water to three visitors, then come back."],
        ["Jazakallah khair! You are a kind helper."],
      ],
      [
        step("greet", "people", "Give water to 3 visitors", { count: 3, verb: "Give water" }),
        step("talk", "pakcik_anwar", "Tell Pakcik Anwar"),
      ],
      { coins: 7, stickers: ["sticker_madinahwater"] },
      H("madinah", ["quba"]),
    ),
    m(
      "md_wudu_help",
      "Show Zayd the wudu place",
      "Tunjuk Zayd tempat wudu",
      "pakcik_anwar",
      [
        [
          "Assalamualaikum! A little boy named Zayd wants to make wudu before prayer.",
          "He is near the bus stop. Please walk him to the wudu taps.",
        ],
        ["Zayd will follow you to the wudu taps."],
        ["Alhamdulillah. Now he can pray. Thank you!"],
      ],
      [
        step("talk", "kid_zayd", "Ask Zayd to come with you", {
          line: "Assalamualaikum! Yes please, I want to be clean for prayer.",
        }),
        step("escort", "mosque_wudu", "Walk Zayd to the wudu taps", { who: "kid_zayd" }),
        step("talk", "pakcik_anwar", "Tell Pakcik Anwar"),
      ],
      { coins: 9, stickers: ["sticker_zayd"] },
      H("madinah", ["quba"]),
    ),
    m(
      "md_two_places",
      "Two places to visit",
      "Dua tempat untuk dilawati",
      "guide_madinah",
      [
        [
          "Assalamualaikum! Madinah has many places to see.",
          "Visit Quba and the foot of Uhud. Go in any order, by bike, car or on foot.",
        ],
        ["Quba and Uhud, in any order."],
        ["Alhamdulillah! A good day of visiting."],
      ],
      [
        any("Visit Quba and Uhud", 2, [
          step("goto", "quba", "Walk to Quba"),
          step("goto", "uhud", "Walk to Uhud"),
        ]),
        step("talk", "guide_madinah", "Tell Ustazah Mariam"),
      ],
      { coins: 8, stickers: ["sticker_twoplaces"] },
      H("madinah", ["quba"]),
    ),
    m(
      "md_gate_photo",
      "A photo of the gate",
      "Gambar pintu masjid",
      "pakcik_anwar",
      [
        [
          "Assalamualaikum! Visitors send pictures to their families.",
          "Take a photo at the mosque gate or at Quba. Either one is lovely.",
        ],
        ["A photo at the mosque gate or at Quba."],
        ["Beautiful! Their families will be happy."],
      ],
      [
        any("Take a photo", 1, [
          step("photo", "nabGate", "Photo at the mosque gate", { verb: "Photo" }),
          step("photo", "quba", "Photo at Quba", { verb: "Photo" }),
        ]),
        step("talk", "pakcik_anwar", "Show Pakcik Anwar"),
      ],
      { coins: 6, stickers: ["sticker_madinahgate"] },
      H("madinah", ["quba"]),
    ),
    m(
      "md_kids_hello",
      "Say hi to the children",
      "Beri salam kepada kanak-kanak",
      "guide_madinah",
      [
        ["Assalamualaikum! Children visit Madinah too.", "Say salaam to two of them."],
        ["Say hi to two children, then tell me."],
        ["Jazakallah khair! Madinah feels warmer."],
      ],
      [
        step("greet", "kids", "Say hi to 2 children", { count: 2, verb: "Say hi" }),
        step("talk", "guide_madinah", "Tell Ustazah Mariam"),
      ],
      { coins: 5, stickers: ["sticker_madinahkids"] },
      H("madinah", ["quba"]),
    ),
  ];

  KQ.Sim.MISSIONS_FLEX = (KQ.Sim.MISSIONS_FLEX || []).concat(HAJJ, MADINAH);
  [
    ["sticker_minawater", "Water at Mina"],
    ["sticker_arafat", "Arafat du'a"],
    ["sticker_pebbles", "Seven pebbles"],
    ["sticker_hajjroad", "The Hajj road"],
    ["sticker_shuttleround", "Shuttle round trip"],
    ["sticker_datesfamily", "Dates for family"],
    ["sticker_ilyas", "Ilyas"],
    ["sticker_zamzamsip", "Zamzam"],
    ["sticker_makkahphotos", "Makkah photos"],
    ["sticker_kidshello", "Children hello"],
    ["sticker_helpfulplaces", "Helpful places"],
    ["sticker_madinahdates", "Madinah dates"],
    ["sticker_madinahwater", "Madinah water"],
    ["sticker_zayd", "Zayd"],
    ["sticker_twoplaces", "Two places"],
    ["sticker_madinahgate", "Madinah gate"],
    ["sticker_madinahkids", "Madinah children"],
  ].forEach((p) => KQ.Sim.STICKERS.push({ id: p[0], name: p[1] }));
  [
    "mina",
    "arafah",
    "muzdalifah",
    "jamarat",
    "home",
    "wudu",
    "souq_makkah_dates",
    "souq_madinah_dates",
  ].forEach((id) => KQ.Sim.HOLY_POI_IDS.push(id));
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
