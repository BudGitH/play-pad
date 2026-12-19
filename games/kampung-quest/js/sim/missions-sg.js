/* ============================================================================
 * FILE: missions-sg.js
 * PURPOSE: Fourteen new Singapore missions (PLAY-019) built on the town centre (MRT, bus 21, the
 *          mall, the Pasar Ramadan bazaar, the plaza, the library) and the kampung: errands with
 *          more than one way to finish, an optional side choice, a hidden cat that moves by the
 *          day, a lost child, feeding the community cats, a drink to sip, a bench to sit on.
 *          They rotate (3 offered per area per day) and can be played again on a later day.
 * BUSINESS CONTEXT: features/kampung-quest-missions/requirements.md (AC-M1 .. AC-M12). Every food
 *   is halal; no fail state; gentle wording; Muslim givers open with the salaam, others do not.
 *   New step types: take(place) arrive by MRT / bus, find(spots) look for something hidden,
 *   feed(spot) feed the cats, sip(item) drink what you carry, sit(place) sit on a bench, story(place).
 * DEPENDENCIES: missions-flex.js (builders), helpers.js (the helpers), missions-data.js.
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/missions-flex.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const F = KQ.Sim.Flex;
  const step = F.step;
  const any = F.any;
  const m = F.mission;
  const TOWN_TRIP = () =>
    any("Go to town by MRT or by bus 21", 1, [
      step("take", "mrt_town", "Ride the MRT to Town Centre"),
      step("take", "bus_town", "Ride bus 21 to Town Centre"),
    ]);
  const HOME_TRIP = () =>
    any("Come home by MRT or by bus 21", 1, [
      step("take", "mrt_kampung", "Ride the MRT home"),
      step("take", "bus_stop", "Ride bus 21 home"),
    ]);

  const LIST = [
    m(
      "sg_town_gift",
      "A little gift from town",
      "Hadiah kecil dari bandar",
      "makcik_siti",
      [
        [
          "Assalamualaikum, nak! Nenek's birthday is soon.",
          "Could you go to town and buy her a little notebook at the mall kiosk? Go by MRT or by bus, you choose!",
        ],
        ["Town, the mall kiosk for a notebook, then home to Nenek."],
        ["Alhamdulillah, what a lovely notebook! Nenek will be so happy."],
      ],
      [
        TOWN_TRIP(),
        step("buy", "mall_kiosk", "Buy a notebook at the mall kiosk", { item: "notebook" }),
        HOME_TRIP(),
        step("deliver", "nenek", "Give the notebook to Nenek", { item: "notebook" }),
      ],
      { coins: 8, stickers: ["sticker_towngift"] },
      {
        area: "kampung",
        givers: ["atuk"],
        side: { type: "photo", target: "town_plaza", label: "Photo at the plaza", coins: 2 },
      },
    ),
    m(
      "sg_bus21_note",
      "Take bus 21 to Pakcik Ghani",
      "Naik bas 21 jumpa Pakcik Ghani",
      "atuk",
      [
        [
          "Assalamualaikum, young one. Atuk has a note for his old friend Pakcik Ghani.",
          "He is at the bazaar in town. Take bus 21 or the MRT, and give him my note.",
        ],
        ["Pakcik Ghani is at the Pasar Ramadan bazaar in town."],
        ["Alhamdulillah. Pakcik Ghani is well. Thank you, nak."],
      ],
      [
        TOWN_TRIP(),
        step("deliver", "pakcik_ghani", "Give Atuk's note to Pakcik Ghani", {
          item: "note",
          line: "Atuk's note! Ha, he still writes like a doctor. Tell him I will visit soon.",
        }),
      ],
      { coins: 7, stickers: ["sticker_bus21"] },
      { area: "kampung" },
    ),
    m(
      "sg_kuih_atuk",
      "Kuih from the bazaar for Atuk",
      "Kuih dari bazar untuk Atuk",
      "pakcik_ghani",
      [
        [
          "Assalamualaikum! Atuk loves kuih, you know.",
          "Buy some kuih for him, from the bazaar or from the mall, then take it to Atuk.",
        ],
        ["Kuih from the bazaar stall or the mall kuih counter, then Atuk."],
        ["Sedap! You have a kind heart, nak."],
      ],
      [
        any("Buy kuih at the bazaar or at the mall", 1, [
          step("buy", "stall_bazaar_kuih", "Buy kuih raya at the bazaar", { item: "bz_kuih_raya" }),
          step("buy", "stall_mall_kuih", "Buy kuih talam at the mall", { item: "mall_kuih_talam" }),
        ]),
        step("deliver", "atuk", "Take the kuih to Atuk", { item: "kuih_lapis" }),
      ],
      { coins: 6, stickers: ["sticker_kuihatuk"] },
      { area: "centre", givers: ["nenek"] },
    ),
    m(
      "sg_restock",
      "Help Cik Dewi restock",
      "Tolong Cik Dewi susun stok",
      "cik_dewi",
      [
        [
          "Selamat datang! A big delivery just came and my arms are tired.",
          "Please carry boxes to the cafe, the kuih counter and the kiosk shelf. Any order is fine!",
        ],
        ["Boxes to the cafe, the kuih counter and my kiosk, in any order."],
        ["Terima kasih! The shelves look so neat now."],
      ],
      [
        any("Carry the boxes to three places", 3, [
          step("goto", "stall_mall_cafe", "Boxes to the kopitiam"),
          step("goto", "stall_mall_kuih", "Boxes to the kuih counter"),
          step("goto", "mall_kiosk", "Boxes to the kiosk shelf"),
        ]),
        step("talk", "cik_dewi", "Tell Cik Dewi you are done"),
      ],
      { coins: 7, stickers: ["sticker_restock"] },
      { area: "centre" },
    ),
    m(
      "sg_lost_cat_mall",
      "Find Coco the cat",
      "Cari kucing Coco",
      "aunty_rose",
      [
        [
          "Aiyo, hello! My cat Coco slipped out of the mall and I cannot find her.",
          "She hides somewhere in the town centre. If you look for a while I will give you a hint.",
        ],
        ["Look around the mall, the plaza and the bazaar. Coco likes quiet corners."],
        ["Coco! You naughty girl! Thank you so much, young one."],
      ],
      [
        step("find", "coco", "Look for Coco in the town centre", {
          spots: ["mall", "town_plaza", "bazaar"],
        }),
        step("deliver", "aunty_rose", "Bring Coco back to Aunty Rose", {
          item: "cat",
          follow: "cat",
        }),
      ],
      { coins: 8, stickers: ["sticker_coco"] },
      { area: "centre" },
    ),
    m(
      "sg_fountain_photo",
      "Photos by the fountain",
      "Gambar di pancuran air",
      "mr_tan",
      [
        [
          "Good day! A tourist family wants a picture of our town fountain.",
          "Take a photo at the plaza, then one more at the mall or the bazaar, whichever you like.",
        ],
        ["A photo at the plaza, then the mall or the bazaar."],
        ["Lovely pictures! Singapore looks good today."],
      ],
      [
        step("photo", "town_plaza", "Take a photo by the fountain", { verb: "Photo" }),
        any("Take one more photo", 1, [
          step("photo", "mall", "Photo of the mall", { verb: "Photo" }),
          step("photo", "bazaar", "Photo of the bazaar", { verb: "Photo" }),
        ]),
        step("talk", "mr_tan", "Show Mr Tan"),
      ],
      { coins: 7, stickers: ["sticker_fountain"] },
      { area: "centre" },
    ),
    m(
      "sg_lost_child",
      "Take Hana to her mother",
      "Hantar Hana kepada ibunya",
      "mr_tan",
      [
        [
          "Good day! A little girl called Hana cannot find her mother.",
          "Hana is near the plaza. Please walk her to the town bus stop, where her mother is waiting.",
        ],
        ["Hana will follow you. Her mother is at the town bus stop."],
        ["Thank you for looking after her. Well done!"],
      ],
      [
        step("talk", "kid_hana", "Ask Hana to come with you", {
          line: "Assalamualaikum! Okay, I will hold on to you. Let us find Mummy!",
        }),
        step("escort", "bus_town", "Walk Hana to the town bus stop", { who: "kid_hana" }),
        step("talk", "puan_zainab", "Say hello to Hana's mother", {
          line: "Hana! Alhamdulillah! Thank you so much, nak, may Allah reward you.",
        }),
      ],
      { coins: 9, stickers: ["sticker_hana"] },
      { area: "centre", givers: ["puan_zainab"] },
    ),
    m(
      "sg_bench_wait",
      "Wait with Pakcik Ghani",
      "Duduk dengan Pakcik Ghani",
      "pakcik_ghani",
      [
        [
          "Assalamualaikum! My knees are tired from the market.",
          "Sit on the bench at the town bus stop and rest a moment, then come tell me about it.",
        ],
        ["Sit on the bench at the town bus stop, then come back."],
        ["Ah, a good rest! Thank you for the company."],
      ],
      [
        step("sit", "bus_town", "Sit on the bench at the bus stop", { verb: "Sit" }),
        step("talk", "pakcik_ghani", "Tell Pakcik Ghani"),
      ],
      { coins: 5, stickers: ["sticker_bench"] },
      { area: "centre" },
    ),
    m(
      "sg_cat_treats",
      "Treats for the cats",
      "Makanan untuk kucing",
      "aunty_rose",
      [
        [
          "Hello, dear! The community cats are hungry.",
          "Buy cat treats at the mall kiosk or the mini-mart, then feed the cats at the mall and in the park.",
        ],
        ["Cat treats, then the cats at the mall and the park, any order."],
        ["The cats say thank you! Meow!"],
      ],
      [
        any("Get cat treats", 1, [
          step("buy", "mall_kiosk", "Buy cat treats at the kiosk", { item: "cat_treats" }),
          step("buy", "minimart", "Buy cat treats at the mini-mart", { item: "cat_treats" }),
        ]),
        any("Feed the cats in both places", 2, [
          step("feed", "mall", "Feed the cats at the mall", { verb: "Feed" }),
          step("feed", "park", "Feed the cats in the park", { verb: "Feed" }),
        ]),
        step("talk", "aunty_rose", "Tell Aunty Rose"),
      ],
      { coins: 7, stickers: ["sticker_cattreats"] },
      { area: "centre", givers: ["kid_aisyah"] },
    ),
    m(
      "sg_pasar_picnic",
      "A picnic from the bazaar",
      "Berkelah dari bazar",
      "nenek",
      [
        [
          "Assalamualaikum, cucu! Nenek wants a little picnic.",
          "Buy any two treats from the bazaar, you choose, and bring them to me.",
        ],
        ["Any two treats from the bazaar, then Nenek."],
        ["Sedap! You chose well, cucu."],
      ],
      [
        any("Buy any two treats at the bazaar", 2, [
          step("buy", "stall_bazaar_tebu", "Sugarcane juice", { item: "bz_air_tebu" }),
          step("buy", "stall_bazaar_pisang", "Fried banana", { item: "bz_goreng_pisang" }),
          step("buy", "stall_bazaar_kuih", "Pineapple tart", { item: "bz_kuih_tart" }),
        ]),
        step("deliver", "nenek", "Take the treats to Nenek", { item: "bz_kuih_tart" }),
      ],
      { coins: 7, stickers: ["sticker_picnic"] },
      { area: "centre", givers: ["pakcik_ghani"] },
    ),
    m(
      "sg_station_hello",
      "Welcome at the station",
      "Sambut di stesen",
      "mr_tan",
      [
        [
          "Good day! Visitors often feel shy at a new station.",
          "Say hello to three people in the town centre. A smile helps a lot!",
        ],
        ["Say hello to three people, then tell me."],
        ["Wonderful! The station feels friendlier already."],
      ],
      [
        step("greet", "people", "Say hi to 3 people", { count: 3, verb: "Say hi" }),
        step("talk", "mr_tan", "Tell Mr Tan"),
      ],
      { coins: 5, stickers: ["sticker_stationhi"] },
      { area: "centre" },
    ),
    m(
      "sg_story_hour",
      "A story from the town library",
      "Cerita dari perpustakaan bandar",
      "kid_aisyah",
      [
        [
          "Assalamualaikum! I want a story but I cannot go to town.",
          "Please hear a story at the town library desk and then tell me about it!",
        ],
        ["The town library desk has a story. Then tell Aisyah."],
        ["Yay, I love stories! Thank you!"],
      ],
      [
        step("story", "town_library", "Hear a story at the town library", { verb: "Story" }),
        step("talk", "kid_aisyah", "Tell Aisyah the story"),
      ],
      { coins: 5, stickers: ["sticker_storyhour"] },
      { area: "centre", givers: ["librarian_farah"] },
    ),
    m(
      "sg_tea_break",
      "A tea break for Mr Tan",
      "Rehat minum teh untuk Mr Tan",
      "cik_dewi",
      [
        [
          "Selamat datang! Mr Tan has been on his feet all morning.",
          "Buy him a Teh O ais from the kopitiam. You may take a sip of water first, if you are thirsty!",
        ],
        ["Teh O ais from the kopitiam, then Mr Tan at the MRT station."],
        ["Ahh, just what I needed. Thank you, young one!"],
      ],
      [
        step("buy", "stall_mall_cafe", "Buy a Teh O ais", { item: "mall_teh_o" }),
        step("deliver", "mr_tan", "Take the tea to Mr Tan", { item: "mall_teh_o" }),
      ],
      { coins: 6, stickers: ["sticker_teabreak"] },
      { area: "centre", side: { type: "sip", target: "mall_teh_o", label: "Sip first", coins: 1 } },
    ),
    m(
      "sg_parcels_town",
      "Parcels for the town",
      "Bungkusan untuk bandar",
      "postman_dan",
      [
        [
          "Good day! The town parcels are piling up.",
          "Take one each to Cik Dewi, Pakcik Ghani and Mr Tan, in any order you like.",
        ],
        ["Cik Dewi, Pakcik Ghani and Mr Tan. Any order."],
        ["Brilliant! The town thanks you."],
      ],
      [
        any("Deliver three parcels in any order", 3, [
          step("deliver", "cik_dewi", "Parcel for Cik Dewi", { item: "parcel" }),
          step("deliver", "pakcik_ghani", "Parcel for Pakcik Ghani", { item: "parcel" }),
          step("deliver", "mr_tan", "Parcel for Mr Tan", { item: "parcel" }),
        ]),
      ],
      { coins: 8, stickers: ["sticker_townparcels"] },
      { area: "kampung" },
    ),
  ];

  KQ.Sim.MISSIONS_FLEX = (KQ.Sim.MISSIONS_FLEX || []).concat(LIST);
  [
    ["sticker_towngift", "Gift from town"],
    ["sticker_bus21", "Bus 21"],
    ["sticker_kuihatuk", "Kuih for Atuk"],
    ["sticker_restock", "Restock"],
    ["sticker_coco", "Coco the cat"],
    ["sticker_fountain", "Fountain"],
    ["sticker_hana", "Hana"],
    ["sticker_bench", "Bench"],
    ["sticker_cattreats", "Cat treats"],
    ["sticker_picnic", "Picnic"],
    ["sticker_stationhi", "Station hello"],
    ["sticker_storyhour", "Story hour"],
    ["sticker_teabreak", "Tea break"],
    ["sticker_townparcels", "Town parcels"],
  ].forEach((p) => KQ.Sim.STICKERS.push({ id: p[0], name: p[1] }));
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
