/* ============================================================================
 * FILE: missions-taif.js
 * PURPOSE: Six missions in Ta'if (PLAY-036): petals before the sun, a horse ride to the viewpoint, honey for the
 *          neighbours, the lost labels in the palace museum, a lift on the cable car and photos of the town. Their own
 *          area ("taif"), and the courses five of them are run on (added to KQ.Sim.COURSES).
 * BUSINESS CONTEXT: features/kampung-quest-towns/requirements.md. No fail state, halal food, gentle wording; only
 *   sure facts (the rose season is March to the end of April).
 * DEPENDENCIES: missions-flex.js (builders), missions-go.js (COURSES), helpers.js (Amm Salim, Khalah Huda,
 *   Abu Faris), missions-more.js (HOLY_POI_IDS).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/missions-taif.test.mjs), tests/kampung-quest-taif.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const F = KQ.Sim.Flex;
  const step = F.step;
  const m = F.mission;
  const photo = (place, label) => step("photo", place, label, { verb: "Photo" });
  const HERE = (more) =>
    Object.assign({ region: "haramain", area: "taif", needs: ["taif_station"] }, more || {});

  /** A course in Ta'if, its points on free ground. */
  const course = (id, look, at, more) =>
    Object.assign({ id, look, at, mode: "gates", ride: null, r: 1.8, city: "taif" }, more || {});
  const COURSES = [
    course(
      "rose_baskets",
      "box",
      [[1074, -55.5], [1112, -55.5], [1112, -64.5], [1074, -64.5]], // prettier-ignore
      { mode: "any", r: 1.6 },
    ),
    course(
      "taif_ride",
      "gate",
      [[1181, 49], [1156, 48], [1131, 46], [1131, 22], [1131, 0], [1108, 0], [1084, 0], [1059, 0]], // prettier-ignore
      { ride: ["horse", "camel"], r: 3 },
    ),
    course(
      "honey_round",
      "box",
      [[1103, 30], [1144, 54], [1162, -6], [1206, -18]], // prettier-ignore
      { mode: "any", r: 2.2 },
    ),
    course(
      "palace_labels",
      "paper",
      [[1157, -64], [1171, -64], [1171, -54], [1157, -54]], // prettier-ignore
      { mode: "any", r: 1.4 },
    ),
    course(
      "taif_balloons",
      "balloon",
      [[1096, 1], [1117, -1], [1131, -18], [1131, -36], [1131, -54], [1131, 24], [1148, 1], [1170, 1], [1194, 0], [1216, -2]], // prettier-ignore
      { mode: "any", ride: ["bike", "moto"], r: 2.6 },
    ),
  ];
  COURSES.forEach((c) => (KQ.Sim.COURSES[c.id] = c));
  const run = (id, label) =>
    step("course", id, label, { count: KQ.Sim.COURSES[id].at.length, timed: true });

  const LIST = [
    m(
      "tf_petals",
      "Petals before the sun",
      "Kelopak sebelum panas",
      "amm_salim",
      [
        [
          "Assalamualaikum! Roses are picked early, before the sun is warm.",
          "Please bring in the baskets from the terraces.",
        ],
        ["Walk the rose terraces and pick up every basket."],
        ["Masha'Allah, they smell so sweet! The season is from March to the end of April."],
      ],
      [
        run("rose_baskets", "Gather the rose baskets"),
        step("talk", "amm_salim", "Take them to Amm Salim"),
      ],
      { coins: 9, stickers: ["sticker_petals"] },
      HERE(),
    ),
    m(
      "tf_horse",
      "A ride to the viewpoint",
      "Menunggang ke tempat pandang",
      "abu_faris",
      [
        [
          "Assalamualaikum! My horses like a gentle walk in the cool air.",
          "Take one from the yard and follow the lights to the viewpoint.",
        ],
        ["A horse from the yard, then the lights all the way west."],
        ["Alhamdulillah! You were kind to the horse."],
      ],
      [
        step("mount", "horse", "Get on a horse", { ride: ["horse", "camel"] }),
        run("taif_ride", "Ride to the viewpoint"),
      ],
      { coins: 10, stickers: ["sticker_taifride"] },
      HERE({ needs: ["taif_horses"] }),
    ),
    m(
      "tf_honey",
      "Honey for the neighbours",
      "Madu untuk jiran",
      "khalah_huda",
      [
        [
          "Assalamualaikum! I have mountain honey for my neighbours.",
          "Fetch the jars at the honey stall in the souq and take them round.",
        ],
        ["The honey stall first, then the three doors."],
        ["Jazakallah khair! Sharing food makes good neighbours."],
      ],
      [run("honey_round", "Take the honey round"), step("talk", "khalah_huda", "Tell Khalah Huda")],
      { coins: 10, stickers: ["sticker_honey"] },
      HERE({ needs: ["taif_souq"] }),
    ),
    m(
      "tf_labels",
      "The lost labels",
      "Label yang hilang",
      "khalah_huda",
      [
        [
          "Assalamualaikum! A breeze blew the museum's labels onto the floor.",
          "Please pick them up inside the palace.",
        ],
        ["The palace museum: pick up all the labels."],
        ["Now every visitor can read them again. Thank you!"],
      ],
      [
        run("palace_labels", "Find the labels in the palace"),
        step("talk", "khalah_huda", "Give them to Khalah Huda"),
      ],
      { coins: 8, stickers: ["sticker_labels"] },
      HERE({ needs: ["palace_museum"] }),
    ),
    m(
      "tf_bike",
      "Balloons for the wedding",
      "Belon untuk majlis kahwin",
      "khalah_huda",
      [
        [
          "Assalamualaikum! My niece's wedding is today, and the wind took the balloons!",
          "Take a bicycle and catch them along the streets.",
        ],
        ["A bicycle from the street, then ride through every balloon."],
        ["Masha'Allah, all of them! The hall will look beautiful."],
      ],
      [
        step("mount", "bike", "Get on a bicycle", { ride: ["bike", "moto"] }),
        run("taif_balloons", "Catch the balloons"),
      ],
      { coins: 10, stickers: ["sticker_balloonride"] },
      HERE(),
    ),
    m(
      "tf_cable",
      "Up and down the mountain",
      "Naik turun gunung",
      "amm_salim",
      [
        [
          "Assalamualaikum! Have you seen the valley from the red cabin?",
          "Ride the cable car down to Makkah, then ride back up.",
        ],
        ["Take the cable car down, then come back up."],
        ["Subhan'Allah, what a view Allah made!"],
      ],
      [
        step("take", "cable_makkah", "Ride the cable car down to Makkah"),
        step("take", "taif_station", "Ride the cable car back to Ta'if"),
        step("talk", "amm_salim", "Tell Amm Salim"),
      ],
      { coins: 9, stickers: ["sticker_cablecar"] },
      HERE(),
    ),
    m(
      "tf_photos",
      "Postcards from Ta'if",
      "Poskad dari Taif",
      "abu_faris",
      [
        [
          "Assalamualaikum! My sister lives far away and misses our town.",
          "Take a photo of the view, the roses and the palace for her.",
        ],
        ["Three photos: the viewpoint, the rose terraces and Shubra palace."],
        ["She will be so happy. May Allah reward you."],
      ],
      [
        photo("viewpoint", "Photo from the viewpoint"),
        photo("rose_terraces", "Photo of the rose terraces"),
        photo("shubra_palace", "Photo of Shubra palace"),
        step("talk", "abu_faris", "Show Abu Faris"),
      ],
      { coins: 9, stickers: ["sticker_postcards"] },
      HERE(),
    ),
  ];

  KQ.Sim.MISSIONS_FLEX = (KQ.Sim.MISSIONS_FLEX || []).concat(LIST);
  [
    ["sticker_petals", "Rose petals"],
    ["sticker_taifride", "Mountain ride"],
    ["sticker_honey", "Honey"],
    ["sticker_labels", "Museum helper"],
    ["sticker_balloonride", "Balloon ride"],
    ["sticker_cablecar", "Cable car"],
    ["sticker_postcards", "Postcards"],
  ].forEach((p) => KQ.Sim.STICKERS.push({ id: p[0], name: p[1] }));
  [
    "taif_station",
    "cable_makkah",
    "viewpoint",
    "rose_terraces",
    "taif_souq",
    "shubra_palace",
    "palace_museum",
    "taif_horses",
  ].forEach((id) => KQ.Sim.HOLY_POI_IDS.push(id));
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
