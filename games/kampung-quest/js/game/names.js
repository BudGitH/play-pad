/* ============================================================================
 * FILE: names.js
 * PURPOSE: Child-friendly display names for places, stalls, items and mission steps (the sim
 *          holds ids; the HUD needs words).
 * BUSINESS CONTEXT: Design D: short labels under every picture; AC-11 tracker text.
 * DEPENDENCIES: KQ.Sim.NPC_PROFILE / MENU / SHOP.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const POI = {
    home: "Home",
    mrt_kampung: "Kampung MRT station",
    mrt_town: "Town Centre MRT station",
    mall: "Plaza Kampung mall",
    mall_kiosk: "Mall kiosk",
    town_library: "Town library",
    bazaar: "Pasar Ramadan bazaar",
    town_plaza: "Town plaza",
    connector: "Park connector",
    mrt_bay: "Gelam Bay MRT station",
    masjid_gelam: "Masjid Gelam",
    gelam_street: "Gelam street",
    lorong_warna: "Lorong Warna",
    rumah_gelam: "Rumah Gelam",
    bay_garden: "Bay garden",
    bay_promenade: "Bay promenade",
    bay_jetty: "Boat jetty",
    bus_bay: "Gelam Bay bus stop",
    bus_bay_n: "Gelam Bay bus stop",
    mrt_pasir: "Pasir Ris MRT station",
    bus_pasir: "Pasir Ris bus stop",
    bus_pasir_n: "Pasir Ris bus stop",
    bus_483: "Block 483 bus stop",
    bus_483_n: "Block 483 bus stop",
    block_483: "Block 483",
    home_kampung: "Block 118 lift",
    playground_483: "Block 483 playground",
    pasir_mall: "Pasir Ris Mall",
    pasir_mall_floor: "Pasir Ris Mall",
    pasir_plaza: "Pasir Ris plaza",
    pasir_hawker: "Pasir Ris hawker centre",
    pasir_town_park: "Town park pond",
    masjid_pasir: "Masjid Pasir Ris",
    pasir_beach: "Pasir Ris beach",
    pasir_jetty: "Beach jetty",
    pasir_playground: "Pasir Ris Park playground",
    pasir_kitchen: "Kitchen garden",
    pasir_maze: "Hedge maze",
    pasir_lily: "Lily pond",
    pony_pasir: "Park ponies",
    mangrove: "Mangrove boardwalk",
    bird_tower: "Bird tower",
    downtown_east: "Downtown East",
    east_bowling: "Bowling lanes",
    east_arcade: "Arcade",
    water_park: "Water park",
    pasir_resort: "Pasir Ris resort",
    bus_town: "Town bus stop",
    bus_town_n: "Town bus stop",
    bus_stop_n: "Bus stop (to town)",
    block_a: "Block A",
    block_b: "Block B",
    block_c: "Block C",
    hawker: "Hawker centre",
    stall_prata: "Prata stall",
    stall_nasi_lemak: "Nasi lemak stall",
    stall_mee_soto: "Mee soto stall",
    stall_drinks: "Drinks stall",
    stall_satay: "Satay stall",
    mosque_gate: "Mosque gate",
    mosque_wudu: "Wudu taps",
    mosque_hall: "Prayer hall",
    minimart: "Mini-mart",
    barber: "Barber",
    clinic: "Clinic",
    library: "Library",
    playground: "Playground",
    bus_stop: "Bus stop",
    park: "Park",
    kampung_house: "Rumah Kampung",
    lotus_pond: "Lotus pond",
    recycling: "Recycling",
    pony_ride: "Pony ride",
    forecourt: "Hotel forecourt",
    gate: "Haram gate",
    zamzam: "Zamzam taps",
    clock: "Clock tower",
    mataf: "Mataf",
    safa: "Safa",
    marwa: "Marwa",
    miqat: "Miqat bus stop",
    busStop: "Madinah bus stop",
    nabGate: "Prophet's Mosque gate",
    rawdah: "Rawdah",
    quba: "Quba",
    uhud: "Uhud",
    camel_yard: "Camel yard",
    horse_stable: "Horse stable",
    makkah_station: "Makkah station",
    madinah_station: "Madinah station",
    souq_hijaz: "Hijaz souq",
    hijaz_square: "Hijaz square",
    masjid_hijaz: "Masjid Al-Nur",
    bayt_hijaz: "Bayt Al-Hijaz",
    zuqaq_rawashin: "Balcony lane",
    kiswah_workshop: "Kiswah workshop",
    hijaz_garden: "Hijaz garden",
    dallah_circle: "Coffee-pot roundabout",
    cable_makkah: "Cable car station",
    taif_station: "Cable car station",
    viewpoint: "Viewpoint",
    rose_terraces: "Rose terraces",
    rose_house: "Rose water house",
    flower_market: "Flower market",
    taif_souq: "Old souq",
    miqat_stop: "Miqat stop",
    shubra_palace: "Shubra palace",
    palace_museum: "Palace museum",
    palace_garden: "Palace garden",
    arched_mansion: "Old mansion",
    fruit_market: "Fruit market",
    taif_hall: "Ta'if mosque",
    taif_wudu: "Wudu place",
    taif_garden: "Playground",
    taif_homes: "Homes",
    taif_horses: "Horse yard",
    taif_camels: "Camel yard",
  };
  const EXTRA_ITEMS = {
    rambutan: "rambutans",
    parcel: "parcel",
    bicycle: "bicycle",
    pebble: "pebbles",
    cat: "Coco the cat",
  };
  const STALL = {
    stall_prata: ["Ali's Prata & Mamak", "hawker_ali"],
    stall_nasi_lemak: ["Aminah's Nasi Lemak", "hawker_aminah"],
    stall_mee_soto: ["Mee Soto & Mee Rebus", null],
    stall_drinks: ["Minuman & Kuih", null],
    stall_satay: ["Satay Corner", null],
    stall_bazaar_murtabak: ["Murtabak Pak Din", null],
    stall_bazaar_kuih: ["Kuih Raya Cik Nah", null],
    stall_bazaar_tebu: ["Air Tebu Segar", null],
    stall_bazaar_percik: ["Ayam Percik", null],
    stall_bazaar_pisang: ["Goreng Pisang", null],
    stall_bazaar_kacang: ["Ais Kacang", null],
    stall_mall_cafe: ["Kopitiam", null],
    stall_mall_kuih: ["Kuih & Manis", null],
    stall_gelam_satay: ["Satay Gelam", null],
    stall_gelam_teh: ["Air Katira", null],
    stall_pasir_ikan: ["Ikan Bakar", null],
    stall_pasir_mee: ["Mee & Laksa", null],
    stall_pasir_lekor: ["Keropok Lekor", null],
    stall_pasir_kelapa: ["Kelapa Muda", null],
    stall_east_burger: ["Burger Halal", null],
    stall_east_jus: ["Jus Segar", null],
    stall_hijaz_tamees: ["Tamees Bakery", null],
    stall_hijaz_qahwa: ["Qahwa & Tea", null],
  };
  const ITEM_SHORT = {
    roti_prata: "prata",
    groceries: "groceries",
    get_well_card: "card",
    teh_tarik: "teh tarik",
    kuih_lapis: "kuih",
  };

  /** PLAY-019 and PLAY-035 step types whose own label already reads well on a chip. */
  const NEW_STEPS = [
    "any",
    "take",
    "find",
    "feed",
    "sip",
    "sit",
    "story",
    "dua",
    "mount",
    "course",
    "chase",
    "lift",
  ];

  /** A neighbour's display name from their id (the id itself if unknown). */
  function npc(id) {
    const p = KQ.Sim.NPC_PROFILE[id] || (KQ.Sim.GUIDES && KQ.Sim.GUIDES[id]);
    return p ? p.name : id;
  }

  /** A place's display name from its id (the id itself if unknown). */
  function poi(id) {
    return POI[id] || id;
  }

  /** Short picture label for one mission step ("Buy prata", "Nenek", "Back to Nenek"). */
  function stepLabel(step, index, mission) {
    if (NEW_STEPS.indexOf(step.type) !== -1 && step.label) return step.label;
    if (step.type === "talk")
      return step.verb ? step.verb + " " + npc(step.target) : npc(step.target);
    if (step.type === "greet") return "Say hi to " + (step.count || 1);
    if (step.type === "photo") return "Photo: " + poi(step.target);
    if (step.type === "ride") return "Ride to " + poi(step.target);
    if (step.type === "escort") return "Walk " + npc(step.who) + " to " + poi(step.target);
    if (step.type === "buy") return "Buy " + (ITEM_SHORT[step.item] || "it");
    if (step.type === "goto") return poi(step.target);
    if (step.type === "collect") return "Pick up " + (step.count || 1);
    const first = mission && mission.steps[0];
    const backToGiver = first && step.target === mission.giver && index > 0;
    return backToGiver ? "Back to " + npc(step.target) : "Give to " + npc(step.target);
  }

  /** A menu / shop item's display name from its id (the id itself if unknown). */
  function itemName(id) {
    const item = KQ.Sim.Economy.findItem(id);
    return item ? item.name : EXTRA_ITEMS[id] || id;
  }

  /** Words for a prayer strip entry's state (full phrase, e.g. for the Pray card and screen readers). */
  const PRAYER_STATUS = {
    done: "Prayed",
    "qada-done": "Made up",
    due: "Time to pray",
    "in-progress": "Praying",
    qada: "Make up (qada)",
    upcoming: "Later",
  };

  /** The label for one prayer entry: "Prayed at home" for a prayer already past at game start, else by status. */
  function prayerStatus(entry) {
    if (entry.home) return "Prayed at home";
    return PRAYER_STATUS[entry.status] || "Later";
  }

  G.Names = { npc, poi, stepLabel, itemName, prayerStatus, STALL, POI };
})((window.KQ = window.KQ || {}));
