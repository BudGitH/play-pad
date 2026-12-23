/* ============================================================================
 * FILE: missions-bay.js
 * PURPOSE: Six missions for Gelam Bay (PLAY-033): a first visit by train or bus, the boat ride, satay for the
 *          boatman, photos of the painted lane, a cold drink for the painter, and a walk past the old places. They
 *          form their own area ("bay"), so three are offered a day beside the kampung's and the town's.
 * BUSINESS CONTEXT: features/kampung-quest-environment/requirements.md. Every food is halal; no fail state; gentle
 *   wording; the givers open with the salaam.
 * DEPENDENCIES: missions-flex.js (builders), helpers.js (Pakcik Salleh, Cik Melati, Abang Faris), economy.js (dishes).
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

  const LIST = [
    m(
      "sg_bay_visit",
      "A trip to the bay",
      "Jalan-jalan ke teluk",
      "atuk",
      [
        [
          "Assalamualaikum, cucu! When I was small, boats came right up to Gelam Bay.",
          "Go and see it for me. Take the train or bus 21, then look at the mosque with the gold domes.",
        ],
        ["Gelam Bay by train or bus, then Masjid Gelam."],
        ["Alhamdulillah, the domes still shine. Thank you for telling me, cucu!"],
      ],
      [
        any("Go to Gelam Bay by train or by bus", 1, [
          step("take", "mrt_bay", "Ride the train to Gelam Bay"),
          step("take", "bus_bay", "Ride bus 21 to Gelam Bay"),
        ]),
        photo("masjid_gelam", "Take a photo of Masjid Gelam"),
        step("talk", "atuk", "Tell Atuk about it"),
      ],
      { coins: 9, stickers: ["sticker_baytrip"] },
      { area: "bay", givers: ["pakcik_ghani"] },
    ),
    m(
      "sg_bay_boat",
      "Round the bay by boat",
      "Naik bot keliling teluk",
      "pakcik_salleh",
      [
        [
          "Assalamualaikum! My boat is ready and the water is calm.",
          "Come aboard at the jetty. It is my treat!",
        ],
        ["Take the boat ride at the jetty, then tell me what you saw."],
        ["The big wheel, the three towers, the white flower. You saw them all!"],
      ],
      [
        step("take", "bay_jetty", "Ride the boat round the bay"),
        step("talk", "pakcik_salleh", "Tell Pakcik Salleh what you saw"),
      ],
      { coins: 6, stickers: ["sticker_bumboat"] },
      { area: "bay" },
    ),
    m(
      "sg_bay_satay",
      "Lunch for the boatman",
      "Makan tengah hari pak bot",
      "pakcik_salleh",
      [
        [
          "Assalamualaikum! I cannot leave my boat, and that satay smells so good.",
          "Please buy me some from the stall in Gelam street. Chicken satay, thank you!",
        ],
        ["Chicken satay from the stall in Gelam street."],
        ["Alhamdulillah, still warm! You are very kind."],
      ],
      [
        step("buy", "stall_gelam_satay", "Buy chicken satay in Gelam street", {
          item: "gl_satay_ayam",
        }),
        step("deliver", "pakcik_salleh", "Take the satay to Pakcik Salleh", {
          item: "gl_satay_ayam",
        }),
      ],
      { coins: 8, stickers: ["sticker_baysatay"] },
      { area: "bay" },
    ),
    m(
      "sg_bay_murals",
      "Painted walls",
      "Dinding berwarna",
      "abang_faris",
      [
        [
          "Assalamualaikum! I want a photo book of my favourite places.",
          "Take any two photos: the painted lane, the yellow house or the garden trees.",
        ],
        ["Any two photos in Gelam Bay, then show me."],
        ["Wah, beautiful! You have a painter's eye."],
      ],
      [
        any("Take any two photos", 2, [
          photo("lorong_warna", "Photo in Lorong Warna"),
          photo("rumah_gelam", "Photo of Rumah Gelam"),
          photo("bay_garden", "Photo in the bay garden"),
        ]),
        step("talk", "abang_faris", "Show Abang Faris"),
      ],
      { coins: 7, stickers: ["sticker_murals"] },
      { area: "bay" },
    ),
    m(
      "sg_bay_katira",
      "A cold drink for the painter",
      "Air katira untuk pelukis",
      "cik_melati",
      [
        [
          "Assalamualaikum! Abang Faris has been painting in the sun since morning.",
          "Could you bring him an air katira from the stall? Milk, dates and lots of ice.",
        ],
        ["Air katira from the stall, then Abang Faris in Lorong Warna."],
        ["So kind of you! He will paint even better now."],
      ],
      [
        step("buy", "stall_gelam_teh", "Buy an air katira", { item: "gl_katira" }),
        step("deliver", "abang_faris", "Take it to Abang Faris", { item: "gl_katira" }),
        step("talk", "cik_melati", "Tell Cik Melati"),
      ],
      { coins: 7, stickers: ["sticker_katira"] },
      { area: "bay" },
    ),
    m(
      "sg_bay_old_places",
      "Old places, old stories",
      "Tempat lama, cerita lama",
      "cik_melati",
      [
        [
          "Assalamualaikum! Do you like old stories?",
          "Walk down Gelam street to the mosque, then come back and tell me what you noticed.",
        ],
        ["Gelam street, then Masjid Gelam, then back to me."],
        ["You noticed the green tiles! Well done, young explorer."],
      ],
      [
        step("goto", "gelam_street", "Walk along Gelam street"),
        step("goto", "masjid_gelam", "Visit Masjid Gelam"),
        step("talk", "cik_melati", "Tell Cik Melati"),
      ],
      { coins: 6, stickers: ["sticker_oldplaces"] },
      {
        area: "bay",
        side: { type: "photo", target: "bay_promenade", label: "Photo at the bay", coins: 1 },
      },
    ),
  ];

  KQ.Sim.MISSIONS_FLEX = (KQ.Sim.MISSIONS_FLEX || []).concat(LIST);
  [
    ["sticker_baytrip", "Gelam Bay"],
    ["sticker_bumboat", "Bumboat"],
    ["sticker_baysatay", "Bay satay"],
    ["sticker_murals", "Painted walls"],
    ["sticker_katira", "Air katira"],
    ["sticker_oldplaces", "Old places"],
  ].forEach((p) => KQ.Sim.STICKERS.push({ id: p[0], name: p[1] }));
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
