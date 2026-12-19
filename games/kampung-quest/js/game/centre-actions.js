/* ============================================================================
 * FILE: centre-actions.js
 * PURPOSE: The town centre's actions in one registry (G.CentreActions): for an interactable id prefix, its
 *          [button word, spoken line], its Action-control key and what it runs. interact.js and action-words.js
 *          each consult it with one line, so the district adds no rows to their tables.
 * BUSINESS CONTEXT: PLAY-018 (MRT gates, the mall kiosk, the town library desk, the town bus bench).
 *   `counter_bazaar_*` / `counter_mall_*` are ordinary stall counters (Services.stall).
 * DEPENDENCIES: mrt.js, services.js.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});

  /** prefix -> { label: [word, aria], key: Action table key, run: () => void }. */
  const ROWS = {
    mrt_gate_: {
      label: ["MRT", "Tap in and take the train"],
      key: "mrt",
      run: (id) => G.Mrt.ride(id),
    },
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
