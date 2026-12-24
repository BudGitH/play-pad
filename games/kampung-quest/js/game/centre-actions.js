/* ============================================================================
 * FILE: centre-actions.js
 * PURPOSE: The town centre's actions in one registry (G.CentreActions): for an interactable id prefix, its
 *          [button word, spoken line], its Action-control key and what it runs. interact.js and action-words.js
 *          each consult it with one line, so the district adds no rows to their tables.
 * BUSINESS CONTEXT: PLAY-018 (MRT gates, the mall kiosk, the town library desk, the town bus bench) and
 *   PLAY-033 (one train choice per other station, the bumboat, the fast train of the holy cities).
 *   `counter_bazaar_*` / `counter_mall_*` are ordinary stall counters (Services.stall).
 * DEPENDENCIES: mrt.js, services.js, boat-ride.js, rail-ride.js.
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

  /** prefix -> { label: [word, aria], key: Action table key, run: () => void }. */
  const ROWS = {
    mrt_gate_kampung: train("Town", "mrt-town", "the Town Centre"),
    mrt_gate_town: train("Kampung", "mrt-kampung", "the kampung"),
    mrt_gate_bay: train("Town", "mrt-town", "the Town Centre"),
    mrt_to_kampung_bay: train("Gelam Bay", "mrt-bay", "Gelam Bay"),
    mrt_to_town_bay: train("Gelam Bay", "mrt-bay", "Gelam Bay"),
    mrt_to_bay_kampung: train("Kampung", "mrt-kampung", "the kampung"),
    bay_boat: {
      label: ["Boat ride", "Take a boat ride round the bay"],
      key: "boat",
      run: () => G.BoatRide.ride(),
    },
    rail_makkah: railway("Madinah", "rail-madinah"),
    rail_madinah: railway("Makkah", "rail-makkah"),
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

  /** The row whose prefix starts this id, or null. */
  function rowOf(id) {
    const k = Object.keys(ROWS).find((p) => String(id).indexOf(p) === 0);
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
