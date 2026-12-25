/* ============================================================================
 * FILE: centre-actions.js
 * PURPOSE: The town centre's actions in one registry (G.CentreActions): for an interactable id prefix, its
 *          [button word, spoken line], its Action-control key and what it runs. interact.js and action-words.js
 *          each consult it with one line, so the district adds no rows to their tables.
 * BUSINESS CONTEXT: PLAY-018 (MRT gates, the mall kiosk, the town library desk, the town bus bench) and
 *   PLAY-033 (one train choice per other station, the bumboat, the fast train of the holy cities).
 *   `counter_bazaar_*` / `counter_mall_*` are ordinary stall counters (Services.stall).
 * DEPENDENCIES: mrt.js, services.js, shop-buy.js, shop-visit.js, boat-ride.js, rail-ride.js, bus-ride.js, play-ride.js, kampung-life.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});

  /** A train choice at a fare gate: its button word, Action key and where it goes. */
  function train(word, key, place) {
    return {
      label: [word, "Take the train to " + place],
      key,
      run: (id) => G.Mrt.ride(id),
    };
  }

  /** The high-speed train at a station of the holy cities: its button word (the other city) and Action key. */
  function railway(city, key) {
    return { label: [city, "Take the fast train to " + city], key, run: () => G.RailRide.ride() };
  }

  /** The cable car at a station: its button word (the other town) and Action key. */
  function cable(place, key) {
    return { label: [place, "Take the cable car to " + place], key, run: () => G.CableRide.ride() };
  }

  /** Something to play on at a playground (play-ride.js): its button word, spoken line and Action key. */
  const fun = (word, line, key) => ({
    label: [word, line],
    key,
    run: (id) => G.PlayRide.press(id),
  });

  /** A small thing to do at home (home-play.js): its button word, spoken line and Action key. */
  const chore = (word, line, key) => ({
    label: [word, line],
    key,
    run: (id) => G.HomePlay.press(id),
  });

  /** prefix -> { label: [word, aria], key: Action table key, run: () => void }. */
  const ROWS = {
    mrt_gate_kampung: train("Town", "mrt-town", "the Town Centre"),
    mrt_gate_town: train("Kampung", "mrt-kampung", "the kampung"),
    mrt_gate_bay: train("Town", "mrt-town", "the Town Centre"),
    mrt_to_kampung_bay: train("Gelam Bay", "mrt-bay", "Gelam Bay"),
    mrt_to_town_bay: train("Gelam Bay", "mrt-bay", "Gelam Bay"),
    mrt_to_bay_kampung: train("Kampung", "mrt-kampung", "the kampung"),
    mrt_gate_pasir: train("Gelam Bay", "mrt-bay", "Gelam Bay"),
    mrt_to_kampung_pasir: train("Pasir Ris", "mrt-pasir", "Pasir Ris"),
    mrt_to_town_pasir: train("Pasir Ris", "mrt-pasir", "Pasir Ris"),
    mrt_to_bay_pasir: train("Pasir Ris", "mrt-pasir", "Pasir Ris"),
    mrt_to_pasir_town: train("Town", "mrt-town", "the Town Centre"),
    mrt_to_pasir_kampung: train("Kampung", "mrt-kampung", "the kampung"),
    bowl_play: {
      label: ["Bowl", "Play a game of bowling"],
      key: "bowl",
      run: () => G.Bowling.open(),
    },
    arcade_: {
      label: ["Play", "Play at this machine"],
      key: "arcade",
      run: (id) => G.Arcade.open(id.replace("arcade_", "")),
    },
    maze_flag: { label: ["Flag", "Touch the red flag"], key: "flag", run: () => G.Arcade.flag() },
    bay_boat: {
      label: ["Boat ride", "Take a boat ride round the bay"],
      key: "boat",
      run: () => G.BoatRide.ride(),
    },
    rail_makkah: railway("Madinah", "rail-madinah"),
    rail_madinah: railway("Makkah", "rail-makkah"),
    cable_taif: cable("Makkah", "cable-makkah"),
    cable_makkah: cable("Ta'if", "cable-taif"),
    taif_card_: {
      label: ["Look", "Look and read about it"],
      key: "taif-card",
      run: (id) => G.TaifThings.open(id),
    },
    play_slide: fun("Slide", "Climb up and slide down", "slide"),
    play_raft: fun("Ring", "Up the tower, down the big slide on a ring", "slide"),
    play_racer: fun("Race", "Up the tower, race down on a mat", "race"),
    play_birds: fun("Climb", "Climb the bird tower", "climb"),
    play_slide_purple: fun("Slide", "Up the stairs, over to the purple slide", "slide"),
    play_slide_green: fun("Climb", "Up the climbing wall, down the green slide", "climb"),
    play_slide_ladder: fun("Climb", "Up the red ladder, over the bridge, down the slide", "climb"),
    play_net: fun("Climb", "Climb the rope net", "climb"),
    play_compass: fun("Spin", "Spin the compass", "spin"),
    play_swing: fun("Swing", "Sit on the swing", "swing"),
    play_seesaw: fun("See-saw", "Rock on the see-saw", "seesaw"),
    play_wheel: fun("Spin", "Ride the merry-go-round", "spin"),
    play_dome: fun("Climb", "Climb the dome", "climb"),
    play_duck: fun("Ride", "Bounce on the duck", "bounce"),
    play_boat: fun("Ride", "Bounce on the little boat", "bounce"),
    play_push: fun("Higher", "Push", "push-play"),
    play_off: fun("Get off", "Get off", "exit"),
    shop_: {
      label: ["Shop", "See what the shop sells"],
      key: "shop",
      run: (id) => G.ShopBuy.open(id),
    },
    look_: {
      label: ["Explore", "Explore the shop"],
      key: "explore",
      run: (id) => G.ShopVisit.start(id),
    },
    cafe_: { label: ["Eat", "Order food"], key: "eat", run: (id) => G.ShopBuy.open(id) },
    hens_feed: { label: ["Feed", "Feed the hens"], key: "hens", run: () => G.KampungLife.hens() },
    pond_fish: { label: ["Feed", "Feed the fish"], key: "fish", run: () => G.KampungLife.fish() },
    home_plant: chore("Water", "Water the plant", "home-water"),
    home_fish: chore("Feed", "Feed the fish", "fish"),
    home_laundry: chore("Wash", "Wash the clothes", "home-wash"),
    home_rack: chore("Laundry", "Hang up the washing, or fold it", "home-rack"),
    home_drink: chore("Drink", "Take a cold drink", "home-drink"),
    home_draw: chore("Draw", "Sit down and draw a picture", "home-draw"),
    home_shelf: chore("My shelf", "Look at your keepsakes", "home-shelf"),
    home_train: chore("Train", "Play with the wooden train", "home-train"),
    home_fan: chore("Fan", "Switch the fan", "home-fan"),
    home_lamps: chore("Lights", "Switch the lights", "home-lamps"),
    bus_board_: {
      label: ["Bus", "Take bus 21"],
      key: "bus",
      run: (id) => G.BusRide.board(id.replace("bus_board_", "")),
    },
    mall_kiosk_till: {
      label: ["Buy", "Pay at the kiosk"],
      key: "buy",
      run: () => G.Services.minimart("mall_kiosk"),
    },
    town_library_desk: {
      label: ["Story", "Borrow a story"],
      key: "story",
      run: () => G.Services.library("town_library"),
    },
    bus_town_bench: { label: ["Sit", "Sit and wait"], key: "sit", run: () => G.Services.bench() },
  };

  /** The row whose prefix starts this id (the longest one that does), or null. */
  function rowOf(id) {
    const hits = Object.keys(ROWS).filter((p) => String(id).indexOf(p) === 0);
    const k = hits.sort((a, b) => b.length - a.length)[0];
    return k ? ROWS[k] : null;
  }

  /** [word, aria] of an id, or null when it is not one of ours. */
  const label = (id) => (rowOf(id) ? rowOf(id).label : null);
  /** The Action table key of an id, or null. */
  const key = (id) => (rowOf(id) ? rowOf(id).key : null);
  /** Run an id's action; false when it is not one of ours. */
  function run(id) {
    const r = rowOf(id);
    if (!r) return false;
    r.run(id);
    return true;
  }

  G.CentreActions = { label, key, run };
})((window.KQ = window.KQ || {}));
