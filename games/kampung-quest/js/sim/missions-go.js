/* ============================================================================
 * FILE: missions-go.js
 * PURPOSE: The missions on the move (PLAY-035): drives, rallies, a foot race, a paper round, hide and seek, a lift
 *          for a neighbour, a runaway trolley; and the courses they are run on (KQ.Sim.COURSES).
 * BUSINESS CONTEXT: features/kampung-quest-missions-go/requirements.md. Always on offer and playable again at any
 *   time for a better time (`again`); full coins once a day. Gentle wording, no fail state, halal food; nothing
 *   happens inside a mosque or the Haram.
 * CONVENTIONS: a course's points are [x, z] in the world; every one must be free ground (a browser test drives and
 *   walks them). Steps: "mount" = get on a ride; "course" = its checkpoints; "chase" = something that runs ahead;
 *   "lift" = bring a person by car to `at`.
 * DEPENDENCIES: missions-flex.js (builders), course.js (times).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/missions-go.test.mjs), tests/kampung-quest-missions-go.spec.mjs
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const F = KQ.Sim.Flex;
  const step = F.step;
  const CAR = ["car", "lorry", "moto"];
  const BIKE = ["bike", "moto"];

  /** A course: its id, how it is run, and its points. */
  const course = (id, look, at, more) =>
    Object.assign({ id, look, at, mode: "gates", ride: null, r: 1.8 }, more || {});

  const LIST = [
    course(
      "town_drive",
      "gate",
      [[0, 30], [0, 10], [32, 0], [75, 0], [115, 0], [150, -18], [150, -48]], // prettier-ignore
      { ride: CAR, r: 4 },
    ),
    course(
      "park_rally",
      "gate",
      [[21.5, 13], [36, 19.1], [49, 17.2], [62, 16], [70, 24], [88, 24], [98, 35], [106, 42.6], [116, 37], [128, 34]], // prettier-ignore
      { ride: BIKE, r: 2.6 },
    ),
    course(
      "pond_race",
      "gate",
      [[28, 19], [44.5, 19], [56, 16], [66, 16], [70, 24], [88, 24]], // prettier-ignore
      { r: 2, rival: { actor: "go_rafi", name: "Rafi", speed: 4.9 } },
    ),
    course(
      "paper_round",
      "paper",
      [[-37, 9], [-12, 5], [10.5, 9], [49, 9], [46.5, -7], [26, -7], [18, 40]], // prettier-ignore
      { mode: "any", ride: BIKE, r: 3 },
    ),
    course(
      "balloons",
      "balloon",
      [[116, 38], [124, 30], [136, 34], [134, 46], [116, 50], [106, 42], [128, 54], [140, 40]], // prettier-ignore
      { mode: "any", r: 1.7 },
    ),
    course(
      "hide_seek",
      "kid",
      [[29, 44], [52, 40], [8.5, 44], [73, 27]], // prettier-ignore
      { mode: "any", r: 2.4 },
    ),
    course(
      "tea_dash",
      "cup",
      [[58, 4.6], [98, -4.6], [128, -6], [150, 12], [170, 4.6]], // prettier-ignore
      { ride: ["moto", "bike"], r: 3.4 },
    ),
    course(
      "moving_day",
      "box",
      [[62, 0], [104, 0], [170, 0], [208, 0]], // prettier-ignore
      { ride: ["lorry"], r: 4.4 },
    ),
    course(
      "bay_drive",
      "gate",
      [[165, 0], [195, 0], [225, 0], [254, 0], [285, 0], [312, 0], [332, 0]], // prettier-ignore
      { ride: CAR, r: 4 },
    ),
    course(
      "trolley",
      "trolley",
      [[128, 28], [116, 37], [111.5, 42], [106, 42.6], [98, 35], [88, 24], [70, 24], [66, 16], [54, 16], [49, 17.2], [44.5, 19], [28, 19], [22, 20.5]], // prettier-ignore
      { lead: { speed: 5.1, chase: true, reach: 1.7 } },
    ),
    course(
      "cat_walk",
      "cat",
      [[22, 20.5], [28, 19], [44.5, 19], [49, 17.2], [54, 16], [66, 16], [70, 24], [88, 24], [98, 35], [106, 42.6], [111.5, 42], [118, 36]], // prettier-ignore
      { lead: { speed: 2.9, wait: 11, reach: 4 } },
    ),
    course(
      "hajj_water",
      "water",
      [[240, -106], [215, -106], [176, -106], [140, -106], [110, -106]], // prettier-ignore
      { ride: CAR, r: 5, city: "makkah" },
    ),
    course(
      "camel_trail",
      "gate",
      [[-180, -112], [-182, -88], [-205, -70], [-214, -40], [-205, -12], [-190, 12], [-178, 40], [-166, 66], [-158, 84]], // prettier-ignore
      { ride: ["camel", "horse"], r: 4, city: "makkah" },
    ),
    course(
      "hijaz_rally",
      "gate",
      [[-60, 152], [-28, 152], [4, 152], [36, 152], [66, 158], [80, 180], [66, 200], [70, 218], [86, 220], [95, 206], [86, 184]], // prettier-ignore
      { ride: BIKE, r: 2.8, city: "makkah" },
    ),
    course(
      "madinah_ride",
      "gate",
      [[530, -84], [530, -52], [530, -20], [530, 12], [531, 42], [536, 57], [552, 60], [584, 60]], // prettier-ignore
      { ride: BIKE, r: 3.6, city: "madinah" },
    ),
  ];
  const COURSES = {};
  LIST.forEach((c) => (COURSES[c.id] = c));

  /** What to call the ride a course needs (also said when one comes by on another). */
  const WORD = {
    car: "a car",
    bike: "a bicycle",
    moto: "a motorcycle or bicycle",
    lorry: "the lorry",
    camel: "a camel",
    horse: "a horse",
  };

  /** Get on a ride the course can be run with. */
  function mount(id) {
    const ride = COURSES[id].ride;
    const verb = ride[0] === "car" || ride[0] === "lorry" ? "Get in " : "Get on ";
    return step("mount", ride[0], verb + WORD[ride[0]], { ride });
  }

  /** Run a course: its checkpoints one by one, against the clock. */
  const run = (id, label, extra) =>
    step("course", id, label, Object.assign({ count: COURSES[id].at.length, timed: true }, extra));

  /** A mission on the move from its parts; its stars come from the time on its `medal` course. */
  function go(id, words, giver, lines, steps, more) {
    const reward = { coins: 10, stickers: ["sticker_" + id] };
    const extra = { area: "go", daily: false, again: true, needs: [] };
    return F.mission(
      id,
      words[0],
      words[1],
      giver,
      lines,
      steps,
      reward,
      Object.assign(extra, more),
    );
  }

  const KAMPUNG = [
    go(
      "go_drive",
      ["Sunday drive", "Pandu-pandu"],
      "pakcik_rahman",
      [
        [
          "Assalamualaikum! Do you know the road to the town?",
          "Take a car and follow the lights. Nice and steady!",
        ],
        ["Take a car and drive through the lights, one after the other."],
        ["Masya-Allah, what a driver!"],
      ],
      [mount("town_drive"), run("town_drive", "Drive through the lights")],
      { medal: "town_drive" },
    ),
    go(
      "go_rally",
      ["Bicycle rally", "Rali basikal"],
      "kid_irfan",
      [
        [
          "Assalamualaikum! Let's have a rally!",
          "Take a bicycle and follow the lights through the park, all the way to the plaza.",
        ],
        ["Take a bicycle and follow the lights through the park."],
        ["Wah, you flew! Again?"],
      ],
      [mount("park_rally"), run("park_rally", "Ride through the lights")],
      { medal: "park_rally" },
    ),
    go(
      "go_race",
      ["Race Rafi to the garden", "Lumba lari"],
      "kid_wei",
      [
        [
          "Hi! My friend Rafi says nobody runs faster than him.",
          "Race him from the playground past the lotus pond. Ready?",
        ],
        ["Rafi is waiting at the playground. Run past the lotus pond!"],
        ["That was so close! Good race!"],
      ],
      [run("pond_race", "Race Rafi through the lights")],
      { medal: "pond_race" },
    ),
    go(
      "go_papers",
      ["Paper round", "Hantar surat khabar"],
      "postman_dan",
      [
        [
          "Good morning! So many newspapers today.",
          "Take a bicycle and ride past every door. The papers fly by themselves!",
        ],
        ["Ride past every door with a paper sign, in any order."],
        ["Every door has its news. Thank you!"],
      ],
      [mount("paper_round"), run("paper_round", "Bring the papers round")],
      { medal: "paper_round" },
    ),
    go(
      "go_balloons",
      ["Runaway balloons", "Belon terlepas"],
      "aunty_rose",
      [
        [
          "Oh dear, my party balloons! The wind took them all.",
          "They are floating round the town plaza. Can you catch them?",
        ],
        ["Eight balloons, all round the town plaza."],
        ["All of them! The party is saved."],
      ],
      [
        run("balloons", "Catch the balloons at the plaza"),
        step("talk", "aunty_rose", "Bring the balloons to Aunty Rose"),
      ],
      { medal: "balloons" },
    ),
    go(
      "go_seek",
      ["Hide and seek", "Main sorok-sorok"],
      "kid_aisyah",
      [
        [
          "Assalamualaikum! We are playing hide and seek and you are It!",
          "Four of us hide near the park and the ponies. Listen for the giggles.",
        ],
        ["Four children hide near the park, the flats and the ponies."],
        ["You found everybody! Your turn to hide next time."],
      ],
      [run("hide_seek", "Find the children who hide")],
      { medal: "hide_seek" },
    ),
    go(
      "go_tea",
      ["Keep it cold!", "Teh ais ekspres"],
      "hawker_ali",
      [
        [
          "Assalamualaikum! Five iced teas for the town, and the sun is hot!",
          "Take a motorcycle or a bicycle. Quick, before the ice melts.",
        ],
        ["Bring the iced tea to every cup sign, one after the other."],
        ["Still ice in it! You are the best rider in the kampung."],
      ],
      [mount("tea_dash"), run("tea_dash", "Bring the iced tea round")],
      { medal: "tea_dash" },
    ),
    go(
      "go_moving",
      ["Moving day", "Hari pindah"],
      "uncle_lim",
      [
        [
          "Hello! My cousin moves to Gelam Bay today.",
          "Take the lorry, pick up the boxes along the road, and bring them to Faris in the lane.",
        ],
        ["Drive the lorry past the boxes, then to Faris in Lorong Warna."],
        ["Not one box lost. Thank you, driver!"],
      ],
      [
        mount("moving_day"),
        run("moving_day", "Pick up the boxes with the lorry"),
        step("talk", "abang_faris", "Tell Faris the boxes are here"),
      ],
      { medal: "moving_day" },
    ),
    go(
      "go_bay",
      ["Drive to the sea", "Pandu ke laut"],
      "pakcik_ghani",
      [
        [
          "Assalamualaikum! The road to the bay is lovely at any time.",
          "Take a car, follow the lights, and take a photo of the water for me.",
        ],
        ["Follow the lights to Gelam Bay, then a photo on the promenade."],
        ["What a view! I can almost smell the sea."],
      ],
      [
        mount("bay_drive"),
        run("bay_drive", "Drive to the bay through the lights"),
        step("photo", "bay_promenade", "Take a photo of the water", { verb: "Photo" }),
      ],
      { medal: "bay_drive" },
    ),
    go(
      "go_trolley",
      ["Stop that trolley!", "Troli terlepas"],
      "cik_dewi",
      [
        [
          "Assalamualaikum! My trolley rolled away!",
          "It is at the plaza and it goes and goes. Please catch it!",
        ],
        ["The trolley rolls from the plaza to the park. Run after it, or take a bicycle."],
        ["You caught it! And not one orange fell out."],
      ],
      [step("chase", "trolley", "Catch the runaway trolley")],
    ),
    go(
      "go_cat",
      ["Where does Mimi go?", "Ikut Mimi"],
      "librarian_farah",
      [
        [
          "Assalamualaikum! Every day Mimi the cat walks off, and nobody knows where.",
          "She starts at the playground. Follow her, but let her lead.",
        ],
        ["Mimi starts at the playground. Stay near her and she shows you the way."],
        ["So she has a friend at the plaza! Thank you, detective."],
      ],
      [step("chase", "cat_walk", "Follow Mimi the cat")],
    ),
    go(
      "go_lift",
      ["A lift to the clinic", "Tumpang ke klinik"],
      "atuk",
      [
        [
          "Assalamualaikum, cucu! It is my check-up today and my knees are slow.",
          "Bring a car to me, and we drive to the clinic together.",
        ],
        ["Take a car, stop beside me, then drive to the clinic."],
        ["Alhamdulillah, such a soft ride. Thank you, cucu!"],
      ],
      [
        step("mount", "car", "Get in a car", { ride: ["car"] }),
        step("lift", "clinic", "Drive Atuk to the clinic", {
          who: "atuk",
          from: [-37, 7],
          at: [61, -1],
          r: 8,
        }),
      ],
    ),
  ];

  /** A mission of the holy cities. */
  const H = (id, words, giver, lines, steps, more) =>
    go(id, words, giver, lines, steps, Object.assign({ region: "haramain" }, more));

  const HOLY = [
    H(
      "hg_water",
      ["The water car", "Kereta air"],
      "pakcik_hamzah",
      [
        [
          "Assalamualaikum! The pilgrims on the Hajj road are thirsty.",
          "Take a car and bring cold water to every stop.",
        ],
        ["Drive along the Hajj road and stop at every bottle."],
        ["May Allah reward you. Everyone has water now."],
      ],
      [mount("hajj_water"), run("hajj_water", "Bring water along the Hajj road")],
      { medal: "hajj_water" },
    ),
    H(
      "hg_camel",
      ["The camel trail", "Jejak unta"],
      "guide_makkah",
      [
        [
          "Assalamualaikum! Long ago, travellers came to Makkah by camel.",
          "Take a camel from the yard and follow the lights to the oasis.",
        ],
        ["Take a camel from the camel yard and follow the lights to the oasis."],
        ["Now you know how it was. A long way, and a kind animal!"],
      ],
      [mount("camel_trail"), run("camel_trail", "Ride to the oasis through the lights")],
      { medal: "camel_trail", needs: ["camel_yard"] },
    ),
    H(
      "hg_rally",
      ["To the big coffee pot", "Ke teko kopi besar"],
      "uncle_idris",
      [
        [
          "Assalamualaikum! The balconies of the old quarter look best from a bicycle.",
          "Follow the lights along the street, then round the big coffee pot.",
        ],
        ["Take a bicycle and follow the lights to the big coffee pot."],
        ["Every balcony saw you go by!"],
      ],
      [mount("hijaz_rally"), run("hijaz_rally", "Ride past the balconies to the big coffee pot")],
      { medal: "hijaz_rally", needs: ["souq_hijaz"] },
    ),
    H(
      "hg_madinah",
      ["A morning ride in Madinah", "Berbasikal di Madinah"],
      "guide_madinah",
      [
        [
          "Assalamualaikum! The air in Madinah is so soft in the morning.",
          "Take a bicycle and follow the lights down the road.",
        ],
        ["Take a bicycle and follow the lights."],
        ["Alhamdulillah. A calm ride is a good ride."],
      ],
      [mount("madinah_ride"), run("madinah_ride", "Ride through the lights")],
      { medal: "madinah_ride" },
    ),
  ];

  KQ.Sim.COURSES = COURSES;
  KQ.Sim.RIDE_WORD = WORD;
  KQ.Sim.MISSIONS_FLEX = (KQ.Sim.MISSIONS_FLEX || []).concat(KAMPUNG, HOLY);
  KAMPUNG.concat(HOLY).forEach((m) =>
    KQ.Sim.STICKERS.push({ id: m.reward.stickers[0], name: m.title }),
  );
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
