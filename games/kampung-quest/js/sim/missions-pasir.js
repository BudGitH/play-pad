/* ============================================================================
 * FILE: missions-pasir.js
 * PURPOSE: The missions of Pasir Ris (PLAY-036): a good morning at Block 483 and its playground (the first one of a new
 *          game), a surprise trip to Nenek, breakfast, the water slides, the birds of the mangroves, the maze, an
 *          afternoon of games, a snack for the angler; and three on the move: a drive, a park ride, runaway balloons.
 * BUSINESS CONTEXT: features/kampung-quest-towns/requirements.md. A new game starts at Block 483, so two of them are
 *   always on offer. Every food is halal; no fail state; gentle wording; the Muslim givers open with the salaam.
 * DEPENDENCIES: missions-flex.js (builders), missions-go.js (COURSES), helpers-pasir.js, economy.js (dishes).
 * HOW TO TEST: npm run test:kq (tests/kampung-quest/missions-flex.test.mjs, missions-go.test.mjs)
 * ========================================================================== */
(function (KQ) {
  "use strict";
  KQ.Sim = KQ.Sim || {};
  const F = KQ.Sim.Flex;
  const step = F.step;
  const any = F.any;
  const photo = (place, label) => step("photo", place, label, { verb: "Photo" });
  const ride = (id, label) => step("take", "play_" + id, label);
  const HERE = (more) => Object.assign({ area: "pasir" }, more);

  /** A mission of Pasir Ris: id, [title, Malay], giver, [intro, hint, thanks], steps, coins, more. */
  const m = (id, words, giver, lines, steps, coins, more) =>
    F.mission(id, words[0], words[1], giver, lines, steps, { coins, stickers: ["sticker_" + id] }, HERE(more)); // prettier-ignore

  const LIST = [
    m(
      "ps_first",
      ["Good morning, Block 483", "Selamat pagi, Blok 483"],
      "kak_lina",
      [
        [
          "Assalamualaikum! Good morning! I am Kak Lina, your neighbour from the third floor.",
          "The playground behind our block has new slides. Shall we see who smiles first?",
        ],
        ["Go round the block to the playground, slide down, then come back to me."],
        ["Look at that smile! Welcome to the block."],
      ],
      [
        step("goto", "playground_483", "Walk to the playground behind the block"),
        any("Go down a slide", 1, [
          ride("slide_purple", "Down the purple slide"),
          ride("slide_green", "Down the green slide"),
        ]),
        step("talk", "kak_lina", "Tell Kak Lina about the slide"),
      ],
      8,
      { daily: false },
    ),
    m(
      "ps_nenek",
      ["A surprise for Nenek", "Kejutan untuk Nenek"],
      "kak_lina",
      [
        [
          "Assalamualaikum! Your Nenek phoned. She misses you in the kampung!",
          "Take the bus outside our block or the train from Pasir Ris, and give her a surprise.",
        ],
        ["Bus or train to the kampung, then say salam to Nenek."],
        ["Assalamualaikum, cucu! You came all the way here? What a lovely surprise!"],
      ],
      [
        any("Go to the kampung by train or by bus", 1, [
          step("take", "mrt_kampung", "Ride the train to the kampung"),
          step("take", "bus_kampung", "Ride bus 21 to the kampung"),
        ]),
        step("talk", "nenek", "Surprise Nenek"),
      ],
      10,
      { daily: false },
    ),
    m(
      "ps_breakfast",
      ["Breakfast for two", "Sarapan berdua"],
      "kak_lina",
      [
        [
          "Assalamualaikum! I have to finish my homework, and I am so hungry.",
          "Could you get me a mee rebus from the hawker centre? Extra lime, please!",
        ],
        ["Mee rebus from the hawker centre, then back to Kak Lina."],
        ["Alhamdulillah, that gravy! You are the best neighbour."],
      ],
      [
        step("buy", "stall_pasir_mee", "Buy a mee rebus", { item: "ps_mee_rebus" }),
        step("deliver", "kak_lina", "Take it to Kak Lina", { item: "ps_mee_rebus" }),
      ],
      8,
    ),
    m(
      "ps_slides",
      ["Test the big slides", "Uji gelongsor besar"],
      "abang_hafiz",
      [
        [
          "Assalamualaikum! I am the lifeguard, and the slides have just been cleaned.",
          "I need a brave tester. Try the ring slide and the racing mats!",
        ],
        ["Up the tower: once on a ring, once on a mat."],
        ["Ten out of ten? I heard you laughing from here!"],
      ],
      [
        any("Try both water slides", 2, [
          ride("raft", "Down the big slide on a ring"),
          ride("racer", "Race down on a mat"),
        ]),
        step("talk", "abang_hafiz", "Tell Abang Hafiz how it was"),
      ],
      8,
    ),
    m(
      "ps_birds",
      ["Who lives in the mangroves?", "Siapa tinggal di bakau?"],
      "ranger_mei",
      [
        [
          "Hello, explorer! The mangroves are full of life, if you are quiet.",
          "Walk the boardwalk, then climb the bird tower and look for a heron.",
        ],
        ["A photo on the boardwalk, then up the bird tower."],
        ["A heron! You have sharp eyes. Come back any time."],
      ],
      [
        photo("mangrove", "Take a photo of the mangroves"),
        ride("birds", "Climb the bird tower"),
        step("talk", "ranger_mei", "Tell Ranger Mei what you saw"),
      ],
      8,
    ),
    m(
      "ps_maze",
      ["The red flag", "Bendera merah"],
      "kid_priya",
      [
        [
          "Hi! I went into the maze three times and always came out where I went in!",
          "There is a red flag inside. Can you find it?",
        ],
        ["Find your way through the maze and touch the red flag."],
        ["You found it! Show me the way next time!"],
      ],
      [
        step("take", "maze_flag", "Touch the red flag in the maze"),
        step("talk", "kid_priya", "Tell Priya you found it"),
      ],
      7,
    ),
    m(
      "ps_games",
      ["Games at Downtown East", "Main di Downtown East"],
      "kak_lina",
      [
        [
          "Assalamualaikum! My homework is done, so tell me: what is the most fun at Downtown East?",
          "Try any two: bowling, hoops, the dance floor or the claw.",
        ],
        ["Play any two games at Downtown East."],
        ["I knew it! Next time I am coming with you."],
      ],
      [
        any("Play any two games", 2, [
          step("take", "bowling", "Play a game of bowling"),
          step("take", "arcade_hoops", "Play hoops"),
          step("take", "arcade_dance", "Dance on the dance floor"),
          step("take", "arcade_claw", "Try the claw machine"),
        ]),
        step("talk", "kak_lina", "Tell Kak Lina which was best"),
      ],
      9,
    ),
    m(
      "ps_angler",
      ["A snack for the angler", "Kudapan untuk pemancing"],
      "pakcik_man",
      [
        [
          "Assalamualaikum! The fish are thinking about it, so I must stay with my rod.",
          "Would you bring me some keropok lekor from the hawker centre? It is far, so take a bicycle!",
        ],
        ["Keropok lekor from the hawker centre, then back to the jetty."],
        ["Still crispy! The fish can wait. Thank you!"],
      ],
      [
        step("buy", "stall_pasir_lekor", "Buy keropok lekor", { item: "ps_lekor" }),
        step("deliver", "pakcik_man", "Take it to Pakcik Man", { item: "ps_lekor" }),
      ],
      9,
    ),
  ];

  const course = (id, look, at, more) =>
    (KQ.Sim.COURSES[id] = Object.assign({ id, look, at, mode: "gates", ride: null, r: 1.8 }, more));
  course("east_drive", "gate", [[852, -40], [852, -66], [852, -94], [836, -106], [800, -106], [764, -106], [728, -106], [694, -106]], { ride: ["car", "lorry", "moto"], r: 4 }); // prettier-ignore
  course("park_ride", "gate", [[725, -164], [725, -196], [725, -228], [712, -246], [684, -246], [659, -246], [632, -246], [604, -246], [574, -246]], { ride: ["bike", "moto"], r: 2.8 }); // prettier-ignore
  course("beach_balloons", "balloon", [[560, -249], [574, -252], [588, -249], [602, -253], [616, -249], [630, -252], [644, -249]], { mode: "any", r: 1.9 }); // prettier-ignore

  const run = (id, label) => step("course", id, label, { count: KQ.Sim.COURSES[id].at.length, timed: true }); // prettier-ignore

  /** On the move: always on offer, again and again for a better time. */
  const go = (id, words, giver, lines, steps, more) =>
    m(id, words, giver, lines, steps, 10, Object.assign({ area: "go", daily: false, again: true, needs: [] }, more)); // prettier-ignore

  const MOVE = [
    go(
      "go_east",
      ["The road to Downtown East", "Jalan ke Downtown East"],
      "kak_lina",
      [
        [
          "Assalamualaikum! Do you know the way to Downtown East by car?",
          "Up our road, left at the top, and follow the lights. Nice and steady!",
        ],
        ["Take a car beside the block and drive through the lights."],
        ["Smooth like a taxi uncle! Well driven."],
      ],
      [
        step("mount", "car", "Get in a car", { ride: KQ.Sim.COURSES.east_drive.ride }),
        run("east_drive", "Drive to Downtown East through the lights"),
      ],
      { medal: "east_drive" },
    ),
    go(
      "go_park",
      ["Ride to the sea", "Berbasikal ke laut"],
      "ranger_mei",
      [
        [
          "Hello! The best way to see the park is on a bicycle.",
          "Follow the lights through the trees, then all along the beach.",
        ],
        ["Take a bicycle and follow the lights to the beach."],
        ["Wind in your hair and the sea beside you. Lovely, isn't it?"],
      ],
      [
        step("mount", "bike", "Get on a bicycle", { ride: KQ.Sim.COURSES.park_ride.ride }),
        run("park_ride", "Ride through the park to the beach"),
      ],
      { medal: "park_ride" },
    ),
    go(
      "go_beach",
      ["Balloons on the beach", "Belon di pantai"],
      "kid_priya",
      [
        [
          "Hi! It is my birthday, and the wind took my balloons!",
          "They are all along the beach. Please catch them!",
        ],
        ["Run along the beach and catch every balloon."],
        ["All of them! You are invited for cake!"],
      ],
      [run("beach_balloons", "Catch the balloons on the beach")],
      { medal: "beach_balloons" },
    ),
  ];

  const ALL = LIST.concat(MOVE);
  KQ.Sim.MISSIONS_FLEX = (KQ.Sim.MISSIONS_FLEX || []).concat(ALL);
  ALL.forEach((x) => KQ.Sim.STICKERS.push({ id: x.reward.stickers[0], name: x.title }));
})(
  ((typeof window !== "undefined" ? window : globalThis).KQ =
    (typeof window !== "undefined" ? window : globalThis).KQ || {}),
);
