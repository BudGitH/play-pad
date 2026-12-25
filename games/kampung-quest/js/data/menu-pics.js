/* ============================================================================
 * FILE: menu-pics.js
 * PURPOSE: The pictures of the menus (KQ.MenuPics): which cell of the region's picture sheet stands for which
 *          mission, the five stops of the loading line, and the CSS that shows one cell of a sheet.
 * BUSINESS CONTEXT: PLAY-038 (features/kampung-quest-menus/): every choice is a stop with a picture of its place, for a
 *   child who cannot read yet. The pictures are taken in the game itself (features/kampung-quest-menus/tools/shoot.mjs);
 *   the order of KEYS is the order of the cells. No holy place (the Haram, Masjid Nabawi, Quba) stands for a
 *   mission to play; the neighbourhood mosque does, for the walk to its gate. The cell "quba" is not used.
 * DEPENDENCIES: data/region.js (KQ.region). Pure data: no DOM.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const COLS = 7;
  const KEYS = {
    kampung:
      "prata mosque cat recycling minimart library playground clinic pony train mall bus bazaar murals gelam car bike moto lorry balloons trolley beach block483 slide raft maze bowling park pond kopitiam sea nenek atuk uncle_lim kid_aisyah kid_wei kid_irfan postman_dan aunty_rose pakcik_ghani cik_melati pakcik_rahman fountain satay boat mangrove jetty".split(
        " ",
      ),
    haramain:
      "camel dates train station bread balconies water tower shuttle pebbles watercar bike coffeepot palms quba desert guide_makkah guide_madinah pakcik_hamzah brother_yusuf hajjah_ruqayyah uncle_idris roses cablecar honey horse viewpoint".split(
        " ",
      ),
  };

  /** The loading line: the names under its five pictures (assets/menu/line-<region>.webp), where it goes, the place's name. */
  const LINE = {
    kampung: {
      name: "Singapore",
      to: "Block 483",
      stops: ["Town", "Mosque", "Beach", "Play", "Home"],
    },
    haramain: {
      name: "Makkah & Madinah",
      to: "Makkah",
      stops: ["Palms", "Souq", "Camels", "Train", "Hotel"],
    },
  };

  /** The picture of each mission, by region. */
  const MISSION = {
    kampung: {
      prata_for_nenek: "prata",
      salam_to_imam: "mosque",
      lost_cat: "cat",
      recycling_hero: "recycling",
      groceries_for_atuk: "atuk",
      kuih_delivery: "kopitiam",
      clean_playground: "playground",
      return_the_book: "library",
      get_well_card: "minimart",
      parcel_run: "postman_dan",
      teh_tarik_for_uncle: "uncle_lim",
      fun_day_flyers: "kid_wei",
      push_the_car: "car",
      rambutan_basket: "park",
      walk_wei_home: "kid_wei",
      prata_dash: "prata",
      friendly_five: "kid_irfan",
      kampung_photos: "kid_aisyah",
      bike_to_library: "library",
      visit_the_ponies: "pony",
      sg_town_gift: "nenek",
      sg_bus21_note: "bus",
      sg_bench_wait: "pakcik_ghani",
      sg_cat_treats: "aunty_rose",
      sg_pasar_picnic: "bazaar",
      sg_parcels_town: "mall",
      sg_bay_murals: "murals",
      sg_bay_katira: "cik_melati",
      sg_bay_old_places: "gelam",
      go_drive: "pakcik_rahman",
      go_rally: "bike",
      go_race: "pond",
      go_papers: "postman_dan",
      go_balloons: "balloons",
      go_seek: "park",
      go_tea: "moto",
      go_moving: "lorry",
      go_bay: "sea",
      go_trolley: "trolley",
      go_cat: "cat",
      go_lift: "clinic",
      ps_first: "block483",
      ps_nenek: "train",
      ps_slides: "raft",
      ps_maze: "maze",
      ps_games: "bowling",
      go_east: "car",
      go_park: "bike",
      go_beach: "beach",
      sg_tea_break: "uncle_lim",
      sg_story_hour: "library",
      sg_station_hello: "train",
      sg_restock: "minimart",
      sg_lost_child: "mall",
      sg_lost_cat_mall: "cat",
      sg_kuih_atuk: "atuk",
      sg_fountain_photo: "fountain",
      sg_bay_visit: "sea",
      sg_bay_satay: "satay",
      sg_bay_boat: "boat",
      ps_breakfast: "kopitiam",
      ps_birds: "mangrove",
      ps_angler: "jetty",
    },
    haramain: {
      h_new_friends: "guide_makkah",
      h_zamzam_walk: "tower",
      h_visit_camels: "camel",
      h_madinah_photos: "guide_madinah",
      h_ride_to_quba: "bike",
      hj_water_mina: "pakcik_hamzah",
      hj_shuttle_arafat: "shuttle",
      hj_pebbles: "pebbles",
      hj_dates_family: "dates",
      hj_zamzam_sip: "water",
      hj_kids_hello: "hajjah_ruqayyah",
      hz_train: "train",
      hz_tamees: "bread",
      hz_balconies: "balconies",
      hg_water: "watercar",
      hg_camel: "desert",
      hg_rally: "coffeepot",
      hg_madinah: "bike",
      hz_visit: "balconies",
      hz_thread: "uncle_idris",
      hz_qahwa: "coffeepot",
      hj_shuttle_round: "shuttle",
      hj_road_order: "brother_yusuf",
      hj_lost_child: "hajjah_ruqayyah",
      hj_helpful_places: "guide_makkah",
      hj_clock_photo: "tower",
      md_wudu_help: "water",
      md_water_visitors: "watercar",
      md_two_places: "guide_madinah",
      md_kids_hello: "guide_madinah",
      md_gate_photo: "palms",
      md_dates_gift: "dates",
      tf_photos: "viewpoint",
      tf_petals: "roses",
      tf_labels: "honey",
      tf_horse: "horse",
      tf_honey: "honey",
      tf_cable: "cablecar",
      tf_bike: "bike",
    },
  };

  /** The cell of a mission in this region's sheet, or null (then the caller shows the mission's icon). */
  const ofMission = (id) => MISSION[KQ.region][id] || null;

  /** The style of an element that shows one cell: { size, at } for background-size and background-position. */
  function cell(key) {
    const keys = KEYS[KQ.region];
    const i = keys.indexOf(key);
    if (i < 0) return null;
    const rows = Math.ceil(keys.length / COLS);
    const x = ((i % COLS) / (COLS - 1)) * 100;
    const y = (Math.floor(i / COLS) / (rows - 1)) * 100;
    return { size: COLS * 100 + "% " + rows * 100 + "%", at: x + "% " + y + "%" };
  }

  const sheet = () => "assets/menu/places-" + KQ.region + ".webp";

  KQ.MenuPics = { KEYS, LINE, MISSION, ofMission, cell, sheet };
})((window.KQ = window.KQ || {}));
